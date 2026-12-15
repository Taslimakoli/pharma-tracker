import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export function zodMessage(err: ZodError): string {
  const first = err.issues[0];
  if (!first) return "Invalid request.";
  return `${first.path.join(".") || "request"}: ${first.message}`;
}

export function json<T>(body: T, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
