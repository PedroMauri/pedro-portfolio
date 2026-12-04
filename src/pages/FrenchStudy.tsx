import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AdminBackLink } from "@/components/AdminBackLink";
import { FrenchDayLesson } from "@/components/french/FrenchDayLesson";
import { LessonPlayer } from "@/components/french/LessonPlayer";
import { ReviewDrill } from "@/components/french/ReviewDrill";
import { WeekExam } from "@/components/french/WeekExam";
import { Seo } from "@/components/Seo";
import { ADMIN_PATH, ADMIN_STORAGE_KEY } from "@/content/admin";
import {
  frenchCourseRoadmap,
  getWeek,
  isDayComplete,
  loadCourseProgress,
  saveCourseProgress,
  weekCompletionPercent,
  type CourseProgress,
  type DayProgress,
  type StoredExam,
} from "@/content/frenchCourse";
import { frenchStudyGoal, tefNclc7Scores } from "@/content/frenchStudy";
import { ieltsEnglishScores } from "@/content/ieltsEnglish";
import { frenchStudySeo } from "@/content/seo";
import { lessonTrackFor } from "@/content/frenchCourse/lessonCatalog";
import { nextDayIndex } from "@/lib/frenchDayNav";
import { examItemsForReviews, reviewDrillKey } from "@/lib/frenchReview";
import { frenchLessonPlayer, loadSavedLesson } from "@/lib/frenchLessonPlayer";

