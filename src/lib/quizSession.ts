export type QuizSession = {
  /** Ids of the questions this session belongs to, in order. */
  itemIds: string;
  answers: Record<string, number>;
  submitted: boolean;
};

export function quizItemIds(items: { id: string }[]): string {
  return items.map((item) => item.id).join("\0");
}

export type SavedQuiz = {
  answers?: Record<string, number>;
  submitted?: boolean;
};

export function quizScore(
  items: { id: string; correctIndex: number }[],
  answers: Record<string, number>,
): number {
  return items.reduce((acc, item) => acc + (answers[item.id] === item.correctIndex ? 1 : 0), 0);
}

/** Drop answers that do not belong to this day's questions. */
export function quizSessionFromSaved(
  items: { id: string; options: readonly string[] }[],
  saved: SavedQuiz | undefined,
): QuizSession {
  const itemIds = quizItemIds(items);
  const answers: Record<string, number> = {};
  for (const item of items) {
    const value = saved?.answers?.[item.id];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < item.options.length) {
      answers[item.id] = value;
    }
  }
  const submitted = Boolean(saved?.submitted) && items.every((item) => answers[item.id] !== undefined);
  return { itemIds, answers, submitted };
}

/**
 * A day quiz lives inside one component that the week page reuses.
 * When the question ids change, the previous day's answers and "already
 * graded" state must not carry over.
 */
export function nextQuizSession(
  session: QuizSession,
  items: { id: string; options?: readonly string[] }[],
  saved?: SavedQuiz,
): QuizSession {
  const itemIds = quizItemIds(items);
  if (session.itemIds === itemIds) return session;
  if (saved && items.every((item) => item.options)) {
    return quizSessionFromSaved(items as { id: string; options: readonly string[] }[], saved);
  }
  return { itemIds, answers: {}, submitted: false };
}
