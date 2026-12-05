import { lessonTracks, meaningAfter, type LessonTrack } from "@/content/frenchCourse/lessonCatalog";
import { playbackResume } from "@/lib/frenchResume";
import { cuePlayPlan } from "@/lib/lessonPlayAction";

/**
 * Continuous lesson player.
 *
 * Lock screen: one audio element playing a real MP3 for the whole lesson.
 * Phrase-by-phrase playback dies when the phone sleeps, because the next
 * phrase only starts from JavaScript. A media element is what iOS and Android
 * keep playing, and what the lock screen can control.
 *
 * Do not pause on visibilitychange. Saving the position is the only reaction
 * to the page being hidden.
 */

export type PlayerStatus = "idle" | "playing" | "paused" | "ended";

export type PlayerSnapshot = {
  status: PlayerStatus;
  week: number;
  dayId: string;
  label: string;
  title: string;
  phase: string;
  trackIndex: number;
  currentTime: number;
  duration: number;
  rate: number;
  cueIndex: number;
  cueText: string;
  cueLang: "pt" | "fr" | "";
  meaning: string;
  error: string | null;
  resumeLabel: string;
  resumeTime: number;
  hasResume: boolean;
};

export type CueSnapshot = {
  status: PlayerStatus;
  week: number;
  dayId: string;
  cueIndex: number;
  error: string | null;
};

type SavedLesson = {
  week: number;
  dayId: string;
  time: number;
  rate: number;
  finished: boolean;
};

const STORAGE_KEY = "french-lesson-player-v1";
const RATES = [0.85, 1, 1.15, 1.3];

const tracks = lessonTracks;
const emptyCue: CueSnapshot = {
  status: "idle",
  week: 0,
  dayId: "",
  cueIndex: -1,
  error: null,
};

let audio: HTMLAudioElement | null = null;
let token = 0;
let status: PlayerStatus = "idle";
let trackIndex = -1;
let rate = 1;
let cueIndex = -1;
let error: string | null = null;
let saved: SavedLesson | null = null;
let lastSaveAt = 0;
let suppressPause = false;
const completed = new Set<string>();
const listeners = new Set<() => void>();
const cueListeners = new Set<() => void>();
const completionListeners = new Set<(track: LessonTrack) => void>();
let snapshot: PlayerSnapshot = blankSnapshot();
let cueSnapshot: CueSnapshot = emptyCue;

function blankSnapshot(): PlayerSnapshot {
  return {
    status: "idle",
    week: 0,
    dayId: "",
    label: "",
    title: "",
    phase: "",
    trackIndex: -1,
    currentTime: 0,
    duration: 0,
    rate: 1,
    cueIndex: -1,
    cueText: "",
    cueLang: "",
    meaning: "",
    error: null,
    resumeLabel: "",
    resumeTime: 0,
    hasResume: false,
  };
}

function readSaved(): SavedLesson | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedLesson;
    if (!parsed || typeof parsed.week !== "number" || typeof parsed.dayId !== "string") return null;
    return {
      week: parsed.week,
      dayId: parsed.dayId,
      time: Number(parsed.time) || 0,
      rate: RATES.includes(parsed.rate) ? parsed.rate : 1,
      finished: Boolean(parsed.finished),
    };
  } catch {
    return null;
  }
}

saved = readSaved();
if (saved) rate = saved.rate;

function trackAt(index: number) {
  return tracks[index] ?? null;
}

function indexOf(week: number, dayId: string) {
  return tracks.findIndex((track) => track.week === week && track.dayId === dayId);
}

