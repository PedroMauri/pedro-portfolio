import assert from "node:assert/strict";
import test from "node:test";
import { chapterIndexAt, cueIndexAt, daysCrossed, formatClock } from "../src/content/frenchCourse/lessonClock.ts";

const cues = [{ t: 0 }, { t: 4 }, { t: 9.5 }];
const chapters = [
  { dayId: "mon", start: 0, end: 100 },
  { dayId: "tue", start: 100, end: 200 },
  { dayId: "wed", start: 200, end: 260 },
];

test("cueIndexAt picks the cue that has started", () => {
  assert.equal(cueIndexAt([], 3), -1);
  assert.equal(cueIndexAt(cues, 0), 0);
  assert.equal(cueIndexAt(cues, 3.9), 0);
  assert.equal(cueIndexAt(cues, 4), 1);
  assert.equal(cueIndexAt(cues, 20), 2);
});

test("chapterIndexAt stays inside the week", () => {
  assert.equal(chapterIndexAt(chapters, 0), 0);
  assert.equal(chapterIndexAt(chapters, 99.9), 0);
  assert.equal(chapterIndexAt(chapters, 100), 1);
  assert.equal(chapterIndexAt(chapters, 500), 2);
});

test("daysCrossed credits only the span that actually played", () => {
  const heard = new Set();
  assert.deepEqual(daysCrossed(chapters, 0, 5, heard), []);
  assert.deepEqual(daysCrossed(chapters, 90, 105, heard), ["mon"]);
  heard.add("mon");
  assert.deepEqual(daysCrossed(chapters, 0, 260, heard), ["tue", "wed"]);
  assert.deepEqual(daysCrossed(chapters, 150, 140, heard), []);
});

test("formatClock", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(Number.NaN), "0:00");
});
