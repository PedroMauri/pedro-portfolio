const SESSION_TIMEOUT_MS = 4000;

async function callSession(method: "POST" | "DELETE", password?: string): Promise<void> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS);
  try {
    await fetch("/api/admin-session", {
      method,
      credentials: "same-origin",
      headers: password ? { "content-type": "application/json" } : undefined,
      body: password ? JSON.stringify({ password }) : undefined,
      signal: controller.signal,
    });
  } catch {
    // The admin hub does not depend on the game session cookie.
  } finally {
    window.clearTimeout(timer);
  }
}

/** Best-effort cookie for the private game. Never throws. */
export function openAdminJogoSession(password: string): Promise<void> {
  return callSession("POST", password);
}

/** Best-effort cookie clear. Never throws. */
export function closeAdminJogoSession(): Promise<void> {
  return callSession("DELETE");
}
