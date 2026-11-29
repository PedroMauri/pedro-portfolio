/**
 * One MP3 per published week, emitted by Vite with a hashed URL.
 * Short clips stay on disk for rebuilding; the page does not ship them.
 */
const lessonFiles = import.meta.glob("../../assets/french-audio/lessons/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

export function lessonAudioUrl(fileName: string): string | null {
  for (const [modulePath, url] of Object.entries(lessonFiles)) {
    const normalized = modulePath.replace(/\\/g, "/");
    if (normalized.endsWith(`/${fileName}`)) return url;
  }
  return null;
}
