export type ClockChapter = {
  dayId: string;
  start: number;
  end: number;
};

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const remain = total % 60;
  return `${minutes}:${remain.toString().padStart(2, "0")}`;
}

/** Last cue whose start is <= time. */
export function cueIndexAt(cues: readonly { t: number }[], time: number): number {
  if (cues.length === 0) return -1;
  if (time < cues[0].t) return 0;
  let lo = 0;
  let hi = cues.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (cues[mid].t <= time) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function chapterIndexAt(chapters: readonly ClockChapter[], time: number): number {
  if (chapters.length === 0) return -1;
  const idx = chapters.findIndex((chapter) => time >= chapter.start && time < chapter.end);
  if (idx >= 0) return idx;
  if (time >= chapters[chapters.length - 1].start) return chapters.length - 1;
  return 0;
}

/**
 * Days whose end was crossed while audio actually played from `from` to `to`.
 * Callers must not pass a user seek (a jump the listener did not hear).
 */
export function daysCrossed(
  chapters: readonly ClockChapter[],
  from: number,
  to: number,
  already: ReadonlySet<string>,
): string[] {
  if (!(to >= from)) return [];
  const newly: string[] = [];
  for (const chapter of chapters) {
    if (already.has(chapter.dayId)) continue;
    if (to >= chapter.end - 0.4 && from <= chapter.end) newly.push(chapter.dayId);
  }
  return newly;
}
