/** Arrow, Home, and End movement for the weekday switcher. */
export function nextDayIndex(length: number, index: number, key: string): number | null {
  if (length <= 0 || index < 0 || index >= length) return null;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  if (key === "ArrowRight") return (index + 1) % length;
  if (key === "ArrowLeft") return (index - 1 + length) % length;
  return null;
}