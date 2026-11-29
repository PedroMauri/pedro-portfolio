import raw from "./lessonTimeline.json";

export type LessonCue = {
  t: number;
  dayId: string;
  lang: "pt" | "fr";
  text: string;
  clipSec: number;
  review?: boolean;
  scriptIndex?: number;
};

export type LessonChapter = {
  dayId: string;
  label: string;
  title: string;
  start: number;
  end: number;
};

export type WeekLesson = {
  week: number;
  file: string;
  duration: number;
  chapters: LessonChapter[];
  cues: LessonCue[];
};

type TimelineFile = {
  repeatPauseSec: number;
  breathSec: number;
  weeks: WeekLesson[];
};

const data = raw as TimelineFile;

export const lessonWeeks: WeekLesson[] = data.weeks;
export const lessonRepeatPauseSec = data.repeatPauseSec;

export function getLessonWeek(week: number): WeekLesson | undefined {
  return lessonWeeks.find((item) => item.week === week);
}
