/**
 * Stitch each published day into ONE mp3 (French, pause to repeat, Portuguese).
 *
 * A playlist of tiny clips driven by JavaScript stops when the phone locks:
 * mobile browsers suspend timers and the Web Audio API in the background.
 * One media file per lesson, played by <audio>, keeps going with the screen off.
 *
 * Usage: node scripts/build-french-lessons.mjs
 * Needs ffmpeg. No API key — reuses the committed Google TTS clips.
 */
import { createHash } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "src/content/frenchCourse/audioManifest.json");
const lessonManifestPath = join(root, "src/content/frenchCourse/lessonManifest.json");
const lessonDir = join(root, "src/assets/french-audio/lessons");
const SAMPLE_RATE = 24000;

function ffmpegToFile(args) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { stdio: "pipe" });
}

function decodeMp3(filePath) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "ffmpeg",
      ["-hide_banner", "-loglevel", "error", "-i", filePath, "-f", "s16le", "-acodec", "pcm_s16le", "-ac", "1", "-ar", String(SAMPLE_RATE), "pipe:1"],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const out = [];
    const err = [];
    child.stdout.on("data", (chunk) => out.push(chunk));
    child.stderr.on("data", (chunk) => err.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`decode ${filePath}: ${Buffer.concat(err).toString().slice(-400)}`));
        return;
      }
      const pcm = Buffer.concat(out);
      if (pcm.length < 2) reject(new Error(`empty decode ${filePath}`));
      else resolve(pcm);
    });
  });
}

function probeDuration(filePath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", filePath],
    { encoding: "utf8" },
  );
  const duration = Number(out.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`bad duration for ${filePath}`);
  }
  return Math.round(duration * 1000) / 1000;
}

function assetPath(manifestValue) {
  const parts = String(manifestValue).split("/").filter(Boolean);
  const fileName = parts.at(-1);
  const folder = parts.at(-2);
  if (!fileName || !folder) throw new Error(`bad manifest path ${manifestValue}`);
  return join(root, "src/assets/french-audio", folder, fileName);
}