function cueIndexAt(track: LessonTrack | null, time: number) {
  if (!track || track.cues.length === 0) return -1;
  let low = 0;
  let high = track.cues.length - 1;
  let found = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (track.cues[mid].t <= time + 0.05) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

function savedPlayback() {
  if (!saved) return null;
  const index = indexOf(saved.week, saved.dayId);
  if (index < 0) return null;
  return { index, time: saved.time, finished: saved.finished };
}

function resumeDescription() {
  const point = playbackResume(
    tracks.map((track) => track.duration),
    savedPlayback(),
  );
  if (!point) return { label: "", time: 0, hasResume: false };
  const track = tracks[point.index];
  if (!track) return { label: "", time: 0, hasResume: false };
  return {
    label: `${track.label} · ${track.title}`,
    time: point.time,
    hasResume: point.time > 1 || point.index > 0,
  };
}

function buildSnapshot(): PlayerSnapshot {
  const track = trackAt(trackIndex);
  const resume = resumeDescription();
  const cue = track && cueIndex >= 0 ? track.cues[cueIndex] : undefined;
  const elementTime = audio && track ? audio.currentTime : 0;
  return {
    status,
    week: track?.week ?? 0,
    dayId: track?.dayId ?? "",
    label: track?.label ?? "",
    title: track?.title ?? "",
    phase: track?.phase ?? "",
    trackIndex,
    currentTime: Number.isFinite(elementTime) ? elementTime : 0,
    duration: audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (track?.duration ?? 0),
    rate,
    cueIndex,
    cueText: cue?.text ?? "",
    cueLang: cue?.lang ?? "",
    meaning: track && cueIndex >= 0 ? (meaningAfter(track.cues, cueIndex) ?? "") : "",
    error,
    resumeLabel: resume.label,
    resumeTime: resume.time,
    hasResume: resume.hasResume,
  };
}

function publish(forceCue = false) {
  const track = trackAt(trackIndex);
  const time = audio && track ? audio.currentTime : 0;
  const nextCue = cueIndexAt(track, Number.isFinite(time) ? time : 0);
  const cueChanged =
    forceCue ||
    nextCue !== cueIndex ||
    cueSnapshot.status !== status ||
    cueSnapshot.week !== (track?.week ?? 0) ||
    cueSnapshot.dayId !== (track?.dayId ?? "") ||
    cueSnapshot.error !== error;
  cueIndex = nextCue;
  snapshot = buildSnapshot();
  if (cueChanged) {
    cueSnapshot = {
      status,
      week: track?.week ?? 0,
      dayId: track?.dayId ?? "",
      cueIndex,
      error,
    };
    cueListeners.forEach((listener) => listener());
  }
  listeners.forEach((listener) => listener());
  if (cueChanged) updateMetadata();
  updatePosition();
}

function persist(finished: boolean) {
  const track = trackAt(trackIndex);
  if (!track || !audio) return;
  const time = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  saved = { week: track.week, dayId: track.dayId, time, rate, finished };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* private mode */
  }
}

function maybeComplete(force: boolean) {
  const track = trackAt(trackIndex);
  if (!track || !audio) return;
  const key = `${track.week}:${track.dayId}`;
  if (completed.has(key)) return;
  const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : track.duration;
  if (!duration) return;
  const heard = force || audio.currentTime / duration >= 0.9;
  if (!heard) return;
  completed.add(key);
  completionListeners.forEach((listener) => listener(track));
}

function updateMetadata() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const track = trackAt(trackIndex);
  if (!track) return;
  const cue = cueIndex >= 0 ? track.cues[cueIndex] : undefined;
  const title = cue?.lang === "fr" ? cue.text : `${track.label} — ${track.title}`;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: "Francês · Pedro",
      album: `Semana ${track.week} · ${track.phase}`,
      artwork: [{ src: "/favicon.png", sizes: "any", type: "image/png" }],
    });
    navigator.mediaSession.playbackState = status === "playing" ? "playing" : "paused";
  } catch {
    /* metadata is optional */
  }
}

function updatePosition() {
  if (!audio || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
  if (duration <= 0) return;
  const position = Math.min(Math.max(audio.currentTime, 0), duration);
  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: audio.playbackRate || 1,
      position,
    });
  } catch {
    /* ignore */
  }
}

function prefetch(url: string) {
  void fetch(url, { credentials: "same-origin", cache: "force-cache" }).catch(() => undefined);
}

function playErrorMessage(err: unknown) {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError") {
    return "O navegador pediu outro toque para seguir. Toque Play.";
  }
  return "Não foi possível tocar. Toque Play de novo.";
}

