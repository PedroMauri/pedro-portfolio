import type { CourseDayId, WeekExamItem } from "@/content/frenchCourse/types";

const DAY_BY_PREFIX: Record<string, CourseDayId> = {
  segunda: "mon",
  terca: "tue",
  quarta: "wed",
  quinta: "thu",
  sexta: "fri",
  sabado: "sat",
  domingo: "sun",
};

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** "Terça — manhã" opens Tuesday. Labels that are not a weekday stay put. */
export function dayIdForReviewLabel(label: string): CourseDayId | null {
  const head = fold((label.split("—")[0] ?? "").trim());
  return DAY_BY_PREFIX[head] ?? null;
}

/**
 * Remount the drill when the missed topics change.
 * The same week key kept answers from the previous attempt.
 */
export function reviewDrillKey(week: number, reviews: string[]): string {
  return `${week}:${reviews.join("\n")}`;
}

/** Exam rows whose review topic was missed, in exam order. */
export function examItemsForReviews(items: WeekExamItem[], reviews: string[]): WeekExamItem[] {
  if (reviews.length === 0) return [];
  const wanted = new Set(reviews);
  return items.filter((item) => wanted.has(item.review));
}
