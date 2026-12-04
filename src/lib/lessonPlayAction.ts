export type LessonPlayStatus = "idle" | "playing" | "paused" | "ended";

export type LessonPlayAction = "pause" | "resume" | "resume-saved" | "play-day";

/**
 * The big Play button shows the day on screen, but the audio element is global.
 * Continue only resumes audio that is already loaded. Otherwise start the day
 * the person is reading, including after the published audio has ended.
 */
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

/** Name the big Play button for a screen reader. The visible word stays short. */
export function lessonPlayLabel(action: LessonPlayAction, dayLabel: string, resumeLabel: string): string {
  if (action === "pause") return "Pausar a lição";
  if (action === "resume") return "Continuar esta lição";
  if (action === "resume-saved") {
    return resumeLabel ? `Continuar em ${resumeLabel}` : "Continuar a lição salva";
  }
  return `Tocar ${dayLabel} do início`;
}

/** Next is a no-op on the last published day. Idle still starts playback. */
export function canStartNextLesson(trackIndex: number, trackCount: number): boolean {
  if (trackCount <= 0) return false;
  if (trackIndex < 0) return true;
  return trackIndex + 1 < trackCount;
}
