export type QuizSession = {
  /** Ids of the questions this session belongs to, in order. */
  itemIds: string;
  answers: Record<string, number>;
  submitted: boolean;
};

export function quizItemIds(items: { id: string }[]): string {
  return items.map((item) => item.id).join("\0");
}

/**
 * A day quiz lives inside one component that the week page reuses.
 * When the question ids change, the previous day's answers and "already
 * graded" state must not carry over.
 */
export function nextQuizSession(session: QuizSession, items: { id: string }[]): QuizSession {
  const itemIds = quizItemIds(items);
  if (session.itemIds === itemIds) return session;
  return { itemIds, answers: {}, submitted: false };
}