function downloadClip(lang, text, filePath) {
  const url =
    "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" +
    (lang === "pt" ? "pt" : "fr") +
    "&q=" +
    encodeURIComponent(text.slice(0, 180));
  execFileSync("curl", ["-sL", "--fail", "-A", "Mozilla/5.0", "-o", filePath, url], { stdio: "pipe" });
  const size = existsSync(filePath) ? statSync(filePath).size : 0;
  if (size < 500) throw new Error(`TTS download failed for "${text}" (${size} bytes)`);
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

const server = await createServer({
  configFile: join(root, "vite.config.ts"),
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});

try {
  const course = await server.ssrLoadModule("/src/content/frenchCourse/index.ts");
  const planMod = await server.ssrLoadModule("/src/content/frenchCourse/lessonPlan.ts");
  const speech = await server.ssrLoadModule("/src/content/frenchCourse/speechKey.ts");
  const { frenchCourseWeeks } = course;
  const { planDayAudio, REVIEW_INTRO, REVIEW_OUTRO } = planMod;
  const { normalizeSpeechKey, chunkSpeechText } = speech;
  const bridgeTexts = new Set([REVIEW_INTRO, REVIEW_OUTRO]);

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  mkdirSync(lessonDir, { recursive: true });
  mkdirSync(join(root, "src/assets/french-audio/week01"), { recursive: true });

  const previous = existsSync(lessonManifestPath)
    ? JSON.parse(readFileSync(lessonManifestPath, "utf8"))
    : { version: 1, tracks: [] };
  const previousById = new Map(
    (previous.tracks ?? []).map((track) => [`${track.week}:${track.dayId}`, track]),
  );

  let manifestDirty = false;
  function ensureClip(lang, text) {
    const chunks = chunkSpeechText(text);
    const files = [];
    for (const chunk of chunks) {
      const key = `${lang}::${normalizeSpeechKey(chunk)}`;
      let rel = manifest[key];
      if (!rel) {
        if (!bridgeTexts.has(chunk) && !bridgeTexts.has(text)) {
          throw new Error(`Missing clip ${key}`);
        }
        const id = createHash("sha1").update(key).digest("hex").slice(0, 12);
        const fileName = `${lang}-${id}.mp3`;
        rel = `/french-audio/week01/${fileName}`;
        const disk = join(root, "src/assets/french-audio/week01", fileName);
        if (!existsSync(disk) || statSync(disk).size < 500) {
          console.log(`TTS bridge [${lang}] ${chunk}`);
          downloadClip(lang, chunk, disk);
        }
        manifest[key] = rel;
        manifestDirty = true;
      }
      const disk = assetPath(rel);
      if (!existsSync(disk)) throw new Error(`Clip file missing on disk: ${disk}`);
      files.push(disk);
    }
    return files;
  }

  const jobs = [];
  for (const week of frenchCourseWeeks) {
    if (!week.published) continue;
    week.days.forEach((day, dayIndex) => {
      const lines = planDayAudio(week, dayIndex);
      if (dayIndex === 0 && lines.some((line) => line.text === REVIEW_INTRO)) {
        throw new Error("Monday should not start with review");
      }
      if (dayIndex > 0 && lines[0]?.text !== REVIEW_INTRO) {
        throw new Error(`${day.id} should start with spaced review`);
      }
      if (!lines.some((line) => line.lang === "fr")) {
        throw new Error(`${day.id} has no French`);
      }
      const pieces = [];
      for (const line of lines) {
        const chunks = chunkSpeechText(line.text);
        const files = ensureClip(line.lang, line.text);
        files.forEach((file, index) => {
          pieces.push({
            file,
            lang: line.lang,
            text: chunks[index] ?? line.text,
            section: line.section,
            pauseAfter: index === files.length - 1 ? line.pauseAfter : 0.08,
          });
        });
      }
      const stamp = createHash("sha1")
        .update(
          JSON.stringify(
            pieces.map((piece) => ({
              file: piece.file.slice(root.length),
              bytes: statSync(piece.file).size,
              pauseAfter: piece.pauseAfter,
              text: piece.text,
              section: piece.section,
            })),
          ),
        )
        .digest("hex")
        .slice(0, 16);
      const fileName = `w${String(week.week).padStart(2, "0")}-${day.id}.mp3`;
      jobs.push({
        week: week.week,
        dayId: day.id,
        label: day.label,
        title: day.title,
        phase: week.phase,
        fileName,
        pieces,
        stamp,
      });
    });
  }

  if (manifestDirty) {
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  }

  const uniqueFiles = [...new Set(jobs.flatMap((job) => job.pieces.map((piece) => piece.file)))];
  console.log(`Decoding ${uniqueFiles.length} clips…`);
  const decoded = new Map();
  await mapPool(uniqueFiles, 6, async (file) => {
    decoded.set(file, await decodeMp3(file));
  });

  const tracks = [];
  for (const job of jobs) {
    const outPath = join(lessonDir, job.fileName);
    const previousTrack = previousById.get(`${job.week}:${job.dayId}`);
    if (previousTrack?.stamp === job.stamp && existsSync(outPath) && statSync(outPath).size > 10_000) {
      console.log(`· ${job.fileName} unchanged`);
      tracks.push(previousTrack);
      continue;
    }

    const parts = [];
    const cues = [];
    let samples = 0;
    for (const piece of job.pieces) {
      const pcm = decoded.get(piece.file);
      cues.push({
        t: Math.round((samples / SAMPLE_RATE) * 1000) / 1000,
        lang: piece.lang,
        text: piece.text,
        section: piece.section,
      });
      parts.push(pcm);
      samples += pcm.length / 2;
      if (piece.pauseAfter > 0) {
        const silenceSamples = Math.round(piece.pauseAfter * SAMPLE_RATE);
        parts.push(Buffer.alloc(silenceSamples * 2));
        samples += silenceSamples;
      }
    }
    const pcmPath = join(tmpdir(), `french-${job.fileName}.pcm`);
    writeFileSync(pcmPath, Buffer.concat(parts));
    const expected = samples / SAMPLE_RATE;
    ffmpegToFile([
      "-y",
      "-f",
      "s16le",
      "-ar",
      String(SAMPLE_RATE),
      "-ac",
      "1",
      "-i",
      pcmPath,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      "-ar",
      String(SAMPLE_RATE),
      "-ac",
      "1",
      "-metadata",
      `title=${job.label} — ${job.title}`,
      "-metadata",
      "artist=Francês",
      "-metadata",
      `album=Semana ${job.week}`,
      outPath,
    ]);
    unlinkSync(pcmPath);
    const duration = probeDuration(outPath);
    if (Math.abs(duration - expected) > 1.5) {
      throw new Error(`${job.fileName} duration ${duration}s vs planned ${expected.toFixed(2)}s`);
    }
    console.log(`✓ ${job.fileName} · ${duration}s · ${cues.length} cues`);
    tracks.push({
      week: job.week,
      dayId: job.dayId,
      label: job.label,
      title: job.title,
      phase: job.phase,
      file: job.fileName,
      duration,
      stamp: job.stamp,
      cues,
    });
  }

  const lessonManifest = { version: 1, tracks };
  writeFileSync(lessonManifestPath, `${JSON.stringify(lessonManifest)}\n`);
  const total = tracks.reduce((sum, track) => sum + track.duration, 0);
  console.log(`Wrote ${tracks.length} lessons · ${Math.round(total / 60)} min · ${lessonManifestPath}`);
} finally {
  await server.close();
}
