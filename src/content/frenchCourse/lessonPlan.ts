import {
  buildGrammarAudio,
  buildVocabRecapAudio,
  vocabFrenchForms,
} from "./buildDayAudio";
import type { CourseWeek, ScriptLine } from "./types";

export type PlanSection = "review" | "lesson" | "vocab" | "grammar";

export type PlannedLine = {
  lang: "pt" | "fr";
  text: string;
  section: PlanSection;
  /** Silence after this line so he can repeat out loud. */
  pauseAfter: number;
};

export const REVIEW_INTRO = "Revisão rápida. Repita cada frase em francês.";
export const REVIEW_OUTRO = "Fim da revisão. Agora a lição de hoje.";

function tag(lines: ScriptLine[], section: PlanSection): PlannedLine[] {
  return lines.map((line) => ({
    lang: line.lang,
    text: line.text,
    section,
    pauseAfter: 0,
  }));
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * French phrase, then a real pause to repeat, then the Portuguese meaning.
 * Consecutive French lines (a scene) stay closer together so the dialogue
 * still sounds like a dialogue.
 */
export function pauseAfterLine(line: PlannedLine, next: PlannedLine | undefined) {
  if (line.lang === "fr") {
    const scene = next?.lang === "fr" && line.section !== "review";
    if (scene) return 0.45;
    const words = wordCount(line.text);
    const base = words <= 3 ? 1.8 : words <= 8 ? 2.3 : 3;
    return line.section === "review" ? Math.max(base, 2.2) : base;
  }
  if (next?.lang === "fr") return 0.28;
  return 0.4;
}

function reviewLines(week: CourseWeek, dayIndex: number): PlannedLine[] {
  if (dayIndex <= 0) return [];
  const weights = [4, 3, 2, 1];
  const picked: PlannedLine[] = [
    { lang: "pt", text: REVIEW_INTRO, section: "review", pauseAfter: 0 },
  ];
  let count = 0;
  for (let ago = 1; ago <= dayIndex && count < 8; ago += 1) {
    const day = week.days[dayIndex - ago];
    const take = weights[ago - 1] ?? 1;
    for (const item of day.vocab.slice(0, take)) {
      if (count >= 8) break;
      const form = vocabFrenchForms(item.fr)[0];
      if (!form) continue;
      picked.push({ lang: "fr", text: form, section: "review", pauseAfter: 0 });
      picked.push({ lang: "pt", text: item.pt, section: "review", pauseAfter: 0 });
      count += 1;
    }
  }
  if (count === 0) return [];
  picked.push({ lang: "pt", text: REVIEW_OUTRO, section: "review", pauseAfter: 0 });
  return picked;
}

/** Spoken order for one day, including spaced review of earlier days. */
export function planDayAudio(week: CourseWeek, dayIndex: number): PlannedLine[] {
  const day = week.days[dayIndex];
  const lines = [
    ...reviewLines(week, dayIndex),
    ...tag(day.lessonAudio, "lesson"),
    ...tag(buildVocabRecapAudio(day.vocab), "vocab"),
    ...tag(buildGrammarAudio(day.grammar), "grammar"),
  ];
  return lines.map((line, index) => ({
    ...line,
    pauseAfter: pauseAfterLine(line, lines[index + 1]),
  }));
}
