/**
 * Confere o MP3 contínuo da semana e o mapa de falas.
 * Usage: node --experimental-strip-types scripts/verify-french-lesson.mjs
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFullDayAudio } from "../src/content/frenchCourse/buildDayAudio.ts";
import { week01 } from "../src/content/frenchCourse/week01.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const timeline = JSON.parse(readFileSync(join(root, "src/content/frenchCourse/lessonTimeline.json"), "utf8"));
const week = timeline.weeks.find((item) => item.week === 1);
assert.ok(week, "semana 1 no timeline");

const audioPath = join(root, "src/assets/french-audio/lessons", week.file);
const bytes = statSync(audioPath).size;
assert.ok(bytes > 500_000, `arquivo pequeno demais (${bytes})`);

const probed = Number.parseFloat(
  execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audioPath],
    { encoding: "utf8" },
  ).trim(),
);
assert.ok(Math.abs(probed - week.duration) < 1.5, `duração json ${week.duration} vs ffprobe ${probed}`);
assert.ok(week.duration > 10 * 60, "a semana precisa passar de 10 minutos");

const dayIds = week.chapters.map((chapter) => chapter.dayId);
assert.deepEqual(dayIds, ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);

let lastStart = -1;
for (const chapter of week.chapters) {
  assert.ok(chapter.start >= lastStart);
  assert.ok(chapter.end > chapter.start);
  lastStart = chapter.start;
}
assert.equal(week.chapters[0].start, 0);
assert.ok(Math.abs(week.chapters.at(-1).end - week.duration) < 0.05);

let lastCue = -1;
for (const cue of week.cues) {
  assert.ok(cue.t >= lastCue, "falas fora de ordem");
  assert.ok(cue.text.length > 0);
  lastCue = cue.t;
  if (cue.lang !== "fr") continue;
  const next = week.cues.find((item) => item.t > cue.t);
  if (!next) continue;
  const gap = next.t - cue.t;
  assert.ok(gap + 0.05 >= cue.clipSec + timeline.repeatPauseSec - 0.2, `pausa curta depois de “${cue.text.slice(0, 40)}” (${gap.toFixed(2)}s)`);
}

for (const day of week01.days) {
  const indexes = week.cues
    .filter((cue) => cue.dayId === day.id && typeof cue.scriptIndex === "number")
    .map((cue) => cue.scriptIndex);
  const script = buildFullDayAudio(day);
  assert.deepEqual(
    indexes,
    script.map((_, index) => index),
    `${day.id} não bate com o roteiro (${indexes.length} vs ${script.length})`,
  );
  const reviews = week.cues.filter((cue) => cue.dayId === day.id && cue.review);
  if (day.id === "mon") assert.equal(reviews.length, 0);
  else assert.ok(reviews.length > 0, `${day.id} sem revisão espaçada`);
}

console.log(
  `Lição contínua OK · ${(week.duration / 60).toFixed(1)} min · ${week.cues.length} falas · ${(bytes / 1024 / 1024).toFixed(1)} MB`,
);