function loadTrack(index: number, time: number, autoplay: boolean) {
  const track = trackAt(index);
  const element = ensureAudio();
  if (!track || !element) {
    error = "Áudio da lição não encontrado.";
    status = "idle";
    publish(true);
    return;
  }

  token += 1;
  const myToken = token;
  trackIndex = index;
  error = null;
  status = autoplay ? "playing" : "paused";
  element.playbackRate = rate;
  element.src = track.src;

  if (time > 0.3) {
    const seek = () => {
      if (myToken !== token) return;
      const duration = Number.isFinite(element.duration) ? element.duration : track.duration;
      element.currentTime = Math.min(time, Math.max(0, duration - 0.3));
    };
    if (element.readyState >= 1) seek();
    else element.addEventListener("loadedmetadata", seek, { once: true });
  }

  publish(true);
  const next = trackAt(index + 1);
  if (next) prefetch(next.src);

  if (!autoplay) return;

  // play() stays in this turn so iOS treats the next lesson as the same session.
  suppressPause = true;
  const pending = element.play();
  void Promise.resolve(pending).then(
    () => {
      if (myToken !== token) return;
      suppressPause = false;
      status = "playing";
      error = null;
      publish(true);
    },
    (err) => {
      if (myToken !== token) return;
      suppressPause = false;
      status = "paused";
      error = playErrorMessage(err);
      publish(true);
    },
  );
}

function ensureAudio() {
  if (audio || typeof document === "undefined") return audio;
  const element = document.createElement("audio");
  element.preload = "auto";
  element.setAttribute("playsinline", "");
  element.setAttribute("webkit-playsinline", "");
  // In the DOM, but not display:none — iOS drops background audio for display:none.
  element.style.position = "fixed";
  element.style.width = "1px";
  element.style.height = "1px";
  element.style.bottom = "0";
  element.style.left = "0";
  element.style.opacity = "0.01";
  element.setAttribute("aria-hidden", "true");
  const media = element as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
  media.preservesPitch = true;
  media.webkitPreservesPitch = true;
  document.body.appendChild(element);

  element.addEventListener("timeupdate", () => {
    maybeComplete(false);
    publish(false);
    const now = Date.now();
    if (now - lastSaveAt > 4000) {
      lastSaveAt = now;
      persist(false);
    }
  });
  element.addEventListener("play", () => {
    suppressPause = false;
    status = "playing";
    error = null;
    publish(true);
  });
  element.addEventListener("pause", () => {
    if (suppressPause || element.ended || status === "ended") return;
    status = "paused";
    persist(false);
    publish(true);
  });
  element.addEventListener("ended", () => {
    maybeComplete(true);
    persist(false);
    const next = trackIndex + 1;
    if (next >= tracks.length) {
      status = "ended";
      persist(true);
      publish(true);
      return;
    }
    loadTrack(next, 0, true);
  });
  element.addEventListener("error", () => {
    status = "paused";
    error = "Falha ao carregar o áudio desta lição.";
    publish(true);
  });

  const session = navigator.mediaSession;
  if (session) {
    const safe = (name: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        session.setActionHandler(name, handler);
      } catch {
        /* this action is not supported here */
      }
    };
    safe("play", () => {
      frenchLessonPlayer.play();
    });
    safe("pause", () => element.pause());
    safe("previoustrack", () => frenchLessonPlayer.previous());
    safe("nexttrack", () => frenchLessonPlayer.next());
    safe("seekbackward", (details) => frenchLessonPlayer.seekBy(-(details.seekOffset || 15)));
    safe("seekforward", (details) => frenchLessonPlayer.seekBy(details.seekOffset || 15));
    safe("seekto", (details) => {
      if (typeof details.seekTime === "number") frenchLessonPlayer.seekTo(details.seekTime);
    });
  }

  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) {
    try {
      nav.audioSession.type = "playback";
    } catch {
      /* ignore */
    }
  }

  // Save only. Never pause here — that is what killed playback on lock.
  const saveHidden = () => {
    if (status === "playing" || status === "paused") persist(false);
  };
  window.addEventListener("pagehide", saveHidden);
  document.addEventListener("visibilitychange", saveHidden);

  audio = element;
  return element;
}

function startAt(index: number, time: number) {
  const safe = Math.min(Math.max(index, 0), Math.max(tracks.length - 1, 0));
  loadTrack(safe, time, true);
}

