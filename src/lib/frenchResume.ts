export type ResumePoint = {
  index: number;
  time: number;
  finished: boolean;
};

/**
 * If he closed the phone in the last moments of a lesson, resume on the next one
 * so a failed auto-advance still continues the course.
 */
export function resumePoint(durations: number[], index: number, time: number): ResumePoint {
  if (durations.length === 0) return { index: 0, time: 0, finished: true };
  const safe = Math.min(Math.max(index, 0), durations.length - 1);
  const duration = durations[safe] ?? 0;
  if (duration > 0 && time >= duration - 2) {
    if (safe + 1 < durations.length) return { index: safe + 1, time: 0, finished: false };
    return { index: safe, time: 0, finished: true };
  }
  return { index: safe, time: Math.max(0, time), finished: false };
}

export type SavedPlayback = {
  index: number;
  time: number;
  finished: boolean;
};

/**
 * Where Play should start from a saved position.
 * A lesson marked finished was the last file when it was saved. If a later
 * day exists now, continue there instead of starting the course over.
 */
export function playbackResume(
  durations: number[],
  saved: SavedPlayback | null,
): { index: number; time: number } | null {
  if (!saved || durations.length === 0) return null;
  if (saved.index < 0 || saved.index >= durations.length) return null;
  if (saved.finished) {
    const next = saved.index + 1;
    if (next < durations.length) return { index: next, time: 0 };
    return null;
  }
  const point = resumePoint(durations, saved.index, saved.time);
  if (point.finished) return null;
  return { index: point.index, time: point.time };
}
