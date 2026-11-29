import { normalizePathname } from "./maintenance-mode.mjs";

export const JOGO_COOKIE = "admin_jogo";
export const JOGO_PREFIX = "/admin/jogo";
export const SESSION_PATH = "/api/admin-session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;
const MIN_SECRET_LENGTH = 16;

const textEncoder = new TextEncoder();

export function isAdminJogoRequest(pathname) {
  const path = normalizePathname(pathname);
  return path === SESSION_PATH || path === JOGO_PREFIX || path.startsWith(`${JOGO_PREFIX}/`);
}

export function jogoUpstreamPath(pathname) {
  const path = normalizePathname(pathname);
  if (path === JOGO_PREFIX) return "/";
  if (!path.startsWith(`${JOGO_PREFIX}/`)) return null;
  return path.slice(JOGO_PREFIX.length);
}

export function expectedAdminPassword(env = process.env) {
  const configured = env.VITE_ADMIN_PASSWORD?.trim() ?? "";
  return configured || "pedrodm123";
}

export function passwordsMatch(given, expected) {
  const actual = String(given ?? "");
  const wanted = String(expected ?? "");
  const length = Math.max(actual.length, wanted.length);
  let diff = actual.length === wanted.length ? 0 : 1;
  for (let index = 0; index < length; index += 1) {
    diff |= (actual.charCodeAt(index) || 0) ^ (wanted.charCodeAt(index) || 0);
  }
  return diff === 0;
}

export function jogoHostConfig(env = process.env) {
  const secret = env.ADMIN_SESSION_SECRET?.trim() ?? "";
  const bypass = env.GAME_PROTECTION_BYPASS?.trim() ?? "";
  const rawOrigin = env.GAME_ORIGIN?.trim().replace(/\/$/, "") ?? "";
  let origin = null;
  if (rawOrigin) {
    try {
      const url = new URL(rawOrigin);
      const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
      const safeProtocol = url.protocol === "https:" || (local && url.protocol === "http:");
      if (safeProtocol && (url.pathname === "/" || url.pathname === "")) origin = url;
    } catch {
      origin = null;
    }
  }
  return {
    secret,
    bypass,
    origin,
    configured: secret.length >= MIN_SECRET_LENGTH && origin !== null,
  };
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function timingSafeEqual(actual, expected) {
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let index = 0; index < actual.length; index += 1) {
    diff |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return diff === 0;
}

async function signExpiry(expiry, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, textEncoder.encode(expiry));
  return bytesToBase64Url(new Uint8Array(signature));
}

export async function createSessionValue(secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  const expiry = String(nowSeconds + SESSION_TTL_SECONDS);
  return `${expiry}.${await signExpiry(expiry, secret)}`;
}

export async function sessionValueIsValid(value, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!value || !secret) return false;
  const dot = value.indexOf(".");
  if (dot <= 0) return false;
  const expiry = value.slice(0, dot);
  const signature = value.slice(dot + 1);
  if (!/^\d+$/.test(expiry) || Number(expiry) <= nowSeconds) return false;
  const expected = await signExpiry(expiry, secret);
  return timingSafeEqual(signature, expected);
}

export function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return null;
}

export function requestIsSecure(request) {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return (forwarded || new URL(request.url).protocol.replace(":", "")) === "https";
}

function cookieAttributes(secure, maxAge) {
  const parts = ["HttpOnly", "Path=/admin/jogo", `Max-Age=${maxAge}`, "SameSite=Lax"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function sessionSetCookie(value, secure) {
  return `${JOGO_COOKIE}=${value}; ${cookieAttributes(secure, SESSION_TTL_SECONDS)}`;
}

export function sessionClearCookie(secure) {
  return `${JOGO_COOKIE}=; ${cookieAttributes(secure, 0)}`;
}

export function gameUpstreamUrl(requestUrl, origin) {
  const incoming = new URL(requestUrl);
  const upstreamPath = jogoUpstreamPath(incoming.pathname);
  if (!upstreamPath) return null;
  const target = new URL(upstreamPath, origin);
  if (target.origin !== origin.origin) return null;
  target.search = incoming.search;
  return target;
}

function htmlPage(title, message) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${title}</title>
  </head>
  <body>
    <main>
      <h1>${title}</h1>
      <p>${message}</p>
      <p><a href="/admin">Back to Admin</a></p>
    </main>
  </body>
</html>`;
}

function textResponse(status, title, message, extraHeaders) {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    ...extraHeaders,
  };
  return new Response(htmlPage(title, message), { status, headers });
}

function jsonResponse(status, body, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

async function readPassword(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 2000) return "";
  const body = await request.json().catch(() => null);
  return typeof body?.password === "string" ? body.password : "";
}

export async function handleAdminJogoRequest(request, env = process.env, fetchImpl = fetch) {
  const url = new URL(request.url);
  const path = normalizePathname(url.pathname);
  const config = jogoHostConfig(env);

  if (path === SESSION_PATH) {
    if (request.method === "DELETE") {
      return jsonResponse(200, { ok: true }, {
        "Set-Cookie": sessionClearCookie(requestIsSecure(request)),
      });
    }
    if (request.method !== "POST") return jsonResponse(405, { ok: false });
    const password = await readPassword(request);
    if (!passwordsMatch(password, expectedAdminPassword(env))) {
      return jsonResponse(401, { ok: false });
    }
    if (config.secret.length < MIN_SECRET_LENGTH) return jsonResponse(503, { ok: false });
    const value = await createSessionValue(config.secret);
    return jsonResponse(200, { ok: true }, {
      "Set-Cookie": sessionSetCookie(value, requestIsSecure(request)),
    });
  }

  if (path === JOGO_PREFIX && !url.pathname.endsWith("/")) {
    return Response.redirect(new URL(`/admin/jogo/${url.search}`, request.url), 308);
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return textResponse(405, "Method not allowed", "Open the game with a normal page visit.");
  }

  if (!config.configured || !config.origin) {
    return textResponse(
      200,
      "Game not connected",
      "The private game host is not configured on this deployment yet. Admin remains available.",
    );
  }

  const cookie = readCookie(request.headers.get("cookie"), JOGO_COOKIE);
  if (!(await sessionValueIsValid(cookie, config.secret))) {
    return textResponse(
      401,
      "Admin login required",
      "This page stays private. Log in through Admin, then open it again.",
    );
  }

  const target = gameUpstreamUrl(request.url, config.origin);
  if (!target) {
    return textResponse(404, "Not found", "That game file is not available.");
  }

  const headers = new Headers();
  if (config.bypass) headers.set("x-vercel-protection-bypass", config.bypass);
  const range = request.headers.get("range");
  if (range) headers.set("range", range);
  const accept = request.headers.get("accept");
  if (accept) headers.set("accept", accept);

  let upstream;
  try {
    upstream = await fetchImpl(target, {
      method: request.method,
      headers,
      redirect: "manual",
    });
  } catch {
    return textResponse(502, "Game unavailable", "The game host could not be reached. Admin remains available.");
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return textResponse(502, "Game unavailable", "The game host refused the request. Admin remains available.");
  }
  if (upstream.status === 401 || upstream.status === 403) {
    return textResponse(502, "Game unavailable", "The game host refused the request. Admin remains available.");
  }

  const responseHeaders = new Headers();
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  responseHeaders.set("Cache-Control", "private, no-store");
  responseHeaders.set("X-Robots-Tag", "noindex, nofollow");
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
