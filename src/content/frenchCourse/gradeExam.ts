/** Typed weekly exam. Comparison ignores accents, case, apostrophes, and hyphens. */

export const EXAM_PASS_RATIO = 0.75;

export type ExamItem = {
  id: string;
  prompt: string;
  /** Acceptable answers. Accents and capitalization are folded before compare. */
  accept: string[];
  /** Shown after grading, with proper spelling. */
  answerLabel: string;
  /** What to relisten if this item is missed. */
  review: string;
  reviewDayId: string;
};

export type ExamMiss = {
  id: string;
  prompt: string;
  given: string;
  answerLabel: string;
  review: string;
  reviewDayId: string;
};

export type ExamProgress = {
  passed: boolean;
  score: number;
  total: number;
  passMark: number;
  at: string;
  missed: ExamMiss[];
};

export function passMarkFor(total: number): number {
  if (total <= 0) return 0;
  return Math.ceil(total * EXAM_PASS_RATIO);
}

/** Fold for comparison: no accents, case, apostrophes, hyphens, or spaces. */
export function foldAnswer(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[’‘`´']/g, "")
    .replace(/[-–—]/g, "")
    .replace(/[?!.,;:()«»"“”]/g, "")
    .replace(/\s+/g, "");
}

export function answerMatches(given: string, accept: readonly string[]): boolean {
  const folded = foldAnswer(given);
  if (!folded) return false;
  return accept.some((candidate) => foldAnswer(candidate) === folded);
}

export function gradeExam(items: readonly ExamItem[], answers: Readonly<Record<string, string>>): ExamProgress {
  const total = items.length;
  const missed: ExamMiss[] = [];
  let score = 0;

  for (const item of items) {
    const given = answers[item.id] ?? "";
    if (answerMatches(given, item.accept)) {
      score += 1;
      continue;
    }
    missed.push({
      id: item.id,
      prompt: item.prompt,
      given: given.trim(),
      answerLabel: item.answerLabel,
      review: item.review,
      reviewDayId: item.reviewDayId,
    });
  }

  const passMark = passMarkFor(total);
  return {
    passed: score >= passMark && total > 0,
    score,
    total,
    passMark,
    at: new Date().toISOString(),
    missed,
  };
}
