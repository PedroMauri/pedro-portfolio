export type AnswerMatch = "exact" | "miss";

export type GradedItem = {
  id: string;
  prompt: string;
  answer: string;
  review: string;
  correct: boolean;
  match: AnswerMatch;
};

export type ExamGrade = {
  score: number;
  total: number;
  required: number;
  passed: boolean;
  items: GradedItem[];
  /** Missed topics, in first-seen order. */
  reviews: string[];
};

type ExamLike = {
  passRatio: number;
  items: {
    id: string;
    prompt: string;
    accept: string[];
    answer: string;
    review: string;
  }[];
};

/**
 * Accents, case, apostrophes, hyphens, and punctuation do not change the grade.
 * "Ça va ?" and "ca va" are the same answer. Short words are not fuzzy-matched,
 * so six and dix stay different.
 */
export function normalizeFrenchAnswer(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`´]/g, "")
    .replace(/[-‐‑‒–—]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(value: string) {
  return value.replace(/\s+/g, "");
}

export function matchFrenchAnswer(given: string, accept: string[]): AnswerMatch {
  const norm = normalizeFrenchAnswer(given);
  if (!norm) return "miss";
  const targets = accept.map(normalizeFrenchAnswer).filter(Boolean);
  if (targets.some((target) => target === norm || compact(target) === compact(norm))) {
    return "exact";
  }
  return "miss";
}

export function requiredToPass(total: number, passRatio: number) {
  if (total <= 0) return 0;
  const ratio = passRatio > 0 && passRatio <= 1 ? passRatio : 0.75;
  return Math.ceil(total * ratio);
}

export function gradeWeekExam(exam: ExamLike, answers: Record<string, string>): ExamGrade {
  const items: GradedItem[] = exam.items.map((item) => {
    const match = matchFrenchAnswer(answers[item.id] ?? "", item.accept);
    return {
      id: item.id,
      prompt: item.prompt,
      answer: item.answer,
      review: item.review,
      match,
      correct: match !== "miss",
    };
  });
  const score = items.filter((item) => item.correct).length;
  const total = items.length;
  const required = requiredToPass(total, exam.passRatio);
  const reviews: string[] = [];
  for (const item of items) {
    if (!item.correct && !reviews.includes(item.review)) reviews.push(item.review);
  }
  return {
    score,
    total,
    required,
    passed: total > 0 && score >= required,
    items,
    reviews,
  };
}

export type ExamRecord = {
  passed: boolean;
  bestScore: number;
  lastScore: number;
  total: number;
  required: number;
  /** Missed topics from the latest attempt, including a passing attempt. */
  reviews: string[];
  at: string;
};

/** Drop blank lines so a cleared field does not stay in the saved draft. */
export function nextExamDraft(
  previous: Record<string, string> | undefined,
  itemId: string,
  value: string,
): Record<string, string> {
  const next = { ...(previous ?? {}) };
  if (value.trim() === "") delete next[itemId];
  else next[itemId] = value;
  return next;
}

/**
 * A perfect pass should name the next published week when one exists.
 * Missed topics stay listed. The “audio not published yet” line is only for the last week.
 */
export function passedExamFollowUp(
  reviews: string[],
  next: { week: number; title: string } | null,
): string {
  if (reviews.length > 0) {
    return `Passou. Ainda vale rever: ${reviews.join("; ")}.`;
  }
  if (next) {
    return `Esta semana ficou. Semana ${next.week} · ${next.title} continua o áudio.`;
  }
  return "Esta semana ficou. O áudio da próxima fase entra aqui quando estiver publicado.";
}

/** Once passed, later attempts cannot take the pass away. Reviews always follow the latest attempt. */
export function nextExamRecord(
  previous: { passed?: boolean; bestScore?: number } | undefined,
  grade: ExamGrade,
  at: string,
): ExamRecord {
  return {
    passed: Boolean(previous?.passed) || grade.passed,
    bestScore: Math.max(previous?.bestScore ?? 0, grade.score),
    lastScore: grade.score,
    total: grade.total,
    required: grade.required,
    reviews: grade.reviews,
    at,
  };
}