export default function FrenchStudy() {
  const unlocked = sessionStorage.getItem(ADMIN_STORAGE_KEY) === "1";
  const followRef = useRef(true);
  const [pinned, setPinned] = useState(false);
  const [playingDayId, setPlayingDayId] = useState("");
  const [playingWeek, setPlayingWeek] = useState(0);
  const [progress, setProgress] = useState<CourseProgress>(() => {
    const loaded = typeof window !== "undefined" ? loadCourseProgress() : { currentWeek: 1, weeks: {} };
    const saved = typeof window !== "undefined" ? loadSavedLesson() : null;
    if (saved && getWeek(saved.week)) return { ...loaded, currentWeek: saved.week };
    return loaded;
  });
  const [dayId, setDayId] = useState<string>(() => {
    if (typeof window === "undefined") return "mon";
    const saved = loadSavedLesson();
    const week = getWeek(saved?.week ?? 1);
    if (saved && week?.days.some((day) => day.id === saved.dayId)) return saved.dayId;
    return "mon";
  });
  const [showTargets, setShowTargets] = useState(false);

  const week = getWeek(progress.currentWeek) ?? getWeek(1)!;
  const weekProgress = progress.weeks[String(week.week)] ?? { days: {} };
  const activeDay = week.days.find((day) => day.id === dayId) ?? week.days[0];
  const percent = weekCompletionPercent(week, weekProgress);
  const dayProgress: DayProgress = weekProgress.days[activeDay.id] ?? {};

  const patchWeek = useCallback((weekNumber: number, recipe: (days: WeekDays, exam: StoredExam | undefined) => {
    days: WeekDays;
    exam?: StoredExam;
    examDraft?: Record<string, string>;
  }) => {
    setProgress((prev) => {
      const key = String(weekNumber);
      const prevWeek = prev.weeks[key] ?? { days: {} };
      const nextWeek = recipe(prevWeek.days, prevWeek.exam);
      const next: CourseProgress = {
        ...prev,
        weeks: {
          ...prev.weeks,
          [key]: {
            ...prevWeek,
            days: nextWeek.days,
            exam: nextWeek.exam,
            ...(nextWeek.examDraft !== undefined ? { examDraft: nextWeek.examDraft } : {}),
          },
        },
      };
      saveCourseProgress(next);
      return next;
    });
  }, []);

  const patchDay = useCallback(
    (patch: Partial<DayProgress>) => {
      patchWeek(week.week, (days, exam) => {
        const prevDay = days[activeDay.id] ?? {};
        return {
          exam,
          days: {
            ...days,
            [activeDay.id]: { ...prevDay, ...patch },
          },
        };
      });
    },
    [activeDay.id, patchWeek, week.week],
  );

  useEffect(() => {
    return frenchLessonPlayer.onTrackCompleted((track) => {
      patchWeek(track.week, (days, exam) => {
        const prevDay = days[track.dayId] ?? {};
        if (prevDay.audioDone) return { days, exam };
        return {
          exam,
          days: {
            ...days,
            [track.dayId]: { ...prevDay, audioDone: true },
          },
        };
      });
    });
  }, [patchWeek]);

  useEffect(() => {
    return frenchLessonPlayer.subscribeCue(() => {
      const cue = frenchLessonPlayer.getCueSnapshot();
      setPlayingDayId((current) => (current === cue.dayId ? current : cue.dayId));
      setPlayingWeek((current) => (current === cue.week ? current : cue.week));
      if (!followRef.current || !cue.dayId || cue.status === "idle") return;
      const tabs = document.getElementById("dias");
      if (tabs) {
        const rect = tabs.getBoundingClientRect();
        const near = rect.bottom > 0 && rect.top < window.innerHeight * 0.7;
        if (!near) return;
      }
      if (cue.week) {
        setProgress((prev) => {
          if (prev.currentWeek === cue.week) return prev;
          const next = { ...prev, currentWeek: cue.week };
          saveCourseProgress(next);
          return next;
        });
      }
      setDayId((current) => (current === cue.dayId ? current : cue.dayId));
    });
  }, []);

  const completedDays = useMemo(
    () => week.days.filter((day) => isDayComplete(weekProgress.days[day.id])).length,
    [week.days, weekProgress.days],
  );

  function followPlayback() {
    followRef.current = true;
    setPinned(false);
    const snap = frenchLessonPlayer.getSnapshot();
    if (snap.week) {
      setProgress((prev) => {
        if (prev.currentWeek === snap.week) return prev;
        const next = { ...prev, currentWeek: snap.week };
        saveCourseProgress(next);
        return next;
      });
    }
    if (snap.dayId) setDayId(snap.dayId);
  }

  function openWeek(weekNumber: number) {
    if (!getWeek(weekNumber) || weekNumber === week.week) return;
    followRef.current = false;
    setPinned(true);
    setDayId("mon");
    setProgress((prev) => {
      const next = { ...prev, currentWeek: weekNumber };
      saveCourseProgress(next);
      return next;
    });
  }

  const weekHasAudio = week.days.some((day) => lessonTrackFor(week.week, day.id));
  const nextPublished = frenchCourseRoadmap.find((item) => item.week > week.week && item.published);

  if (!unlocked) {
    return <Navigate to={ADMIN_PATH} replace />;
  }

  return (
    <article className="mx-auto max-w-3xl px-5 pt-16 pb-56 sm:px-8 sm:pt-24">
      <Seo page={frenchStudySeo} />
      <AdminBackLink to={ADMIN_PATH} label="Voltar ao admin" />
      <p className="text-sm font-medium uppercase tracking-[0.1em] text-accent-dark">
        Curso no site · {week.phase}
      </p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
        Francês · Semana {week.week}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
        {week.title}. {week.theme}.{" "}
        {weekHasAudio
          ? "Um play leva a semana inteira: francês, pausa para repetir, português. A tela pode apagar. No fim, a prova é escrita."
          : "O áudio desta semana ainda não está gravado. Dá para ler, escrever, fazer o quiz e a prova escrita."}
      </p>

      <div className="mt-8 rounded-2xl border border-border bg-accent-softer px-5 py-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              Semana {week.week} · {completedDays}/{week.days.length} dias ouvidos
            </p>
            <p className="mt-1 text-sm text-muted">
              Nível {week.level} · Meta: {frenchStudyGoal.target}
              {weekProgress.exam?.passed ? " · prova escrita: passou" : ""}
            </p>
          </div>
          <p className="text-2xl font-medium text-foreground">{percent}%</p>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-card"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={`Semana ${week.week}: ${completedDays} de ${week.days.length} dias ouvidos`}
        >
          <div className="h-full rounded-full bg-foreground transition-[width]" style={{ width: `${percent}%` }} />
        </div>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
          {week.goals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-foreground">
          <span className="font-medium">Checkpoint: </span>
          {week.checkpoint}
        </p>
        <a
          href="#prova"
          className="mt-3 inline-flex text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Ir para a prova escrita
        </a>
        {nextPublished ? (
          <button
            type="button"
            onClick={() => openWeek(nextPublished.week)}
            className="mt-3 block text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Abrir semana {nextPublished.week} · {nextPublished.title}
          </button>
        ) : null}
      </div>

      <div
        id="dias"
        role="group"
        aria-label="Dias da semana"
        className="mt-8 flex gap-2 overflow-x-auto pb-1"
        onKeyDown={(event) => {
          const index = week.days.findIndex((day) => day.id === activeDay.id);
          const nextIndex = nextDayIndex(week.days.length, index, event.key);
          if (nextIndex === null) return;
          event.preventDefault();
          const next = week.days[nextIndex];
          if (!next) return;
          if (next.id !== activeDay.id) {
            followRef.current = false;
            setPinned(true);
            setDayId(next.id);
          }
          requestAnimationFrame(() => {
            document.getElementById(`french-day-${next.id}`)?.focus();
          });
        }}
      >
        {week.days.map((day) => {
          const done = isDayComplete(weekProgress.days[day.id]);
          const active = day.id === activeDay.id;
          const playing = day.id === playingDayId && playingWeek === week.week;
          const status = [
            day.label,
            playing ? "tocando agora" : "",
            done ? "ouvido" : "ainda não ouvido",
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <button
              key={day.id}
              id={`french-day-${day.id}`}
              type="button"
              aria-pressed={active}
              aria-label={status}
              onClick={() => {
                followRef.current = false;
                setPinned(true);
                setDayId(day.id);
              }}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                active
                  ? "border-foreground bg-foreground text-background"
                  : done
                    ? "border-accent bg-accent-softer text-foreground"
                    : "border-border bg-card text-foreground"
              }`}
            >
              {day.label.slice(0, 3)}
              {playing ? " ●" : ""}
              {done ? " ✓" : ""}
            </button>
          );
        })}
      </div>

      {pinned ? (
        <button
          type="button"
          onClick={followPlayback}
          className="mt-3 text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Você está lendo outro dia. O áudio continua. Acompanhar o áudio
        </button>
      ) : null}

      <div className="mt-10">
        <FrenchDayLesson week={week.week} day={activeDay} progress={dayProgress} onPatch={patchDay} />
      </div>

      {week.exam && weekProgress.exam && weekProgress.exam.reviews.length > 0 ? (
        <ReviewDrill
          key={reviewDrillKey(week.week, weekProgress.exam.reviews)}
          items={examItemsForReviews(week.exam.items, weekProgress.exam.reviews)}
          reviews={weekProgress.exam.reviews}
          onOpenDay={(dayId) => {
            if (!week.days.some((day) => day.id === dayId)) return;
            followRef.current = false;
            setPinned(true);
            setDayId(dayId);
            const tabs = document.getElementById("dias");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            tabs?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
          }}
        />
      ) : null}

      {week.exam ? (
        <WeekExam
          key={week.week}
          exam={week.exam}
          saved={weekProgress.exam}
          draft={weekProgress.examDraft}
          nextWeek={nextPublished ? { week: nextPublished.week, title: nextPublished.title } : null}
          onDraft={(examDraft) => patchWeek(week.week, (days, exam) => ({ days, exam, examDraft }))}
          onSave={(result) => patchWeek(week.week, (days) => ({ days, exam: result }))}
        />
      ) : null}

      <section className="mt-16">
        <h2 className="text-lg font-medium text-foreground">Roadmap do curso</h2>
        <p className="mt-2 text-sm text-muted">
          Toque uma semana publicada para abrir. O áudio, quando existe, segue de um dia para o outro.
          Agora: Semana {week.week}.
        </p>
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {frenchCourseRoadmap.map((item) => {
            const isCurrent = item.week === week.week;
            const body = (
              <>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Semana {item.week} · {item.title}
                    {isCurrent ? " · agora" : ""}
                  </p>
                  <p className="text-sm text-muted">{item.theme}</p>
                </div>
                <span className="text-xs uppercase tracking-[0.08em] text-muted">
                  {item.published ? item.level : "Em breve"}
                </span>
              </>
            );
            return (
              <li key={item.week} className={isCurrent ? "bg-accent-softer" : undefined}>
                {item.published ? (
                  <button
                    type="button"
                    onClick={() => openWeek(item.week)}
                    aria-current={isCurrent ? "true" : undefined}
                    className="flex w-full flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12">
        <button
          type="button"
          aria-expanded={showTargets}
          aria-controls="tef-metas"
          onClick={() => setShowTargets((value) => !value)}
          className="text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {showTargets ? "Ocultar" : "Mostrar"} metas TEF NCLC 7 e nota CRS
        </button>
        {showTargets ? (
          <div id="tef-metas" className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              {frenchStudyGoal.whyNotIelts} {frenchStudyGoal.crsBonus} Seu inglês (IELTS GT): L
              {ieltsEnglishScores.listening}/R{ieltsEnglishScores.reading}/W
              {ieltsEnglishScores.writing}/S{ieltsEnglishScores.speaking}.
            </p>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[24rem] text-left text-sm">
                <caption className="sr-only">Pontuação mínima do TEF Canada para NCLC 7</caption>
                <thead>
                  <tr className="border-b border-border bg-card">
                    <th scope="col" className="px-4 py-3 font-medium">Skill</th>
                    <th scope="col" className="px-4 py-3 font-medium">Mín. NCLC 7</th>
                    <th scope="col" className="px-4 py-3 font-medium">/ máx</th>
                  </tr>
                </thead>
                <tbody>
                  {tefNclc7Scores.map((row) => (
                    <tr key={row.skill} className="border-b border-border last:border-b-0">
                      <th scope="row" className="px-4 py-3 text-left font-medium">{row.skill}</th>
                      <td className="px-4 py-3 font-medium">{row.min}</td>
                      <td className="px-4 py-3 text-muted">{row.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      <Link
        to={ADMIN_PATH}
        className="mt-12 inline-flex rounded-full border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        Voltar ao admin
      </Link>

      <LessonPlayer
        week={week.week}
        dayId={activeDay.id}
        dayLabel={activeDay.label}
        onFollow={followPlayback}
      />
    </article>
  );
}

type WeekDays = CourseProgress["weeks"][string]["days"];
