import type { CourseWeek, WeekMeta } from "./types";
import { week01 } from "./week01.ts";
import { week02 } from "./week02.ts";
import { week03 } from "./week03.ts";
import { week04 } from "./week04.ts";

export type {
  CourseDay,
  CourseWeek,
  ScriptLine,
  VocabItem,
  QuizItem,
  WeekMeta,
  WeekExam,
  WeekExamItem,
} from "./types";

export { buildFullDayAudio, buildVocabRecapAudio, buildGrammarAudio, dayAudioRecapPhrases } from "./buildDayAudio";

export const frenchCourseWeeks: CourseWeek[] = [week01, week02, week03, week04];

export const frenchCourseRoadmap: WeekMeta[] = [
  { week: 1, title: "Bonjour — primeiro contato", theme: "Seg–sáb lições · Dom prova da semana", level: "A0", published: true },
  { week: 2, title: "Ma journée", theme: "Dias da semana e rotina", level: "A0", published: true },
  { week: 3, title: "Chez moi", theme: "Casa e família", level: "A0–A1", published: true },
  { week: 4, title: "Au travail", theme: "Trabalho em Calgary", level: "A1", published: true },
  { week: 5, title: "Le temps", theme: "Horas e tempo", level: "A1", published: false },
  { week: 6, title: "Nourriture", theme: "Comida e preferências", level: "A1", published: false },
  { week: 7, title: "Questions", theme: "Qui, quoi, où, quand, pourquoi", level: "A1", published: false },
  { week: 8, title: "Récap mês 1", theme: "Checkpoint A1", level: "A1", published: false },
];

export const FRENCH_COURSE_PROGRESS_KEY = "french-course-progress-v2";

export type DayProgress = {
  audioDone?: boolean;
  writingDone?: boolean;
  quizDone?: boolean;
  quizScore?: number;
  quizTotal?: number;
  /** Chosen option index per question, so a reload keeps the day quiz. */
  quizAnswers?: Record<string, number>;
  quizSubmitted?: boolean;
  writingText?: string;
};

export type StoredExam = {
  passed: boolean;
  bestScore: number;
  lastScore: number;
  total: number;
  required: number;
  reviews: string[];
  at: string;
};

export type WeekProgress = {
  days: Partial<Record<string, DayProgress>>;
  weekComplete?: boolean;
  exam?: StoredExam;
  /** In-progress written answers, so a reload does not clear the exam. */
  examDraft?: Record<string, string>;
};

export type CourseProgress = {
  currentWeek: number;
  weeks: Record<string, WeekProgress>;
};

export function loadCourseProgress(): CourseProgress {
  try {
    const raw = localStorage.getItem(FRENCH_COURSE_PROGRESS_KEY);
    if (!raw) return { currentWeek: 1, weeks: {} };
    const parsed = JSON.parse(raw) as CourseProgress;
    return {
      currentWeek: parsed.currentWeek || 1,
      weeks: parsed.weeks || {},
    };
  } catch {
    return { currentWeek: 1, weeks: {} };
  }
}

export function saveCourseProgress(progress: CourseProgress) {
  localStorage.setItem(FRENCH_COURSE_PROGRESS_KEY, JSON.stringify(progress));
}

export function getWeek(weekNumber: number): CourseWeek | undefined {
  return frenchCourseWeeks.find((w) => w.week === weekNumber);
}

/** A day counts as done when its continuous lesson has been heard. */
export function isDayComplete(day: DayProgress | undefined): boolean {
  return Boolean(day?.audioDone);
}

export function weekCompletionPercent(week: CourseWeek, progress: WeekProgress | undefined): number {
  const total = week.days.length;
  if (!progress || total === 0) return 0;
  const done = week.days.filter((d) => isDayComplete(progress.days[d.id])).length;
  return Math.round((done / total) * 100);
}
