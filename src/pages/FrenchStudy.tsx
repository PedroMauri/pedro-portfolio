import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AdminBackLink } from "@/components/AdminBackLink";
import { FrenchDayLesson } from "@/components/french/FrenchDayLesson";
import { LessonPlayerBar } from "@/components/french/LessonPlayerBar";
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
  type ExamProgress,
} from "@/content/frenchCourse";
import { frenchStudyGoal, tefNclc7Scores } from "@/content/frenchStudy";
import { ieltsEnglishScores } from "@/content/ieltsEnglish";
import { frenchStudySeo } from "@/content/seo";
import { useFrenchLessonPlayer } from "@/hooks/useFrenchLessonPlayer";
import { frenchLessonPlayer } from "@/lib/frenchLessonPlayer";

const EMPTY_WEEK = { days: {} };

export default function FrenchStudy() {
  const unlocked = sessionStorage.getItem(ADMIN_STORAGE_KEY) === "1";
  const player = useFrenchLessonPlayer();
  const [progress, setProgress] = useState<CourseProgress>(() =>
    typeof window !== "undefined" ? loadCourseProgress() : { currentWeek: 1, weeks: {} },
  );
  const [dayId, setDayId] = useState<string>("mon");
  const [showTargets, setShowTargets] = useState(false);

  const week = getWeek(progress.currentWeek) ?? getWeek(1)!;
  const weekProgress = progress.weeks[String(week.week)] ?? EMPTY_WEEK;
  const activeDay = week.days.find((day) => day.id === dayId) ?? week.days[0];
  const percent = weekCompletionPercent(week, weekProgress);
  const dayProgress: DayProgress = weekProgress.days[activeDay.id] ?? {};

  useEffect(() => {
    frenchLessonPlayer.prepare();
  }, []);

  const persist = useCallback((next: CourseProgress) => {
    setProgress(next);
    saveCourseProgress(next);
  }, []);

  useEffect(() => {
    if (!player.heardKey) return;
    const key = String(week.week);
    const prevWeek = progress.weeks[key] ?? EMPTY_WEEK;
    let changed = false;
    const days = { ...prevWeek.days };
    for (const id of player.heardKey.split(",")) {
      if (!days[id]?.audioDone) {
        days[id] = { ...days[id], audioDone: true };
        changed = true;
      }
    }
    if (!changed) return;
    persist({
      ...progress,
      weeks: {
        ...progress.weeks,
        [key]: { ...prevWeek, days },
      },
    });
  }, [persist, player.heardKey, progress, week.week]);

  const patchDay = useCallback(
    (patch: Partial<DayProgress>) => {
      const key = String(week.week);
      const prevWeek = progress.weeks[key] ?? { days: {} };
      const prevDay = prevWeek.days[activeDay.id] ?? {};
      const next: CourseProgress = {
        ...progress,
        weeks: {
          ...progress.weeks,
          [key]: {
            ...prevWeek,
            days: {
              ...prevWeek.days,
              [activeDay.id]: { ...prevDay, ...patch },
            },
          },
        },
      };
      persist(next);
    },
    [activeDay.id, persist, progress, week.week],
  );

  const saveExam = useCallback(
    (exam: ExamProgress) => {
      const key = String(week.week);
      const prevWeek = progress.weeks[key] ?? { days: {} };
      persist({
        ...progress,
        weeks: {
          ...progress.weeks,
          [key]: {
            ...prevWeek,
            exam,
            weekComplete: exam.passed,
          },
        },
      });
    },
    [persist, progress, week.week],
  );

  const completedDays = useMemo(
    () => week.days.filter((day) => isDayComplete(day.id, weekProgress)).length,
    [week.days, weekProgress],
  );

  const lessonsHeard = week.days.filter((day) => day.id !== "sun" && weekProgress.days[day.id]?.audioDone).length;
  const lessonCount = week.days.filter((day) => day.id !== "sun").length;

  function openExam() {
    setDayId("sun");
    window.setTimeout(() => {
      document.getElementById("prova")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  if (!unlocked) {
    return <Navigate to={ADMIN_PATH} replace />;
  }

  return (
    <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
      <Seo page={frenchStudySeo} />
      <AdminBackLink to={ADMIN_PATH} label="Voltar ao admin" />
      <p className="text-sm font-medium uppercase tracking-[0.1em] text-accent-dark">
        Curso no site · {week.phase}
      </p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
        Francês · Semana {week.week}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
        {week.title}. {week.theme}. Um play leva a semana inteira: francês, pausa para repetir, e o
        sentido em português. A prova de domingo é escrita.
      </p>

      <LessonPlayerBar />

      <div className="mt-8 rounded-2xl border border-border bg-accent-softer px-5 py-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              Semana {week.week} · {completedDays}/{week.days.length} fechados
            </p>
            <p className="mt-1 text-sm text-muted">
              Áudio {lessonsHeard}/{lessonCount} · Nível {week.level}
            </p>
          </div>
          <p className="text-2xl font-medium text-foreground">{percent}%</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-card">
          <div
            className="h-full rounded-full bg-foreground transition-[width]"
            style={{ width: `${percent}%` }}
          />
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
        <p className="mt-2 text-sm text-muted">
          Segunda a sábado fecham quando o áudio da lição termina. Domingo fecha quando a prova escrita passa.
        </p>
        <button
          type="button"
          onClick={openExam}
          className="mt-3 text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          {weekProgress.exam?.passed ? "Prova da semana · passou" : "Abrir a prova escrita"}
        </button>
      </div>

      <div className="mt-8 flex gap-2 overflow-x-auto pb-1">
        {week.days.map((day) => {
          const done = isDayComplete(day.id, weekProgress);
          const heard = Boolean(weekProgress.days[day.id]?.audioDone);
          const active = day.id === activeDay.id;
          const live = player.dayId === day.id && player.status === "playing";
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setDayId(day.id)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                active
                  ? "border-foreground bg-foreground text-background"
                  : done
                    ? "border-accent bg-accent-softer text-foreground"
                    : "border-border bg-card text-foreground"
              }`}
            >
              {day.label.slice(0, 3)}
              {live ? " ♪" : done ? " ✓" : heard ? " ·" : ""}
            </button>
          );
        })}
      </div>

      <div className="mt-10">
        <FrenchDayLesson
          weekNumber={week.week}
          day={activeDay}
          progress={dayProgress}
          exam={weekProgress.exam}
          onPatch={patchDay}
          onExam={saveExam}
        />
      </div>

      <section className="mt-16">
        <h2 className="text-lg font-medium text-foreground">Roadmap do curso</h2>
        <p className="mt-2 text-sm text-muted">
          Quando a semana 2 entrar, o play continua nela sozinho depois do domingo.
        </p>
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {frenchCourseRoadmap.map((item) => {
            const isCurrent = item.week === week.week;
            return (
              <li
                key={item.week}
                className={`flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 ${
                  isCurrent ? "bg-accent-softer" : ""
                }`}
              >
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
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12">
        <button
          type="button"
          onClick={() => setShowTargets((value) => !value)}
          className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          {showTargets ? "Ocultar" : "Mostrar"} metas TEF NCLC 7 e nota CRS
        </button>
        {showTargets ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              {frenchStudyGoal.whyNotIelts} {frenchStudyGoal.crsBonus} Seu inglês (IELTS GT): L
              {ieltsEnglishScores.listening}/R{ieltsEnglishScores.reading}/W
              {ieltsEnglishScores.writing}/S{ieltsEnglishScores.speaking}. Meta: {frenchStudyGoal.target}.
            </p>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[24rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-card">
                    <th className="px-4 py-3 font-medium">Skill</th>
                    <th className="px-4 py-3 font-medium">Mín. NCLC 7</th>
                    <th className="px-4 py-3 font-medium">/ máx</th>
                  </tr>
                </thead>
                <tbody>
                  {tefNclc7Scores.map((row) => (
                    <tr key={row.skill} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3">{row.skill}</td>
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
    </article>
  );
}
