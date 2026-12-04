import { useEffect, useMemo, useRef, useState } from "react";
import type { QuizItem } from "@/content/frenchCourse";
import { nextQuizSession, quizItemIds, type QuizSession } from "@/lib/quizSession";

type QuizBlockProps = {
  items: QuizItem[];
  onComplete?: (score: number, total: number) => void;
};

export function QuizBlock({ items, onComplete }: QuizBlockProps) {
  const [session, setSession] = useState<QuizSession>(() => ({
    itemIds: quizItemIds(items),
    answers: {},
    submitted: false,
  }));
  const aligned = nextQuizSession(session, items);
  if (aligned !== session) setSession(aligned);
  const { answers, submitted } = aligned;
  const scoreRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!submitted) return;
    scoreRef.current?.focus();
  }, [submitted]);

  const score = useMemo(() => {
    if (!submitted) return 0;
    return items.reduce((acc, item) => {
      return acc + (answers[item.id] === item.correctIndex ? 1 : 0);
    }, 0);
  }, [answers, items, submitted]);

  const allAnswered = items.every((item) => answers[item.id] !== undefined);

  function handleSubmit() {
    if (!allAnswered) return;
    setSession((prev) => ({ ...nextQuizSession(prev, items), submitted: true }));
    const nextScore = items.reduce((acc, item) => {
      return acc + (answers[item.id] === item.correctIndex ? 1 : 0);
    }, 0);
    onComplete?.(nextScore, items.length);
  }

  function handleReset() {
    setSession((prev) => ({ ...nextQuizSession(prev, items), answers: {}, submitted: false }));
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
                      onChange={() =>
                        setSession((prev) => {
                          const current = nextQuizSession(prev, items);
                          return {
                            ...current,
                            answers: { ...current.answers, [item.id]: index },
                          };
                        })
                      }
                    />
                    <span className="min-w-0 flex-1">{option}</span>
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
            <p
              ref={scoreRef}
              tabIndex={-1}
              role="status"
              aria-live="polite"
              className="text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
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
