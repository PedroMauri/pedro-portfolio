import { memo, type ReactNode, useMemo } from "react";
import { Check } from "lucide-react";
import { QuizBlock } from "@/components/french/QuizBlock";
import { WeekExam } from "@/components/french/WeekExam";
import {
  buildFullDayAudio,
  type CourseDay,
  type DayProgress,
  type ExamProgress,
  type ScriptLine,
} from "@/content/frenchCourse";
import { useFrenchLessonPlayer } from "@/hooks/useFrenchLessonPlayer";

type FrenchDayLessonProps = {
  weekNumber: number;
  day: CourseDay;
  progress: DayProgress;
  exam?: ExamProgress;
  onPatch: (patch: Partial<DayProgress>) => void;
  onExam: (result: ExamProgress) => void;
};

function DoneToggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        checked
          ? "border-accent bg-accent-softer text-foreground"
          : "border-border bg-card text-muted"
      }`}
    >
      <Check className={`size-3.5 ${checked ? "opacity-100" : "opacity-30"}`} aria-hidden />
      {checked ? "Feito" : label}
    </button>
  );
}

const ScriptList = memo(function ScriptList({
  lines,
  activeIndex,
}: {
  lines: ScriptLine[];
  activeIndex: number;
}) {
  return (
    <ol className="space-y-2">
      {lines.map((line, index) => {
        const active = activeIndex === index;
        return (
          <li
            key={`${line.lang}-${index}-${line.text.slice(0, 24)}`}
            className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${
              active
                ? "border-foreground bg-accent-softer text-foreground"
                : "border-border bg-card text-foreground"
            }`}
          >
            <span className="mr-2 text-xs font-medium uppercase tracking-[0.08em] text-muted">
              {line.lang === "pt" ? "PT" : "FR"}
            </span>
            {line.text}
          </li>
        );
      })}
    </ol>
  );
});

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-border pt-8">
      <h3 className="text-base font-medium text-foreground">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function FrenchDayLesson({
  weekNumber,
  day,
  progress,
  exam,
  onPatch,
  onExam,
}: FrenchDayLessonProps) {
  const player = useFrenchLessonPlayer();
  const fullAudio = useMemo(() => buildFullDayAudio(day), [day]);
  const playingHere = player.dayId === day.id && (player.status === "playing" || player.status === "paused");

  return (
    <div>
      <div>
        <p className="text-sm text-muted">
          {day.label} · {day.minutes}
          {progress.audioDone ? " · ouvido" : ""}
        </p>
        <h2 className="mt-1 text-2xl font-medium tracking-tight text-foreground">{day.title}</h2>
        <p className="mt-1 text-sm text-muted">{day.focus}</p>
      </div>

      <button
        type="button"
        onClick={() => player.playFromDay(weekNumber, day.id)}
        className="mt-4 inline-flex rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground"
      >
        {playingHere ? "Voltar ao início desta lição" : "Ouvir a partir desta lição"}
      </button>

      <Block title="Roteiro (se a tela estiver ligada)">
        <ScriptList
          lines={fullAudio}
          activeIndex={
            player.dayId === day.id && player.status !== "idle" && player.scriptIndex !== null
              ? player.scriptIndex
              : -1
          }
        />
      </Block>

      <Block title="Vocabulário do dia">
        <ul className="divide-y divide-border rounded-xl border border-border">
          {day.vocab.map((item) => (
            <li key={item.fr} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
              <span className="font-medium text-foreground">{item.fr}</span>
              <span className="text-sm text-muted">{item.pt}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={`Gramática — ${day.grammar.title}`}>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground">
          {day.grammar.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </Block>

      {day.id === "sun" ? (
        <WeekExam
          week={weekNumber}
          saved={exam}
          onGraded={onExam}
          onReviewDay={(dayId) => player.playFromDay(weekNumber, dayId)}
        />
      ) : null}

      <details className="mt-8 border-t border-border pt-8">
        <summary className="cursor-pointer text-base font-medium text-foreground">
          Prática opcional, com a tela ligada
        </summary>
        <div className="mt-4">
          <h3 className="text-sm font-medium text-foreground">Escrita — {day.writing.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{day.writing.prompt}</p>
          {day.writing.example ? (
            <pre className="mt-3 overflow-x-auto rounded-xl border border-border bg-card px-4 py-3 text-sm whitespace-pre-wrap text-foreground">
              {day.writing.example}
            </pre>
          ) : null}
          <label className="mt-4 block">
            <span className="sr-only">Sua escrita</span>
            <textarea
              value={progress.writingText ?? ""}
              onChange={(event) => onPatch({ writingText: event.target.value })}
              rows={6}
              placeholder="Escreva aqui…"
              className="mt-1 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <DoneToggle
            checked={Boolean(progress.writingDone)}
            label="Marcar escrita como feita"
            onChange={(writingDone) => onPatch({ writingDone })}
          />
        </div>
        <div className="mt-8">
          <h3 className="text-sm font-medium text-foreground">Quiz de múltipla escolha</h3>
          <div className="mt-4">
            <QuizBlock
              items={day.quiz}
              onComplete={(quizScore, quizTotal) => onPatch({ quizDone: true, quizScore, quizTotal })}
            />
            <DoneToggle
              checked={Boolean(progress.quizDone)}
              label="Marcar quiz como feito"
              onChange={(quizDone) => onPatch({ quizDone })}
            />
          </div>
        </div>
      </details>
    </div>
  );
}
