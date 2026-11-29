import { next } from "@vercel/functions";
import { handleAdminJogoRequest, isAdminJogoRequest } from "./src/lib/adminJogoGate.mjs";
import {
  isEdgePassthrough,
  isMaintenanceDisabled,
  MAINTENANCE_HTML,
  MAINTENANCE_ROBOTS,
} from "./src/lib/maintenance-mode.mjs";

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!assets/).*)"],
};

function maintenanceResponse(): Response {
  return new Response(MAINTENANCE_HTML, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": MAINTENANCE_ROBOTS,
    },
  });
}

function jogoFallback(): Response {
  return new Response("The game is unavailable. Admin remains available.", {
    status: 503,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/**
 * Public URLs get the maintenance document.
 * The private game is handled first and never falls through to public files.
 * Any other unexpected error fails open so a bug here cannot lock /admin.
 */
export default async function middleware(request: Request): Promise<Response> {
  let jogoRequest = false;
  try {
    jogoRequest = isAdminJogoRequest(new URL(request.url).pathname);
    if (jogoRequest) return await handleAdminJogoRequest(request);
  } catch {
    if (jogoRequest) return jogoFallback();
    return next();
  }

  try {
    if (isMaintenanceDisabled(process.env.VITE_MAINTENANCE_MODE)) {
      return next();
    }

    const { pathname } = new URL(request.url);
    if (isEdgePassthrough(pathname)) {
      return next();
    }

    return maintenanceResponse();
  } catch {
    return next();
  }
}
