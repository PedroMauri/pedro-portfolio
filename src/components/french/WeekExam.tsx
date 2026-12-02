import { useEffect, useId, useState, type FormEvent } from "react";
import type { StoredExam } from "@/content/frenchCourse";
import type { WeekExam as WeekExamData } from "@/content/frenchCourse";
import { gradeWeekExam, nextExamDraft, nextExamRecord, requiredToPass } from "@/lib/gradeFrenchAnswer";

type WeekExamProps = {
  exam: WeekExamData;
  saved: StoredExam | undefined;
  draft: Record<string, string> | undefined;
  onDraft: (draft: Record<string, string>) => void;
  onSave: (result: StoredExam) => void;
};

export function WeekExam({ exam, saved, draft, onDraft, onSave }: WeekExamProps) {
  const baseId = useId();
  const [answers, setAnswers] = useState<Record<string, string>>(draft ?? {});
  const [grade, setGrade] = useState<ReturnType<typeof gradeWeekExam> | null>(null);
  const required = requiredToPass(exam.items.length, exam.passRatio);
  const percent = Math.round(exam.passRatio * 100);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next = gradeWeekExam(exam, answers);
    setGrade(next);
    onSave(nextExamRecord(saved, next, new Date().toISOString()));
  }

  useEffect(() => {
    if (!grade) return;
    const node = document.getElementById("prova-resultado");
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    node.focus({ preventScroll: true });
  }, [grade]);

  return (
    <section id="prova" className="scroll-mt-24 mt-16 border-t border-border pt-10">
      <p className="text-sm font-medium uppercase tracking-[0.1em] text-accent-dark">Fim da semana</p>
      <h2 className="mt-2 text-2xl font-medium tracking-tight text-foreground">{exam.title}</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Escreva em francês. Acento, maiúscula e pontuação não reprovam. Para passar: {required} de{" "}
        {exam.items.length} ({percent}%).
      </p>

      {saved ? (
        <p
          className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
            saved.passed
              ? "border-accent bg-accent-softer text-foreground"
              : "border-border bg-card text-foreground"
          }`}
        >
          {saved.passed
            ? `Você já passou. Melhor nota: ${saved.bestScore}/${saved.total}.`
            : `Última tentativa: ${saved.lastScore}/${saved.total}. Ainda não passou.`}
          {saved.reviews.length > 0 ? ` Revise: ${saved.reviews.join("; ")}.` : ""}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <ol className="space-y-5">
          {exam.items.map((item, index) => {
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
                    const next = nextExamDraft(answers, item.id, event.target.value);
                    setAnswers(next);
                    onDraft(next);
                  }}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  lang="fr"
                  placeholder="em francês"
                  aria-invalid={result ? !result.correct : undefined}
                  aria-describedby={result ? resultId : undefined}
                  className="mt-2 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
                {result ? (
                  <p
                    id={resultId}
                    className={`mt-1.5 text-xs leading-relaxed ${result.correct ? "text-muted" : "text-red-600 dark:text-red-400"}`}
                  >
                    {result.correct
                      ? "Certo."
                      : `Ainda não. Resposta: ${result.answer}. Revise: ${result.review}.`}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
        <button
          type="submit"
          className="rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {grade ? "Corrigir de novo" : "Corrigir prova"}
        </button>
      </form>

      {grade ? (
        <div
          id="prova-resultado"
          className={`mt-6 scroll-mt-24 rounded-2xl border px-5 py-4 ${
            grade.passed ? "border-accent bg-accent-softer" : "border-border bg-card"
          }`}
          role="status"
          aria-live="polite"
          tabIndex={-1}
        >
          <p className="text-lg font-medium text-foreground">
            {grade.passed ? "Passou" : "Ainda não passou"} · {grade.score}/{grade.total}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {grade.passed
              ? grade.reviews.length > 0
                ? `Passou. Ainda vale rever: ${grade.reviews.join("; ")}.`
                : "Esta semana ficou. O áudio da próxima fase entra aqui quando estiver publicado."
              : `Precisa de ${grade.required}. Ouça de novo e revise: ${grade.reviews.join("; ")}.`}
          </p>
        </div>
      ) : null}
    </section>
  );
}
