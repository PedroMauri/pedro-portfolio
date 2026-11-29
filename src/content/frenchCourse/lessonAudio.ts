/**
 * Continuous lesson files (one MP3 per day), emitted by Vite as hashed assets.
 * Phrase clips stay on disk for rebuilding; the site only ships these files.
 */
const lessonModules = import.meta.glob("../../assets/french-audio/lessons/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const urlByFileName = new Map<string, string>();

for (const [modulePath, url] of Object.entries(lessonModules)) {
  const normalized = modulePath.replace(/\\/g, "/");
  const fileName = normalized.slice(normalized.lastIndexOf("/") + 1);
  urlByFileName.set(fileName, url);
}

export function resolveLessonAudioUrl(fileName: string): string | null {
  return urlByFileName.get(fileName) ?? null;
}
