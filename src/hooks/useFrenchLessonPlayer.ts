import { useSyncExternalStore } from "react";
import {
  frenchLessonPlayer,
  type LessonPlayerSnapshot,
} from "@/lib/frenchLessonPlayer";

function subscribe(onStoreChange: () => void) {
  return frenchLessonPlayer.subscribe(onStoreChange);
}

function getSnapshot(): LessonPlayerSnapshot {
  return frenchLessonPlayer.getState();
}

const serverSnapshot: LessonPlayerSnapshot = {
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

function getServerSnapshot(): LessonPlayerSnapshot {
  return serverSnapshot;
}

export function useFrenchLessonPlayer() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    ...state,
    prepare: frenchLessonPlayer.prepare,
    playFromStart: frenchLessonPlayer.playFromStart,
    playFromResume: frenchLessonPlayer.playFromResume,
    playFromDay: frenchLessonPlayer.playFromDay,
    toggle: frenchLessonPlayer.toggle,
    pause: frenchLessonPlayer.pause,
    seek: frenchLessonPlayer.seek,
    skip: frenchLessonPlayer.skip,
    nextChapter: frenchLessonPlayer.nextChapter,
    prevChapter: frenchLessonPlayer.prevChapter,
    setRate: frenchLessonPlayer.setRate,
  };
}
