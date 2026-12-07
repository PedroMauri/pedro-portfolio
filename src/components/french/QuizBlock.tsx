import { useMemo, useState } from "react";
import type { QuizItem } from "@/content/frenchCourse";
import {
  nextQuizSession,
  quizScore,
  quizSessionFromSaved,
  type QuizSession,
  type SavedQuiz,
} from "@/lib/quizSession";

type QuizBlockProps = {
  items: QuizItem[];
  saved?: SavedQuiz;
  onSession?: (session: { answers: Record<string, number>; submitted: boolean; score: number; total: number }) => void;
};

export function QuizBlock({ items, saved, onSession }: QuizBlockProps) {
  const [session, setSession] = useState<QuizSession>(() => quizSessionFromSaved(items, saved));
  const aligned = nextQuizSession(session, items, saved);
  if (aligned !== session) setSession(aligned);
  const { answers, submitted } = aligned;

  const score = useMemo(() => {
    if (!submitted) return 0;
    return quizScore(items, answers);
  }, [answers, items, submitted]);

  function publish(next: QuizSession) {
    setSession(next);
    onSession?.({
      answers: next.answers,
      submitted: next.submitted,
      score: next.submitted ? quizScore(items, next.answers) : 0,
      total: items.length,
    });
  }

  const allAnswered = items.every((item) => answers[item.id] !== undefined);

  function handleSubmit() {
    if (!allAnswered) return;
    publish({ ...nextQuizSession(session, items, saved), submitted: true });
  }

  function handleReset() {
    publish({ ...nextQuizSession(session, items, saved), answers: {}, submitted: false });
  }

  return (
    <div className="space-y-5">
      {items.map((item) => {
        const chosen = answers[item.id];
        const explainId = `${item.id}-explain`;
        const showExplain = Boolean(submitted && item.explain && chosen !== item.correctIndex);
        return (
          <fieldset key={item.id} className="space-y-2" aria-describedby={showExplain ? explainId : undefined}>
            <legend className="text-sm font-medium text-foreground">{item.prompt}</legend>
            <div className="space-y-2">
              {item.options.map((option, index) => {
                const selected = chosen === index;
                let stateClass = "border-border bg-card hover:bg-accent-softer";
                if (submitted) {
                  if (index === item.correctIndex) {
                    stateClass = "border-accent bg-accent-softer";
                  } else if (selected) {
                    stateClass = "border-border bg-card opacity-60";
                  }
                } else if (selected) {
                  stateClass = "border-foreground bg-accent-softer";
                }
                const wrong = submitted && selected && index !== item.correctIndex;
                const right = submitted && index === item.correctIndex;
                return (
                  <label
                    key={`${item.id}-${index}`}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm text-foreground ${stateClass}`}
                  >
                    <input
                      type="radio"
                      className="mt-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      name={item.id}
                      checked={selected}
                      disabled={submitted}
                      aria-invalid={wrong || undefined}
                      onChange={() => {
                        const current = nextQuizSession(session, items, saved);
                        publish({
                          ...current,
                          answers: { ...current.answers, [item.id]: index },
                        });
                      }}
                    />
                    <span className="min-w-0 flex-1" lang="fr">
                      {option}
                    </span>
                    {right ? <span className="text-xs font-medium text-foreground">Certa</span> : null}
                    {wrong ? (
                      <span className="text-xs font-medium text-red-600 dark:text-red-400">Errada</span>
                    ) : null}
                  </label>
                );
              })}
            </div>
            {showExplain ? (
              <p id={explainId} className="text-xs text-muted">
                {item.explain}
              </p>
            ) : null}
          </fieldset>
        );
      })}

      <div className="flex flex-wrap items-center gap-3">
        {!submitted ? (
          <button
            type="button"
            disabled={!allAnswered}
            onClick={handleSubmit}
            className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Conferir respostas
          </button>
        ) : (
          <>
            <p role="status" aria-live="polite" className="text-sm font-medium text-foreground">
              Acertos: {score}/{items.length}
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Tentar de novo
            </button>
          </>
        )}
        {!submitted && !allAnswered ? (
          <p className="text-xs text-muted">Responda todas para conferir.</p>
        ) : null}
      </div>
    </div>
  );
}
