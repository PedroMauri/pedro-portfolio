/**
 * Continuous lesson files exist, are long enough to be a real lesson,
 * and the cue sheet matches the audio duration.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "src/content/frenchCourse/lessonManifest.json"), "utf8"));
const player = readFileSync(join(root, "src/lib/frenchLessonPlayer.ts"), "utf8");

assert.ok(player.includes('createElement("audio")'), "player must use an audio element");
assert.equal(player.includes("AudioContext"), false);
assert.equal(player.includes("speechSynthesis"), false);
assert.match(player, /addEventListener\("visibilitychange", saveHidden\)/);
assert.match(player, /const saveHidden = \(\) => \{[\s\S]*?persist\(false\);[\s\S]*?\}/);
assert.doesNotMatch(player, /visibilitychange[\s\S]{0,120}\.pause\(/);

assert.ok(Array.isArray(manifest.tracks) && manifest.tracks.length >= 28, "weeks 1 to 4 have 28 lesson files");

const byWeek = new Map();
for (const track of manifest.tracks) {
  const list = byWeek.get(track.week) ?? [];
  list.push(track);
  byWeek.set(track.week, list);
}
assert.ok(byWeek.has(1) && byWeek.has(2) && byWeek.has(3) && byWeek.has(4), "weeks 1 through 4 are in the lesson manifest");
for (const [week, weekTracks] of byWeek) {
  assert.equal(weekTracks.length, 7, `week ${week} should have 7 days`);
  const monday = weekTracks.find((track) => track.dayId === "mon");
  const tuesday = weekTracks.find((track) => track.dayId === "tue");
  assert.ok(monday && tuesday, `week ${week} monday and tuesday`);
  assert.equal(
    monday.cues.some((cue) => cue.section === "review"),
    false,
    `week ${week} monday should not start with review`,
  );
  assert.equal(tuesday.cues[0].section, "review", `week ${week} tuesday`);
}

for (const track of manifest.tracks) {
  const file = join(root, "src/assets/french-audio/lessons", track.file);
  assert.equal(existsSync(file), true, track.file);
  assert.ok(statSync(file).size > 50_000, `${track.file} is too small to be a full lesson`);
  assert.ok(track.duration > 60, `${track.file} is under a minute`);
  assert.ok(track.cues.length > 15, `${track.file} has too few cues`);
  assert.equal(track.cues[0].t, 0, `${track.file} does not start at 0`);
  for (let i = 1; i < track.cues.length; i += 1) {
    assert.ok(track.cues[i].t >= track.cues[i - 1].t, `${track.file} cues go backwards`);
  }
  const last = track.cues.at(-1);
  assert.ok(last.t < track.duration, `${track.file} last cue is after the file ends`);
  const probed = Number(
    execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
      { encoding: "utf8" },
    ).trim(),
  );
  assert.ok(Math.abs(probed - track.duration) < 0.05, `${track.file} duration drift`);
  const fr = track.cues.filter((cue) => cue.lang === "fr").length;
  assert.ok(fr > 5, `${track.file} has almost no French`);
}

console.log(`lesson files ok · ${manifest.tracks.length} days`);
