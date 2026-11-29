/**
 * Resolve clip MP3s through Vite. The lesson player does not import this:
 * playback uses the single week file from lessonAudio.ts. Kept so a rebuild
 * of the clips can still be checked, and so public/ is not the source of truth.
 * (Bug: Vite no Windows servia HTML da SPA para MP3 novo em public/.)
 */
const week01Modules = import.meta.glob("../../assets/french-audio/week01/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const urlByFileName = new Map<string, string>();

for (const [modulePath, url] of Object.entries(week01Modules)) {
  const normalized = modulePath.replace(/\\/g, "/");
  const fileName = normalized.slice(normalized.lastIndexOf("/") + 1);
  urlByFileName.set(fileName, url);
}

export function resolveCourseAudioUrl(manifestPathOrFile: string): string | null {
  const fileName = manifestPathOrFile.replace(/\\/g, "/").split("/").pop();
  if (!fileName) return null;
  return urlByFileName.get(fileName) ?? null;
}

export function courseAudioFileCount() {
  return urlByFileName.size;
}
