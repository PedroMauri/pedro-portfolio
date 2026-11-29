import { lessonAudioUrl } from "@/content/frenchCourse/lessonAudio";
import { chapterIndexAt, cueIndexAt, daysCrossed } from "@/content/frenchCourse/lessonClock";
import { getLessonWeek, lessonWeeks, type LessonChapter, type WeekLesson } from "@/content/frenchCourse/lessonTimeline";

/**
 * Continuous lesson player.
 *
 * Root cause of “audio stops when the phone locks”:
 * the old player decoded short MP3s into AudioBuffers and started the next
 * one from a JavaScript promise. iOS Safari and Android Chrome suspend
 * AudioContext and page timers when the screen locks, so the current buffer
 * stops and the next clip never starts. Swapping <audio>.src between those
 * short clips has the same hole: the next play() needs JavaScript.
 *
 * This player uses one <audio> element and one file per week. The phone’s
 * media session keeps that stream going with the screen off. Next lesson is
 * a later timestamp in the same file, so it does not depend on a timer.
 * The next week, when one exists, starts from the ended event.
 */

const STORAGE_KEY = "french-lesson-playback-v1";
export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const;

export type LessonPlayerStatus = "idle" | "playing" | "paused" | "ended";

export type LessonResume = {
  week: number;
  time: number;
  dayLabel: string;
  ended: boolean;
};

export type LessonPlayerSnapshot = {
  status: LessonPlayerStatus;
  week: number;
  dayId: string | null;
  dayLabel: string | null;
  dayTitle: string | null;
  scriptIndex: number | null;
  lineText: string | null;
  lineLang: "pt" | "fr" | null;
  reviewing: boolean;
  repeating: boolean;
  currentTime: number;
  duration: number;
  rate: number;
  error: string | null;
  resume: LessonResume | null;
  heardDayIds: string[];
  heardKey: string;
  canPrev: boolean;
  canNext: boolean;
};

type PlaybackSave = {
  week: number;
  time: number;
  rate: number;
  ended?: boolean;
  heardDayIds: string[];
  updatedAt: number;
};

type Listener = () => void;

const listeners = new Set<Listener>();
let audio: HTMLAudioElement | null = null;
let wired = false;
let prepared = false;
let mediaSessionReady = false;
let status: LessonPlayerStatus = "idle";
let currentWeek = 1;
let rate: number = 1;
let error: string | null = null;
let heard = new Set<string>();
let cachedSave: PlaybackSave | null = null;
let lastCredited = 0;
let seekToken = 0;
let isSeeking = false;
let userPaused = false;
let shouldHoldOpen = false;
let resumeAttempts = 0;
let lastSaveAt = 0;
let publishedKey = "";

const idleSnapshot: LessonPlayerSnapshot = {
  status: "idle",
  week: 1,
  dayId: null,
  dayLabel: null,
  dayTitle: null,
  scriptIndex: null,
  lineText: null,
  lineLang: null,
  reviewing: false,
  repeating: false,
  currentTime: 0,
  duration: 0,
  rate: 1,
  error: null,
  resume: null,
  heardDayIds: [],
  heardKey: "",
  canPrev: false,
  canNext: false,
};

let cachedSnapshot: LessonPlayerSnapshot = idleSnapshot;

function emit() {
  cachedSnapshot = buildSnapshot();
  listeners.forEach((listener) => listener());
}

function loadSave(): PlaybackSave | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlaybackSave;
    if (!parsed || typeof parsed.time !== "number") return null;
    return {
      week: parsed.week || 1,
      time: parsed.time,
      rate: PLAYBACK_RATES.includes(parsed.rate as (typeof PLAYBACK_RATES)[number]) ? parsed.rate : 1,
      ended: Boolean(parsed.ended),
      heardDayIds: Array.isArray(parsed.heardDayIds) ? parsed.heardDayIds : [],
      updatedAt: parsed.updatedAt || 0,
    };
  } catch {
    return null;
  }
}

function save() {
  if (typeof localStorage === "undefined") return;
  const time = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : (cachedSave?.time ?? 0);
  const next: PlaybackSave = {
    week: currentWeek,
    time,
    rate,
    ended: status === "ended" || Boolean(audio?.ended),
    heardDayIds: [...heard],
    updatedAt: Date.now(),
  };
  cachedSave = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* private mode or full storage */
  }
}

function currentLesson(): WeekLesson | null {
  return getLessonWeek(currentWeek) ?? null;
}

