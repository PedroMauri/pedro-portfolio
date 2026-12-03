/**
 * Build one continuous MP3 per published day.
 *
 * Voices (Microsoft Edge neural, no API key):
 *   fr-FR-DeniseNeural  — slow, then the same phrase again a bit slower
 *   pt-BR-FranciscaNeural — the meaning, once
 *
 * Each take is loudness-normalized to about -16 LUFS and padded so words are
 * not cut off. The day file stays one <audio> stream so the phone can lock.
 *
 * Usage: node scripts/build-french-lessons.mjs
 */
import { createHash } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lessonManifestPath = join(root, "src/content/frenchCourse/lessonManifest.json");
const lessonDir = join(root, "src/assets/french-audio/lessons");
const cacheDir = join(tmpdir(), "french-neural-cache");
const SAMPLE_RATE = 24000;
const BITRATE = "96k";

const FR_VOICE = "fr-FR-DeniseNeural";
const PT_VOICE = "pt-BR-FranciscaNeural";
const FR_RATE = "-18%";
const FR_SLOW_RATE = "-35%";
const PT_RATE = "-10%";
const REPEAT_GAP_SECONDS = 0.35;

function ffmpegToFile(args) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { stdio: "pipe" });
}

function decodePcm(filePath) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        filePath,
        "-f",
        "s16le",
        "-acodec",
        "pcm_s16le",
        "-ac",
        "1",
        "-ar",
        String(SAMPLE_RATE),
        "pipe:1",
      ],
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
  if (!Number.isFinite(duration) || duration <= 0) throw new Error(`bad duration for ${filePath}`);
  return Math.round(duration * 1000) / 1000;
}

function takePath(voice, rate, text) {
  const id = createHash("sha1").update(`${voice}\n${rate}\n${text}`).digest("hex").slice(0, 20);
  return join(cacheDir, `${id}.wav`);
}

function silence(seconds) {
  return Buffer.alloc(Math.round(seconds * SAMPLE_RATE) * 2);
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
  const { frenchCourseWeeks } = course;
  const { planDayAudio, REVIEW_INTRO } = planMod;

  mkdirSync(lessonDir, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });

  const previous = existsSync(lessonManifestPath)
    ? JSON.parse(readFileSync(lessonManifestPath, "utf8"))
    : { version: 2, tracks: [] };
  const previousById = new Map((previous.tracks ?? []).map((track) => [`${track.week}:${track.dayId}`, track]));

  const days = [];
  const takes = new Map();

  function addTake(voice, rate, text) {
    const wav = takePath(voice, rate, text);
    takes.set(wav, { wav, voice, rate, text });
    return wav;
  }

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
      const units = lines.map((line) => {
        if (line.lang === "fr") {
          return {
            lang: "fr",
            text: line.text,
            section: line.section,
            files: [addTake(FR_VOICE, FR_RATE, line.text), addTake(FR_VOICE, FR_SLOW_RATE, line.text)],
            gap: REPEAT_GAP_SECONDS,
            pauseAfter: line.pauseAfter,
          };
        }
        return {
          lang: "pt",
          text: line.text,
          section: line.section,
          files: [addTake(PT_VOICE, PT_RATE, line.text)],
          gap: 0,
          pauseAfter: line.pauseAfter,
        };
      });
      const stamp = createHash("sha1")
        .update(
          JSON.stringify({
            voice: [FR_VOICE, FR_RATE, FR_SLOW_RATE, PT_VOICE, PT_RATE, BITRATE],
            units: units.map((unit) => ({
              text: unit.text,
              section: unit.section,
              pauseAfter: unit.pauseAfter,
              files: unit.files.length,
            })),
          }),
        )
        .digest("hex")
        .slice(0, 16);
      days.push({
        week: week.week,
        dayId: day.id,
        label: day.label,
        title: day.title,
        phase: week.phase,
        fileName: `w${String(week.week).padStart(2, "0")}-${day.id}.mp3`,
        units,
        stamp,
      });
    });
  }

  // Unchanged days keep their MP3. Do not re-synthesize those takes.
  const daysToBuild = days.filter((day) => {
    const previousTrack = previousById.get(`${day.week}:${day.dayId}`);
    const outPath = join(lessonDir, day.fileName);
    return !(previousTrack?.stamp === day.stamp && existsSync(outPath) && statSync(outPath).size > 10_000);
  });
  const neededFiles = new Set(daysToBuild.flatMap((day) => day.units.flatMap((unit) => unit.files)));
  const pending = [...takes.values()].filter(
    (take) => neededFiles.has(take.wav) && (!existsSync(take.wav) || statSync(take.wav).size < 2000),
  );
  console.log(
    `${takes.size} takes, ${daysToBuild.length} days to build, ${pending.length} to synthesize`,
  );
  if (pending.length) {
    const jobsPath = join(cacheDir, "jobs.json");
    writeFileSync(jobsPath, JSON.stringify(pending));
    execFileSync("python3", [join(root, "scripts/render-neural-takes.py"), jobsPath], {
      stdio: "inherit",
    });
  }

  const decoded = new Map();
  console.log(`Decoding ${neededFiles.size} takes…`);
  for (const file of neededFiles) {
    decoded.set(file, await decodePcm(file));
  }

  const tracks = [];
  for (const day of days) {
    const outPath = join(lessonDir, day.fileName);
    const previousTrack = previousById.get(`${day.week}:${day.dayId}`);
    if (previousTrack?.stamp === day.stamp && existsSync(outPath) && statSync(outPath).size > 10_000) {
      console.log(`· ${day.fileName} unchanged`);
      tracks.push(previousTrack);
      continue;
    }

    const parts = [];
    const cues = [];
    let samples = 0;
    for (const unit of day.units) {
      cues.push({
        t: Math.round((samples / SAMPLE_RATE) * 1000) / 1000,
        lang: unit.lang,
        text: unit.text,
        section: unit.section,
      });
      unit.files.forEach((file, index) => {
        const pcm = decoded.get(file);
        parts.push(pcm);
        samples += pcm.length / 2;
        const gap = index < unit.files.length - 1 ? unit.gap : unit.pauseAfter;
        if (gap > 0) {
          parts.push(silence(gap));
          samples += Math.round(gap * SAMPLE_RATE);
        }
      });
    }

    const pcmPath = join(tmpdir(), `french-${day.fileName}.pcm`);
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
      BITRATE,
      "-ar",
      String(SAMPLE_RATE),
      "-ac",
      "1",
      "-metadata",
      `title=${day.label} — ${day.title}`,
      "-metadata",
      "artist=Francês",
      "-metadata",
      `album=Semana ${day.week}`,
      outPath,
    ]);
    unlinkSync(pcmPath);
    const duration = probeDuration(outPath);
    if (Math.abs(duration - expected) > 2) {
      throw new Error(`${day.fileName} duration ${duration}s vs planned ${expected.toFixed(2)}s`);
    }
    console.log(`✓ ${day.fileName} · ${duration}s · ${cues.length} cues`);
    tracks.push({
      week: day.week,
      dayId: day.dayId,
      label: day.label,
      title: day.title,
      phase: day.phase,
      file: day.fileName,
      duration,
      stamp: day.stamp,
      cues,
    });
  }

  writeFileSync(lessonManifestPath, `${JSON.stringify({ version: 2, tracks })}\n`);
  const total = tracks.reduce((sum, track) => sum + track.duration, 0);
  console.log(`Wrote ${tracks.length} lessons · ${Math.round(total / 60)} min`);
} finally {
  await server.close();
}