export const frenchLessonPlayer = {
  tracks,
  getSnapshot() {
    return snapshot;
  },
  getCueSnapshot() {
    return cueSnapshot;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  subscribeCue(listener: () => void) {
    cueListeners.add(listener);
    return () => {
      cueListeners.delete(listener);
    };
  },
  onTrackCompleted(listener: (track: LessonTrack) => void) {
    completionListeners.add(listener);
    return () => {
      completionListeners.delete(listener);
    };
  },
  /** Create the media element during the tap, before click, so iOS keeps the gesture. */
  prime() {
    ensureAudio();
  },
  /** Start or continue. Never pauses — the lock-screen Play button uses this. */
  play() {
    if (tracks.length === 0) {
      error = "Nenhuma lição publicada.";
      publish(true);
      return;
    }
    if (audio?.src && status === "paused") {
      void audio.play();
      return;
    }
    if (audio?.src && status === "playing") return;
    const point = playbackResume(
      tracks.map((track) => track.duration),
      savedPlayback(),
    );
    if (point) {
      startAt(point.index, point.time);
      return;
    }
    startAt(0, 0);
  },
  pause() {
    audio?.pause();
  },
  toggle() {
    if (status === "playing") {
      this.pause();
      return;
    }
    this.play();
  },
  /** Hear one phrase again. Seeks when that day is already loaded. */
  playAt(week: number, dayId: string, time: number) {
    const index = indexOf(week, dayId);
    if (index < 0) {
      error = "Este dia ainda não tem áudio.";
      publish(true);
      return;
    }
    const loaded = trackAt(trackIndex);
    const plan = cuePlayPlan({
      trackIndex,
      loadedWeek: loaded?.week ?? 0,
      loadedDayId: loaded?.dayId ?? "",
      targetWeek: week,
      targetDayId: dayId,
    });
    const at = Math.max(0, time);
    if (plan === "seek" && audio?.src) {
      this.seekTo(at);
      if (audio.paused) void audio.play();
      return;
    }
    startAt(index, at);
  },
  playDay(week: number, dayId: string) {
    const index = indexOf(week, dayId);
    if (index < 0) {
      error = "Este dia ainda não tem áudio.";
      publish(true);
      return;
    }
    startAt(index, 0);
  },
  playFromStart() {
    startAt(0, 0);
  },
  /** Monday of the week on screen, then every later day, including the next week. */
  playWeekFromMonday(week: number) {
    const monday = tracks.findIndex((track) => track.week === week && track.dayId === "mon");
    if (monday >= 0) {
      startAt(monday, 0);
      return;
    }
    const any = tracks.findIndex((track) => track.week === week);
    if (any < 0) {
      error = "Este dia ainda não tem áudio.";
      publish(true);
      return;
    }
    startAt(any, 0);
  },
  next() {
    if (trackIndex < 0) {
      this.play();
      return;
    }
    const nextIndex = trackIndex + 1;
    if (nextIndex >= tracks.length) return;
    loadTrack(nextIndex, 0, true);
  },
  previous() {
    const element = audio;
    if (element && element.currentTime > 3) {
      element.currentTime = 0;
      persist(false);
      publish(true);
      return;
    }
    if (trackIndex > 0) loadTrack(trackIndex - 1, 0, true);
  },
  /** Start the previous day. Does not restart the lesson that is already playing. */
  previousDay() {
    if (trackIndex <= 0) return;
    loadTrack(trackIndex - 1, 0, true);
  },
  seekBy(delta: number) {
    const element = audio;
    const track = trackAt(trackIndex);
    if (!element || !track || !element.src) return;
    const duration = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : track.duration;
    element.currentTime = Math.min(Math.max(0, element.currentTime + delta), Math.max(0, duration - 0.2));
    persist(false);
    publish(true);
  },
  seekTo(time: number) {
    const element = audio;
    const track = trackAt(trackIndex);
    if (!element || !track || !element.src) return;
    const duration = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : track.duration;
    element.currentTime = Math.min(Math.max(0, time), Math.max(0, duration - 0.2));
    persist(false);
    publish(true);
  },
  cycleRate() {
    const index = RATES.indexOf(rate);
    rate = RATES[(index + 1) % RATES.length] ?? 1;
    if (audio) audio.playbackRate = rate;
    if (trackIndex >= 0) persist(status === "ended");
    publish(true);
  },
};

snapshot = buildSnapshot();
cueSnapshot = {
  status,
  week: 0,
  dayId: "",
  cueIndex: -1,
  error: null,
};

export function formatLessonTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const remain = total % 60;
  return `${minutes}:${remain.toString().padStart(2, "0")}`;
}

export function loadSavedLesson() {
  return readSaved();
}
