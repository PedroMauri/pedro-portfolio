import manifest from "./lessonManifest.json";
import { resolveLessonAudioUrl } from "./lessonAudio";

export type LessonCue = {
  t: number;
  lang: "pt" | "fr";
  text: string;
  section: "review" | "lesson" | "vocab" | "grammar";
};

export type LessonTrack = {
  week: number;
  dayId: string;
  label: string;
  title: string;
  phase: string;
  src: string;
  duration: number;
  cues: LessonCue[];
};

type ManifestTrack = {
  week: number;
  dayId: string;
  label: string;
  title: string;
  phase: string;
  file: string;
  duration: number;
  cues: LessonCue[];
};

const rawTracks = (manifest as { tracks: ManifestTrack[] }).tracks;

export const lessonTracks: LessonTrack[] = rawTracks.flatMap((track) => {
  const src = resolveLessonAudioUrl(track.file);
  if (!src) return [];
  return [
    {
      week: track.week,
      dayId: track.dayId,
      label: track.label,
      title: track.title,
      phase: track.phase,
      src,
      duration: track.duration,
      cues: track.cues,
    },
  ];
});

export function lessonTrackFor(week: number, dayId: string) {
  return lessonTracks.find((track) => track.week === week && track.dayId === dayId);
}

export function meaningAfter(cues: LessonCue[], index: number) {
  const cue = cues[index];
  if (!cue || cue.lang !== "fr") return null;
  const next = cues[index + 1];
  if (next?.lang !== "pt") return null;
  return next.text;
}
