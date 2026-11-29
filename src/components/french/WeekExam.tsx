import { useEffect, useState } from "react";
import { gradeExam, passMarkFor, type ExamProgress } from "@/content/frenchCourse/gradeExam";
import { examForWeek } from "@/content/frenchCourse/week01Exam";

const DAY_LABEL: Record<string, string> = {
  mon: "segunda",
  tue: "terça",
  wed: "quarta",
  thu: "quinta",
  fri: "sexta",
  sat: "sábado",
  sun: "domingo",
};

type WeekExamProps = {
  week: number;
  saved?: ExamProgress;
  onGraded: (result: ExamProgress) => void;
  onReviewDay: (dayId: string) => void;
};

function draftKey(week: number) {
  return `french-exam-draft-w${week}`;
}

function loadDraft(week: number): Record<string, string> {
  try {
    const raw = localStorage.getItem(draftKey(week));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function WeekExam({ week, saved, onGraded, onReviewDay }: WeekExamProps) {
  const items = examForWeek(week);
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    typeof window === "undefined" ? {} : loadDraft(week),
  );
  const [retrying, setRetrying] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(draftKey(week), JSON.stringify(answers));
    } catch {
      /* private mode or full storage */
    }
  }, [answers, week]);

  if (!items) return null;

  const showResult = Boolean(saved) && !retrying;
  const filled = items.filter((item) => (answers[item.id] ?? "").trim()).length;

  function submit() {
    if (!items) return;
    if (items.some((item) => !(answers[item.id] ?? "").trim())) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setRetrying(false);
    onGraded(gradeExam(items, answers));
  }

  return (
    <section id="prova" className="mt-8 scroll-mt-36 rounded-2xl border border-border bg-card px-5 py-5">
      <h3 className="text-base font-medium text-foreground">Prova escrita da semana</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Responda em francês, sem olhar o roteiro. Acentos, maiúsculas e apóstrofos não contam
        (je mappelle vale je m&apos;appelle).         Precisa de {passMarkFor(items.length)} de {items.length}.
      </p>

      {showResult && saved ? (
        <div className="mt-5 space-y-4">
          <p className="text-lg font-medium text-foreground" role="status">
            {saved.passed ? "Passou." : "Ainda não."} {saved.score} de {saved.total}.
          </p>
          <p className="text-sm leading-relaxed text-muted">
            {saved.passed
              ? "Esta semana está fechada. Semana 2 ainda não entrou no site — pode ouvir a semana 1 de novo para fixar."
              : `A nota de corte é ${saved.passMark} de ${saved.total}. Ouça de novo o que ficou abaixo e tente outra vez.`}
          </p>
          {saved.missed.length ? (
            <ul className="space-y-3">
              {saved.missed.map((miss) => (
                <li key={miss.id} className="rounded-xl border border-border px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{miss.prompt}</p>
                  <p className="mt-1 text-sm text-muted">
                    Você escreveu: {miss.given || "—"}
                  </p>
                  <p className="mt-1 text-sm text-foreground">Resposta: {miss.answerLabel}</p>
                  <p className="mt-1 text-sm text-muted">{miss.review}</p>
                  <button
                    type="button"
                    onClick={() => onReviewDay(miss.reviewDayId)}
                    className="mt-2 text-sm font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Ouvir {DAY_LABEL[miss.reviewDayId] ?? "esta lição"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nada para revisar. As {saved.total} respostas bateram.</p>
          )}
          <button
            type="button"
            onClick={() => setRetrying(true)}
            className="rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground"
          >
            Tentar de novo
          </button>
        </div>
      ) : (
        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {items.map((item, index) => (
            <label key={item.id} className="block">
              <span className="text-sm font-medium text-foreground">
                {index + 1}. {item.prompt}
              </span>
              <input
                value={answers[item.id] ?? ""}
                onChange={(event) => {
                  setMissing(false);
                  setAnswers((prev) => ({ ...prev, [item.id]: event.target.value }));
                }}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-full bg-foreground px-4 py-2.5 text-sm font-medium text-background"
            >
              Corrigir prova
            </button>
            <p className="text-sm text-muted">
              {filled}/{items.length} respondidas
            </p>
          </div>
          {missing ? (
            <p className="text-sm text-red-700 dark:text-red-400" role="alert">
              Responda todas antes de corrigir.
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
