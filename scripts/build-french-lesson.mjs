/**
 * Stitches the week’s short MP3 clips into ONE continuous file per week.
 *
 * The runtime player must use this file with an <audio> element.
 * Chaining clips in JavaScript (Web Audio or swapping audio.src) stops
 * when the phone locks, because the browser suspends timers and AudioContext.
 * A single media file keeps playing with the screen off.
 *
 * Pauses after each French line are silence, so Pedro can repeat aloud
 * without the page having to schedule the next clip.
 *
 * Usage: node --experimental-strip-types scripts/build-french-lesson.mjs
 * No API key. Reads the MP3s already in src/assets/french-audio/week01.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFullDayAudio, vocabFrenchForms } from "../src/content/frenchCourse/buildDayAudio.ts";
import { week01 } from "../src/content/frenchCourse/week01.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const clipsDir = join(root, "src/assets/french-audio/week01");
const outDir = join(root, "src/assets/french-audio/lessons");
const manifestPath = join(root, "src/content/frenchCourse/audioManifest.json");
const timelinePath = join(root, "src/content/frenchCourse/lessonTimeline.json");

const REPEAT_PAUSE_SEC = 2.2;
const BREATH_SEC = 0.28;
const REVIEW_INTRO = "Agora vamos recapitular o que aprendemos.";
const REVIEW_OUTRO = "Fim da recapitulação do vocabulário.";

function normalizeKey(text) {
  return text
    .normalize("NFC")
    .replace(/[\u2019\u2018\u0060\u00B4']/g, "'")
    .replace(/\u2026/g, "...")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function chunkText(text, max = 160) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return [clean];
  const parts = [];
  let rest = clean;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    if (cut < 40) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const durationCache = new Map();

function probe(file) {
  const cached = durationCache.get(file);
  if (cached) return cached;
  const stdout = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
    { encoding: "utf8" },
  );
  const duration = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Duração inválida: ${file}`);
  }
  durationCache.set(file, duration);
  return duration;
}

function clipFile(lang, text) {
  const key = `${lang}::${normalizeKey(text)}`;
  const rel = manifest[key];
  if (!rel) return null;
  const fileName = String(rel).split("/").pop();
  if (!fileName) return null;
  const filePath = join(clipsDir, fileName);
  if (!existsSync(filePath)) return null;
  return filePath;
}

function makeSilence(seconds, name) {
  const file = join(tmpdir(), name);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=24000:cl=mono",
      "-t",
      String(seconds),
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      "-ar",
      "24000",
      "-ac",
      "1",
      file,
    ],
    { stdio: "pipe" },
  );
  return file;
}

function takeRotating(items, count, offset) {
  if (!items.length || count <= 0) return [];
  const out = [];
  const n = Math.min(count, items.length);
  for (let i = 0; i < n; i += 1) out.push(items[(offset + i) % items.length]);
  return out;
}

function reviewItems(days, dayIndex) {
  if (dayIndex === 0) return [];
  const yesterday = days[dayIndex - 1].vocab;
  const older = days.slice(0, dayIndex - 1).flatMap((day) => day.vocab);
  const picked = [
    ...takeRotating(yesterday, 4, dayIndex * 2),
    ...takeRotating(older, 2, dayIndex * 3),
  ];
  const seen = new Set();
  const unique = [];
  for (const item of picked) {
    const key = normalizeKey(item.fr);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

const repeatFile = makeSilence(REPEAT_PAUSE_SEC, "french-repeat-pause.mp3");
const breathFile = makeSilence(BREATH_SEC, "french-breath.mp3");
const repeatDur = probe(repeatFile);
const breathDur = probe(breathFile);

const missing = [];
const concatFiles = [];
/** @type {{ dur: number, cue: object | null }[]} */
const segments = [];
/** @type {{ dayId: string, label: string, title: string, segmentIndex: number }[]} */
const chapterMarks = [];

function pushAudio(file, cue) {
  const dur = probe(file);
  segments.push({
    dur,
    cue: cue
      ? {
          dayId: cue.dayId,
          lang: cue.lang,
          text: cue.text,
          clipSec: dur,
          ...(cue.review ? { review: true } : {}),
          ...(cue.scriptIndex !== undefined ? { scriptIndex: cue.scriptIndex } : {}),
        }
      : null,
  });
  concatFiles.push(file);
}

function pushPause(kind) {
  const file = kind === "repeat" ? repeatFile : breathFile;
  segments.push({ dur: kind === "repeat" ? repeatDur : breathDur, cue: null });
  concatFiles.push(file);
}

function pushSpoken(lang, text, cue) {
  const chunks = chunkText(text);
  let placed = false;
  chunks.forEach((chunk, index) => {
    const file = clipFile(lang, chunk);
    if (!file) {
      missing.push(`${cue?.dayId ?? "?"} ${lang}: ${chunk.slice(0, 90)}`);
      return;
    }
    pushAudio(file, index === 0 ? cue : null);
    placed = true;
  });
  if (!placed) return false;
  pushPause(lang === "fr" ? "repeat" : "breath");
  return true;
}

