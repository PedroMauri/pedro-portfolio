export const JOGO_COOKIE: string;
export const JOGO_PREFIX: string;
export const SESSION_PATH: string;
export const SESSION_TTL_SECONDS: number;

export function isAdminJogoRequest(pathname: string): boolean;
export function handleAdminJogoRequest(
  request: Request,
  env?: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): Promise<Response>;
