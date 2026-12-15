import "server-only";
import type { NextRequest } from "next/server";
import { jsonError } from "./http";

/**
 * Fixed-window, in-memory rate limiter keyed by client IP + route.
 * Good for a single Node process; use a shared store (e.g. Redis) when scaling out.
 */
interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();
let lastSweep = Date.now();

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") ?? "local";
}

/** Returns a 429 response when the limit is exceeded, otherwise null. */
export function rateLimit(req: NextRequest, route: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  if (now - lastSweep > windowMs) {
    for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
    lastSweep = now;
  }
  const key = `${route}:${clientIp(req)}`;
  const w = windows.get(key);
  if (!w || w.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  w.count += 1;
  if (w.count > limit) {
    const res = jsonError(429, "Too many requests. Please wait a minute and try again.");
    res.headers.set("Retry-After", String(Math.ceil((w.resetAt - now) / 1000)));
    return res;
  }
  return null;
}
