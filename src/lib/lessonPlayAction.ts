export type LessonPlayStatus = "idle" | "playing" | "paused" | "ended";

export type LessonPlayAction = "pause" | "resume" | "resume-saved" | "play-day";

/**
 * The big Play button shows the day on screen, but the audio element is global.
 * Continue only resumes audio that is already loaded. Otherwise start the day
 * the person is reading, including after the published audio has ended.
 */
/**
 * A line in the script of the day already loaded only needs a seek.
 * Any other day has to load that file first.
 */
export function cuePlayPlan(input: {
  trackIndex: number;
  loadedWeek: number;
  loadedDayId: string;
  targetWeek: number;
  targetDayId: string;
}): "seek" | "load" {
  if (
    input.trackIndex >= 0 &&
    input.loadedWeek === input.targetWeek &&
    input.loadedDayId === input.targetDayId
  ) {
    return "seek";
  }
  return "load";
}

export function lessonPlayAction(input: {
  status: LessonPlayStatus;
  trackIndex: number;
  hasResume: boolean;
}): LessonPlayAction {
  if (input.status === "playing") return "pause";
  if (input.status === "paused" && input.trackIndex >= 0) return "resume";
  if (input.status === "idle" && input.hasResume) return "resume-saved";
  return "play-day";
}
