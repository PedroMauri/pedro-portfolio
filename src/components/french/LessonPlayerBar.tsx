import { Pause, Play } from "lucide-react";
import { formatClock } from "@/content/frenchCourse/lessonClock";
import { useFrenchLessonPlayer } from "@/hooks/useFrenchLessonPlayer";
import { PLAYBACK_RATES } from "@/lib/frenchLessonPlayer";

export function LessonPlayerBar() {
  const player = useFrenchLessonPlayer();
  const playing = player.status === "playing";
  const ended = player.status === "ended" || Boolean(player.resume?.ended && player.currentTime < 0.4);
  const resume = player.resume;
  const primaryLabel = playing
    ? "Pausar"
    : player.currentTime > 1 && player.status === "paused"
      ? "Continuar"
      : resume && !resume.ended && resume.time > 1 && player.currentTime < 0.4
        ? `Continuar · ${resume.dayLabel} · ${formatClock(resume.time)}`
        : ended
          ? "Ouvir de novo"
          : "Play — a semana inteira";

  return (
    <div className="sticky top-[4.25rem] z-40 mt-8 rounded-2xl border border-border bg-background/95 p-4 shadow-sm backdrop-blur">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            {player.dayLabel ? `${player.dayLabel} · ${player.dayTitle}` : "Semana 1"}
          </p>
          <p className="mt-1 text-xs text-muted">
            Um play segue até o fim da semana, com a tela bloqueada.
          </p>
        </div>
        <p className="shrink-0 text-xs tabular-nums text-muted">
          {formatClock(player.currentTime)} / {formatClock(player.duration)}
        </p>
      </div>

      {player.lineText ? (
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-foreground">
          <span className="mr-2 text-xs font-medium uppercase tracking-[0.08em] text-muted">
            {player.reviewing ? "Revisão · " : ""}
            {player.repeating ? "Repita" : player.lineLang === "fr" ? "FR" : "PT"}
          </span>
          {player.lineText}
        </p>
      ) : (
        <p className="mt-3 text-sm text-muted">
          Francês, uma pausa para repetir, e o sentido em português. A revisão do que já passou entra no começo de cada dia.
        </p>
      )}

      <label className="mt-3 block">
        <span className="sr-only">Posição do áudio</span>
        <input
          type="range"
          min={0}
          max={player.duration || 0}
          step={0.1}
          value={Math.min(player.currentTime, player.duration || 0)}
          disabled={!player.duration}
          onChange={(event) => player.seek(Number(event.target.value))}
          className="w-full"
        />
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => player.toggle()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-medium text-background sm:flex-none"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          {primaryLabel}
        </button>
        <button
          type="button"
          onClick={() => player.playFromStart()}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground"
        >
          Do início
        </button>
        <button
          type="button"
          onClick={() => player.prevChapter()}
          disabled={!player.canPrev}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground disabled:opacity-40"
        >
          Lição anterior
        </button>
        <button
          type="button"
          onClick={() => player.nextChapter()}
          disabled={!player.canNext}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground disabled:opacity-40"
        >
          Próxima lição
        </button>
        <button
          type="button"
          onClick={() => player.skip(-10)}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground"
        >
          −10s
        </button>
        <button
          type="button"
          onClick={() => player.skip(15)}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground"
        >
          +15s
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Velocidade">
        <span className="text-xs font-medium uppercase tracking-[0.08em] text-muted">Velocidade</span>
        {PLAYBACK_RATES.map((rate) => (
          <button
            key={rate}
            type="button"
            aria-pressed={player.rate === rate}
            onClick={() => player.setRate(rate)}
            className={`min-h-9 rounded-full px-3 py-1.5 text-sm font-medium ${
              player.rate === rate
                ? "bg-foreground text-background"
                : "border border-border bg-card text-foreground"
            }`}
          >
            {rate === 1 ? "1×" : `${rate.toString().replace(".", ",")}×`}
          </button>
        ))}
      </div>

      {player.error ? <p className="mt-3 text-sm text-red-700 dark:text-red-400">{player.error}</p> : null}
      <p className="mt-3 text-xs leading-relaxed text-muted">
        No iPhone, o botão de silêncio não corta esta aula. Play, pausa e a lição seguinte também ficam na tela bloqueada.
        Escolha a velocidade antes de guardar o celular.
      </p>
    </div>
  );
}