for (let dayIndex = 0; dayIndex < week01.days.length; dayIndex += 1) {
  const day = week01.days[dayIndex];
  const dayStartIndex = segments.length;
  chapterMarks.push({
    dayId: day.id,
    label: day.label,
    title: day.title,
    segmentIndex: dayStartIndex,
  });

  const review = reviewItems(week01.days, dayIndex);
  const reviewLines = [];
  for (const item of review) {
    const forms = vocabFrenchForms(item.fr).filter((form) => clipFile("fr", form));
    if (!forms.length || !clipFile("pt", item.pt)) continue;
    for (const form of forms) reviewLines.push({ lang: "fr", text: form });
    reviewLines.push({ lang: "pt", text: item.pt });
  }
  if (reviewLines.length && clipFile("pt", REVIEW_INTRO) && clipFile("pt", REVIEW_OUTRO)) {
    pushSpoken("pt", REVIEW_INTRO, { dayId: day.id, lang: "pt", text: REVIEW_INTRO, review: true });
    for (const line of reviewLines) {
      pushSpoken(line.lang, line.text, {
        dayId: day.id,
        lang: line.lang,
        text: line.text,
        review: true,
      });
    }
    pushSpoken("pt", REVIEW_OUTRO, { dayId: day.id, lang: "pt", text: REVIEW_OUTRO, review: true });
  }

  const script = buildFullDayAudio(day);
  script.forEach((line, scriptIndex) => {
    pushSpoken(line.lang, line.text, {
      dayId: day.id,
      lang: line.lang,
      text: line.text,
      scriptIndex,
    });
  });

  const daySeconds = segments.slice(dayStartIndex).reduce((sum, segment) => sum + segment.dur, 0);
  console.log(
    `${day.label}: ${Math.round(daySeconds)}s · revisão ${reviewLines.length ? "sim" : "não"} · roteiro ${script.length} falas`,
  );
}

if (missing.length) {
  console.error(`Faltam ${missing.length} clips:`);
  for (const line of missing.slice(0, 30)) console.error(`  - ${line}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, "week-01.mp3");
const listFile = join(tmpdir(), "french-week01-concat.txt");
writeFileSync(
  listFile,
  concatFiles.map((file) => `file '${file.replaceAll("'", "'\\''")}'`).join("\n"),
);

const clock = segments.reduce((sum, segment) => sum + segment.dur, 0);
console.log(`Juntando ${concatFiles.length} trechos (~${Math.round(clock / 60)} min)…`);
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listFile,
    "-c:a",
    "libmp3lame",
    "-b:a",
    "64k",
    "-ar",
    "24000",
    "-ac",
    "1",
    "-metadata",
    "title=Francês · Semana 1",
    "-metadata",
    "artist=Aulas de francês",
    "-metadata",
    "album=Semana 1 · Bonjour",
    outFile,
  ],
  { stdio: "pipe" },
);

const actual = probe(outFile);
const drift = actual - clock;
// Each source MP3's container duration includes encoder padding that the
// re-encode drops. Subtract a constant per segment instead of scaling, so
// short French clips stay aligned with the file.
const trim = segments.length > 0 ? (clock - actual) / segments.length : 0;
console.log(`Drift ${drift.toFixed(2)}s · ${trim.toFixed(4)}s por trecho`);

let cursor = 0;
const cues = [];
/** @type {number[]} */
const markTimes = Array(segments.length + 1).fill(0);
for (let i = 0; i < segments.length; i += 1) {
  markTimes[i] = cursor;
  const segment = segments[i];
  const dur = Math.max(0.02, segment.dur - trim);
  if (segment.cue) {
    cues.push({
      t: round3(cursor),
      dayId: segment.cue.dayId,
      lang: segment.cue.lang,
      text: segment.cue.text,
      clipSec: round3(Math.max(0.02, segment.cue.clipSec - trim)),
      ...(segment.cue.review ? { review: true } : {}),
      ...(segment.cue.scriptIndex !== undefined ? { scriptIndex: segment.cue.scriptIndex } : {}),
    });
  }
  cursor += dur;
}
markTimes[segments.length] = cursor;

const residual = actual - cursor;
if (Math.abs(residual) > 0.35 && cursor > 0) {
  const scale = actual / cursor;
  console.log(`Ajuste residual ×${scale.toFixed(4)}`);
  for (const cue of cues) cue.t = round3(cue.t * scale);
  for (let i = 0; i < markTimes.length; i += 1) markTimes[i] = markTimes[i] * scale;
}

const chapters = chapterMarks.map((mark, index) => {
  const next = chapterMarks[index + 1];
  const endAt = next ? markTimes[next.segmentIndex] : actual;
  return {
    dayId: mark.dayId,
    label: mark.label,
    title: mark.title,
    start: round3(markTimes[mark.segmentIndex] ?? 0),
    end: round3(index === chapterMarks.length - 1 ? actual : endAt),
  };
});

const payload = {
  repeatPauseSec: REPEAT_PAUSE_SEC,
  breathSec: BREATH_SEC,
  weeks: [
    {
      week: 1,
      file: "week-01.mp3",
      duration: round3(actual),
      chapters,
      cues,
    },
  ],
};

writeFileSync(timelinePath, `${JSON.stringify(payload)}\n`);
console.log(
  `OK ${outFile} · ${Math.round(actual / 60)} min · ${cues.length} falas · drift ${drift.toFixed(2)}s`,
);