function trackFor(weekNumber: number): { lesson: WeekLesson; url: string } | null {
  const lesson = getLessonWeek(weekNumber);
  if (!lesson) return null;
  const url = lessonAudioUrl(lesson.file);
  if (!url) return null;
  return { lesson, url };
}

function absoluteUrl(url: string) {
  return new URL(url, window.location.href).href;
}

function srcMatches(element: HTMLAudioElement, url: string) {
  return Boolean(element.getAttribute("src")) && element.src === absoluteUrl(url);
}

function clampTime(time: number, duration: number) {
  const safe = Number.isFinite(time) ? Math.max(0, time) : 0;
  if (!Number.isFinite(duration) || duration <= 0 || safe <= 0) return safe;
  return Math.min(safe, Math.max(0, duration - 0.05));
}

function applyRate(element: HTMLAudioElement) {
  element.playbackRate = rate;
  element.preservesPitch = true;
  (element as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
}

function chapterAt(time: number): LessonChapter | null {
  const lesson = currentLesson();
  if (!lesson?.chapters.length) return null;
  const index = chapterIndexAt(lesson.chapters, time);
  return index >= 0 ? lesson.chapters[index] : null;
}

function creditSpan(from: number, to: number) {
  const lesson = currentLesson();
  if (!lesson) return;
  const newly = daysCrossed(lesson.chapters, from, to, heard);
  if (!newly.length) return;
  for (const dayId of newly) heard.add(dayId);
  save();
}

function rememberPosition(time: number) {
  lastCredited = time;
}

function applySeek(element: HTMLAudioElement, time: number) {
  const token = ++seekToken;
  const apply = () => {
    if (token !== seekToken) return;
    const next = clampTime(time, element.duration);
    if (Math.abs(element.currentTime - next) > 0.05) {
      element.currentTime = next;
    }
    rememberPosition(element.currentTime);
  };
  if (element.readyState >= 1) apply();
  else element.addEventListener("loadedmetadata", apply, { once: true });
}

function publishMediaSession(force: boolean) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !audio) return;
  const lesson = currentLesson();
  const time = audio.currentTime || 0;
  const chapter = chapterAt(time);
  const key = `${currentWeek}:${chapter?.dayId ?? ""}:${status}`;
  if (force || key !== publishedKey) {
    publishedKey = key;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: chapter ? `${chapter.label} · ${chapter.title}` : "Francês",
        artist: "Aulas de francês",
        album: lesson ? `Semana ${lesson.week}` : "Francês",
        artwork: [
          {
            src: new URL("/favicon.png", window.location.origin).href,
            sizes: "192x192",
            type: "image/png",
          },
        ],
      });
      navigator.mediaSession.playbackState = status === "playing" ? "playing" : "paused";
    } catch {
      /* some browsers reject artwork or metadata while hidden */
    }
  }
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    const position = Math.min(Math.max(0, audio.currentTime || 0), audio.duration);
    try {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position,
      });
    } catch {
      /* position can throw if the element is not ready */
    }
  }
}

function registerMediaSession() {
  if (mediaSessionReady || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  mediaSessionReady = true;
  const pairs: [MediaSessionAction, MediaSessionActionHandler][] = [
    [
      "play",
      () => {
        const element = ensureAudio();
        if (element.ended || status === "ended") playAt(currentWeek, 0);
        else playAt(currentWeek, element.currentTime || 0);
      },
    ],
    ["pause", () => pause()],
    ["nexttrack", () => nextChapter()],
    ["previoustrack", () => prevChapter()],
    ["seekbackward", () => skip(-10)],
    ["seekforward", () => skip(15)],
    [
      "seekto",
      (details) => {
        if (details.seekTime == null) return;
        seek(details.seekTime);
      },
    ],
  ];
  for (const [action, handler] of pairs) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      /* action not supported */
    }
  }
}

function onPlaying() {
  resumeAttempts = 0;
  status = "playing";
  error = null;
  publishMediaSession(true);
  emit();
}

function onPause() {
  const element = audio;
  if (!element) return;
  if (element.ended) return;
  if (shouldHoldOpen && !userPaused && document.hidden && resumeAttempts < 2) {
    resumeAttempts += 1;
    void element.play().catch(() => {
      status = "paused";
      save();
      emit();
    });
    return;
  }
  status = "paused";
  save();
  publishMediaSession(true);
  emit();
}

