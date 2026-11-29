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
