import { useSyncExternalStore } from "react";
import {
  frenchLessonPlayer,
  type CueSnapshot,
  type PlayerSnapshot,
} from "@/lib/frenchLessonPlayer";

const serverSnapshot: PlayerSnapshot = {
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

const serverCue: CueSnapshot = {
  status: "idle",
  week: 0,
  dayId: "",
  cueIndex: -1,
  error: null,
};

export function useFrenchLessonPlayer() {
  return useSyncExternalStore(
    frenchLessonPlayer.subscribe,
    frenchLessonPlayer.getSnapshot,
    () => serverSnapshot,
  );
}

export function useFrenchLessonCue() {
  return useSyncExternalStore(
    frenchLessonPlayer.subscribeCue,
    frenchLessonPlayer.getCueSnapshot,
    () => serverCue,
  );
}