function onEnded() {
  const element = audio;
  if (!element) return;
  creditSpan(lastCredited, element.duration || lastCredited);
  const next = lessonWeeks.find((lesson) => lesson.week > currentWeek);
  const nextTrack = next ? trackFor(next.week) : null;
  if (nextTrack && shouldHoldOpen && !userPaused) {
    currentWeek = nextTrack.lesson.week;
    element.src = nextTrack.url;
    applyRate(element);
    rememberPosition(0);
    status = "playing";
    void element.play().catch((err: unknown) => {
      status = "paused";
      error = messageFrom(err);
      emit();
    });
    publishMediaSession(true);
    emit();
    return;
  }
  shouldHoldOpen = false;
  status = "ended";
  save();
  publishMediaSession(true);
  emit();
}

function onTimeUpdate() {
  const element = audio;
  if (!element || isSeeking) return;
  const now = element.currentTime || 0;
  if (!element.paused && now >= lastCredited) {
    creditSpan(lastCredited, now);
    lastCredited = now;
  }
  const stamp = Date.now();
  if (stamp - lastSaveAt > 5000) {
    lastSaveAt = stamp;
    save();
  }
  publishMediaSession(false);
  emit();
}

function wire(element: HTMLAudioElement) {
  if (wired) return;
  wired = true;
  element.addEventListener("playing", onPlaying);
  element.addEventListener("pause", onPause);
  element.addEventListener("ended", onEnded);
  element.addEventListener("timeupdate", onTimeUpdate);
  element.addEventListener("seeking", () => {
    isSeeking = true;
  });
  element.addEventListener("seeked", () => {
    isSeeking = false;
    if (audio) rememberPosition(audio.currentTime || 0);
    emit();
  });
  element.addEventListener("error", () => {
    error = "Não consegui carregar o áudio. Recarregue a página e toque em Play de novo.";
    status = "paused";
    shouldHoldOpen = false;
    emit();
  });
  window.addEventListener("pagehide", () => save());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) save();
  });
}

function ensureAudio(): HTMLAudioElement {
  if (audio) return audio;
  const element = document.createElement("audio");
  element.preload = "auto";
  element.setAttribute("data-french-lesson", "week");
  document.body.appendChild(element);
  audio = element;
  wire(element);
  registerMediaSession();
  return element;
}

function prepare() {
  if (typeof window === "undefined") return;
  if (!prepared) {
    prepared = true;
    cachedSave = loadSave();
    if (cachedSave) {
      rate = cachedSave.rate || 1;
      currentWeek = cachedSave.week || 1;
      heard = new Set(cachedSave.heardDayIds);
    }
  }
  const track = trackFor(currentWeek);
  if (!track) {
    emit();
    return;
  }
  const element = ensureAudio();
  if (!srcMatches(element, track.url)) {
    element.preload = "auto";
    element.src = track.url;
    element.load();
  }
  applyRate(element);
  emit();
}

function messageFrom(err: unknown) {
  if (err instanceof DOMException && err.name === "NotAllowedError") {
    return "Toque em Play para o celular liberar o áudio.";
  }
  if (err instanceof Error && err.message) return err.message;
  return "Não foi possível tocar.";
}

function playAt(weekNumber: number, time: number) {
  prepare();
  const track = trackFor(weekNumber);
  const element = ensureAudio();
  if (!track) {
    error = "Áudio desta semana não está no site.";
    status = "paused";
    emit();
    return;
  }
  userPaused = false;
  shouldHoldOpen = true;
  resumeAttempts = 0;
  error = null;
  currentWeek = weekNumber;
  if (!srcMatches(element, track.url)) {
    element.src = track.url;
  }
  applyRate(element);
  applySeek(element, time);
  status = "playing";
  const pending = element.play();
  publishMediaSession(true);
  emit();
  pending?.catch((err: unknown) => {
    if (userPaused) return;
    if (err instanceof DOMException && err.name === "AbortError") return;
    status = "paused";
    shouldHoldOpen = false;
    error = messageFrom(err);
    emit();
  });
}

function pause() {
  userPaused = true;
  shouldHoldOpen = false;
  audio?.pause();
  status = "paused";
  save();
  publishMediaSession(true);
  emit();
}

function seek(time: number) {
  const element = ensureAudio();
  applySeek(element, time);
  emit();
}

function skip(delta: number) {
  const element = ensureAudio();
  seek((element.currentTime || 0) + delta);
}

