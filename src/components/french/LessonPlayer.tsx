import { useId } from "react";
import { frenchLessonPlayer, formatLessonTime } from "@/lib/frenchLessonPlayer";
import { canStartNextLesson, lessonPlayAction, lessonPlayLabel } from "@/lib/lessonPlayAction";
import { useFrenchLessonPlayer } from "@/hooks/useFrenchLessonPlayer";

type LessonPlayerProps = {
  week: number;
  dayId: string;
  dayLabel: string;
  onFollow: () => void;
};

export function LessonPlayer({ week, dayId, dayLabel, onFollow }: LessonPlayerProps) {
  const player = useFrenchLessonPlayer();
  const statusId = useId();
  const playing = player.status === "playing";
  const duration = player.duration;
  const timeLabel =
    player.trackIndex >= 0
      ? `${player.label} · ${formatLessonTime(player.currentTime)} / ${formatLessonTime(duration)}`
      : player.hasResume
        ? `Parou em ${player.resumeLabel} · ${formatLessonTime(player.resumeTime)}`
        : `${dayLabel} · pronto`;

  const action = lessonPlayAction({
    status: player.status,
    trackIndex: player.trackIndex,
    hasResume: player.hasResume,
  });
  const playLabel = lessonPlayLabel(action, dayLabel, player.resumeLabel);
  let primary = `Play · ${dayLabel}`;
  if (playing) primary = "Pausa";
  else if (player.status === "paused" && player.trackIndex >= 0) primary = "Continuar";
  else if (player.status === "ended") primary = "Ouvir de novo";
  else if (player.hasResume) primary = "Continuar";
  const canNext = canStartNextLesson(player.trackIndex, frenchLessonPlayer.tracks.length);

  return (
    <section
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.06)] backdrop-blur-sm"
      aria-label="Player da aula de francês"
    >
      <div className="mx-auto max-w-3xl px-4 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <p id={statusId} className="min-w-0 truncate text-xs font-medium uppercase tracking-[0.08em] text-muted">
            {timeLabel}
          </p>
          <button
            type="button"
            onClick={() => frenchLessonPlayer.cycleRate()}
            className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-label={`Velocidade ${player.rate} vezes. Toque para mudar.`}
          >
            {player.rate}×
          </button>
        </div>

        <p
          className="mt-1 line-clamp-2 text-base font-medium leading-snug text-foreground"
          lang={player.cueLang === "fr" ? "fr" : "pt-BR"}
        >
          {player.cueText || "Um play toca a lição e segue para a próxima, com a tela bloqueada."}
        </p>
        {player.meaning ? (
          <p className="mt-0.5 line-clamp-1 text-sm text-muted" lang="pt-BR">
            {player.meaning}
          </p>
        ) : null}

        <input
          className="mt-2 h-2 w-full accent-current"
          type="range"
          min={0}
          max={duration > 0 ? duration : 0}
          step={0.25}
          value={duration > 0 ? Math.min(player.currentTime, duration) : 0}
          disabled={player.trackIndex < 0 || duration <= 0}
          aria-label="Posição na lição"
          aria-valuetext={player.cueText || formatLessonTime(player.currentTime)}
          onChange={(event) => frenchLessonPlayer.seekTo(Number(event.target.value))}
        />

        {player.error ? (
          <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
            {player.error}
          </p>
        ) : null}
        {player.status === "ended" ? (
          <p className="mt-1 text-xs text-muted">
            Fim do áudio publicado.{" "}
            <a
              className="font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              href="#prova"
            >
              Fazer a prova escrita
            </a>
          </p>
        ) : null}

        <div className="mt-2 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => frenchLessonPlayer.seekBy(-15)}
            className="rounded-full border border-border bg-card px-2 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-label="Voltar 15 segundos"
          >
            −15s
          </button>
          <button
            type="button"
            onPointerDown={() => frenchLessonPlayer.prime()}
            aria-pressed={playing}
            aria-label={playLabel}
            aria-describedby={statusId}
            onClick={() => {
              if (action === "pause") {
                frenchLessonPlayer.pause();
                return;
              }
              onFollow();
              if (action === "resume" || action === "resume-saved") {
                frenchLessonPlayer.play();
                return;
              }
              frenchLessonPlayer.playDay(week, dayId);
            }}
            className="rounded-full bg-foreground px-2 py-3 text-sm font-medium text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {primary}
          </button>
          <button
            type="button"
            onClick={() => frenchLessonPlayer.seekBy(15)}
            className="rounded-full border border-border bg-card px-2 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-label="Avançar 15 segundos"
          >
            +15s
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => {
              onFollow();
              frenchLessonPlayer.next();
            }}
            aria-label={canNext ? "Próxima lição" : "Não há próxima lição"}
            className="rounded-full border border-border bg-card px-2 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            Próx.
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 pb-1 text-xs">
          <button
            type="button"
            disabled={player.trackIndex <= 0}
            className="font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => {
              onFollow();
              frenchLessonPlayer.previousDay();
            }}
          >
            Lição anterior
          </button>
          <button
            type="button"
            className="font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => {
              onFollow();
              frenchLessonPlayer.playDay(week, dayId);
            }}
          >
            Do início de {dayLabel}
          </button>
          <button
            type="button"
            className="font-medium text-muted underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => {
              onFollow();
              frenchLessonPlayer.playWeekFromMonday(week);
            }}
          >
            Segunda desta semana, até o fim
          </button>
        </div>
      </div>
    </section>
  );
}
