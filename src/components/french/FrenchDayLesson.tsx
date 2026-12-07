import { useEffect, useRef, type ReactNode } from "react";
import { Check } from "lucide-react";
import { QuizBlock } from "@/components/french/QuizBlock";
import { lessonTrackFor } from "@/content/frenchCourse/lessonCatalog";
import type { CourseDay, DayProgress } from "@/content/frenchCourse";
import { useFrenchLessonCue } from "@/hooks/useFrenchLessonPlayer";
import { frenchLessonPlayer } from "@/lib/frenchLessonPlayer";

type FrenchDayLessonProps = {
  week: number;
  day: CourseDay;
  progress: DayProgress;
  onPatch: (patch: Partial<DayProgress>) => void;
};

const sectionLabel = {
  review: "Revisão",
  lesson: "Lição",
  vocab: "Vocabulário",
  grammar: "Gramática",
} as const;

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
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
      className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        checked ? "border-accent bg-accent-softer text-foreground" : "border-border bg-card text-muted"
      }`}
    >
      <Check className={`size-3.5 ${checked ? "opacity-100" : "opacity-30"}`} aria-hidden />
      {checked ? "Feito" : label}
    </button>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-border pt-8">
      <h3 className="text-base font-medium text-foreground">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ScriptCue({
  active,
  heading,
  lang,
  section,
  text,
  onPlay,
}: {
  active: boolean;
  heading: boolean;
  lang: "pt" | "fr";
  section: keyof typeof sectionLabel;
  text: string;
  onPlay: () => void;
}) {
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={`scroll-mb-64 rounded-xl border text-sm leading-relaxed ${
        active ? "border-foreground bg-accent-softer text-foreground" : "border-border bg-card text-foreground"
      }`}
    >
      <button
        type="button"
        onClick={onPlay}
        className="w-full rounded-xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        <span className="sr-only">Ouvir esta frase. </span>
        {heading ? (
          <span className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-accent-dark">
            {sectionLabel[section]}
          </span>
        ) : null}
        <span className="mr-2 text-xs font-medium uppercase tracking-[0.08em] text-muted">
          {lang === "pt" ? "PT" : "FR"}
        </span>
        <span lang={lang === "fr" ? "fr" : "pt-BR"}>{text}</span>
        {active ? <span className="sr-only"> Tocando agora.</span> : null}
      </button>
    </li>
  );
}

function DayScript({ week, dayId }: { week: number; dayId: string }) {
  const track = lessonTrackFor(week, dayId);
  const cue = useFrenchLessonCue();
  const listRef = useRef<HTMLOListElement>(null);
  const playingHere = cue.week === week && cue.dayId === dayId && cue.status !== "idle";

  useEffect(() => {
    if (!playingHere || cue.cueIndex < 0) return;
    const node = listRef.current?.querySelector<HTMLElement>("[aria-current='step']");
    if (!node || !listRef.current) return;
    const playerClearance = 240;
    const listRect = listRef.current.getBoundingClientRect();
    const readingScript = listRect.bottom > 80 && listRect.top < window.innerHeight - playerClearance;
    if (!readingScript) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [playingHere, cue.cueIndex]);

  if (!track) {
    return <p className="text-sm text-muted">O áudio contínuo deste dia ainda não está no site.</p>;
  }

  return (
    <ol ref={listRef} className="space-y-2" aria-label="Roteiro da lição">
      {track.cues.map((line, index) => {
        const previous = track.cues[index - 1];
        return (
          <ScriptCue
            key={`${line.t}-${index}`}
            active={playingHere && cue.cueIndex === index}
            heading={!previous || previous.section !== line.section}
            lang={line.lang}
            section={line.section}
            text={line.text}
            onPlay={() => frenchLessonPlayer.playAt(week, dayId, line.t)}
          />
        );
      })}
    </ol>
  );
}

export function FrenchDayLesson({ week, day, progress, onPatch }: FrenchDayLessonProps) {
  return (
    <div>
      <div>
        <p className="text-sm text-muted">
          {day.label} · {day.minutes}
        </p>
        <h2 className="mt-1 text-2xl font-medium tracking-tight text-foreground">{day.title}</h2>
        <p className="mt-1 text-sm text-muted">{day.focus}</p>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-accent-softer px-5 py-5">
        <p className="text-sm font-medium text-foreground">Áudio da lição</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          O play fica fixo embaixo. Uma frase em francês, uma pausa para você repetir, depois o
          sentido em português. No fim do dia o próximo começa sozinho — também com a tela apagada.
        </p>
        <DoneToggle
          checked={Boolean(progress.audioDone)}
          label="Marcar áudio do dia como ouvido"
          onChange={(audioDone) => onPatch({ audioDone })}
        />
      </div>

      <Block title="Roteiro (acompanhe se a tela estiver ligada)">
        <DayScript week={week} dayId={day.id} />
      </Block>

      <Block title="Vocabulário do dia">
        <ul className="divide-y divide-border rounded-xl border border-border">
          {day.vocab.map((item) => (
            <li key={item.fr} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
              <span className="font-medium text-foreground" lang="fr">
                {item.fr}
              </span>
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

      <Block title={`Escrita — ${day.writing.title}`}>
        <p className="text-sm leading-relaxed text-muted">{day.writing.prompt}</p>
        {day.writing.example ? (
          <pre lang="fr" className="mt-3 overflow-x-auto rounded-xl border border-border bg-card px-4 py-3 text-sm whitespace-pre-wrap text-foreground">
            {day.writing.example}
          </pre>
        ) : null}
        <label className="mt-4 block">
          <span className="text-sm font-medium text-foreground">Sua escrita (opcional, não é a prova da semana)</span>
          <textarea
            value={progress.writingText ?? ""}
            onChange={(event) => onPatch({ writingText: event.target.value })}
            rows={6}
            lang="fr"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="Escreva aqui…"
            className="mt-2 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
        <DoneToggle
          checked={Boolean(progress.writingDone)}
          label="Marcar escrita como feita"
          onChange={(writingDone) => onPatch({ writingDone })}
        />
      </Block>

      <Block title="Quiz do dia (opcional)">
        <QuizBlock
          items={day.quiz}
          saved={{ answers: progress.quizAnswers, submitted: progress.quizSubmitted }}
          onSession={({ answers, submitted, score, total }) =>
            onPatch({
              quizAnswers: answers,
              quizSubmitted: submitted,
              quizDone: submitted,
              quizScore: submitted ? score : undefined,
              quizTotal: submitted ? total : undefined,
            })
          }
        />
        <DoneToggle
          checked={Boolean(progress.quizDone)}
          label="Marcar quiz como feito"
          onChange={(quizDone) => onPatch({ quizDone })}
        />
      </Block>
    </div>
  );
}