function nextChapter() {
  const element = audio ?? ensureAudio();
  const lesson = currentLesson();
  if (!lesson) return;
  const index = chapterIndexAt(lesson.chapters, element.currentTime || 0);
  const next = lesson.chapters[index + 1];
  if (!next) return;
  seek(next.start);
}

function prevChapter() {
  const element = audio ?? ensureAudio();
  const lesson = currentLesson();
  if (!lesson) return;
  const index = Math.max(0, chapterIndexAt(lesson.chapters, element.currentTime || 0));
  const chapter = lesson.chapters[index];
  if (!chapter) return;
  if ((element.currentTime || 0) - chapter.start > 3) {
    seek(chapter.start);
    return;
  }
  const previous = lesson.chapters[index - 1];
  seek(previous ? previous.start : 0);
}

function heardInOrder(lesson: WeekLesson | null): string[] {
  if (!lesson) return [...heard];
  return lesson.chapters.map((chapter) => chapter.dayId).filter((dayId) => heard.has(dayId));
}

function resumeFrom(saved: PlaybackSave | null): LessonResume | null {
  if (!saved || saved.time < 1) return null;
  const lesson = getLessonWeek(saved.week);
  const chapter =
    lesson?.chapters.find((item) => saved.time >= item.start && saved.time < item.end) ??
    lesson?.chapters.at(-1);
  return {
    week: saved.week,
    time: saved.time,
    dayLabel: chapter?.label ?? "",
    ended: Boolean(saved.ended),
  };
}

function buildSnapshot(): LessonPlayerSnapshot {
  const lesson = currentLesson();
  const time = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  const duration = audio && Number.isFinite(audio.duration) ? audio.duration : (lesson?.duration ?? 0);
  const chapter = chapterAt(time);
  const cueIndex = lesson ? cueIndexAt(lesson.cues, time) : -1;
  const cue = cueIndex >= 0 ? lesson?.cues[cueIndex] : undefined;
  const repeating = Boolean(
    cue && cue.lang === "fr" && time >= cue.t + cue.clipSec - 0.05,
  );
  const index = lesson ? chapterIndexAt(lesson.chapters, time) : -1;
  const heardDayIds = heardInOrder(lesson);
  return {
    status,
    week: currentWeek,
    dayId: chapter?.dayId ?? null,
    dayLabel: chapter?.label ?? null,
    dayTitle: chapter?.title ?? null,
    scriptIndex: cue && typeof cue.scriptIndex === "number" ? cue.scriptIndex : null,
    lineText: cue?.text ?? null,
    lineLang: cue?.lang ?? null,
    reviewing: Boolean(cue?.review),
    repeating,
    currentTime: time,
    duration,
    rate,
    error,
    resume: resumeFrom(cachedSave),
    heardDayIds,
    heardKey: heardDayIds.join(","),
    canPrev: index > 0 || time > 3,
    canNext: index >= 0 && index < (lesson?.chapters.length ?? 0) - 1,
  };
}

export const frenchLessonPlayer = {
  getState() {
    return cachedSnapshot;
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  prepare,
  playFromStart() {
    playAt(currentWeek || 1, 0);
  },
  playFromResume() {
    const saved = cachedSave ?? loadSave();
    if (saved && !saved.ended && saved.time > 1) playAt(saved.week, saved.time);
    else playAt(saved?.week || currentWeek || 1, 0);
  },
  playFromDay(weekNumber: number, dayId: string) {
    const lesson = getLessonWeek(weekNumber);
    const chapter = lesson?.chapters.find((item) => item.dayId === dayId);
    if (!chapter) return;
    playAt(weekNumber, chapter.start);
  },
  toggle() {
    const element = audio;
    if (element && !element.paused && !element.ended && status === "playing") {
      pause();
      return;
    }
    if (element?.ended || status === "ended") {
      playAt(currentWeek, 0);
      return;
    }
    if (element && element.currentTime > 0.4) {
      playAt(currentWeek, element.currentTime);
      return;
    }
    frenchLessonPlayer.playFromResume();
  },
  pause,
  seek,
  skip,
  nextChapter,
  prevChapter,
  setRate(next: number) {
    if (!PLAYBACK_RATES.includes(next as (typeof PLAYBACK_RATES)[number])) return;
    rate = next;
    if (audio) applyRate(audio);
    save();
    publishMediaSession(false);
    emit();
  },
};
