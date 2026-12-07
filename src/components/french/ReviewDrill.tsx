import { useId, useState, type FormEvent } from "react";
import type { WeekExamItem } from "@/content/frenchCourse/types";
import { dayIdForReviewLabel } from "@/lib/frenchReview";
import { gradeWeekExam } from "@/lib/gradeFrenchAnswer";

type ReviewDrillProps = {
  items: WeekExamItem[];
  reviews: string[];
  onOpenDay: (dayId: string) => void;
};

export function ReviewDrill({ items, reviews, onOpenDay }: ReviewDrillProps) {
  const baseId = useId();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grade, setGrade] = useState<ReturnType<typeof gradeWeekExam> | null>(null);

  if (items.length === 0) return null;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setGrade(
      gradeWeekExam(
        { passRatio: 1, items },
        answers,
      ),
    );
  }

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card px-5 py-5" aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`} className="text-lg font-medium text-foreground">
        Revisar o que errou
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Só os temas da última prova. Isto não muda a nota. A prova inteira continua mais embaixo.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {reviews.map((review) => {
          const dayId = dayIdForReviewLabel(review);
          if (!dayId) {
            return (
              <li key={review} className="rounded-full border border-border px-3 py-1.5 text-xs text-foreground">
                {review}
              </li>
            );
          }
          return (
            <li key={review}>
              <button
                type="button"
                onClick={() => onOpenDay(dayId)}
                className="rounded-full border border-border bg-accent-softer px-3 py-1.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Abrir {review}
              </button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <ol className="space-y-4">
          {items.map((item, index) => {
            const inputId = `${baseId}-${item.id}`;
            const resultId = `${inputId}-result`;
            const result = grade?.items.find((row) => row.id === item.id);
            return (
              <li key={item.id}>
                <label htmlFor={inputId} className="block text-sm font-medium text-foreground">
                  {index + 1}. {item.prompt}
                </label>
                <input
                  id={inputId}
                  value={answers[item.id] ?? ""}
                  onChange={(event) => {
                    setAnswers((prev) => ({ ...prev, [item.id]: event.target.value }));
                    setGrade(null);
                  }}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  lang="fr"
                  placeholder="em francês"
                  aria-invalid={result ? !result.correct : undefined}
                  aria-describedby={result ? resultId : undefined}
                  className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
                {result ? (
                  <p
                    id={resultId}
                    className={`mt-1.5 text-xs leading-relaxed ${result.correct ? "text-muted" : "text-red-600 dark:text-red-400"}`}
                  >
                    {result.correct ? "Certo." : `Ainda não. Resposta: ${result.answer}.`}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
        <button
          type="submit"
          className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {grade ? "Corrigir de novo" : "Treinar estes temas"}
        </button>
      </form>
      {grade ? (
        <p className="mt-4 text-sm font-medium text-foreground" role="status" aria-live="polite">
          Treino: {grade.score}/{grade.total}
        </p>
      ) : null}
    </section>
  );
}
