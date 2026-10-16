import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { NutritionError } from "./nutrition";
import { hit } from "./rate-limit";
import { getAuthUser, type AuthUser } from "./session";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code = "error") { super(message); }
}
export const ok = <T,>(data: T, status = 200) => NextResponse.json({ data }, { status });
export const fail = (status: number, message: string, code = "error", extra?: Record<string, unknown>) =>
  NextResponse.json({ error: { code, message, ...extra } }, { status });

export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

export function enforceRateLimit(key: string, limit: number, windowMs: number) {
  const r = hit(key, limit, windowMs);
  if (!r.allowed) throw new ApiError(429, `Too many requests. Try again in ${r.retryAfterSec}s.`, "rate_limited");
}

function toResponse(e: unknown): NextResponse {
  if (e instanceof ApiError) return fail(e.status, e.message, e.code);
  if (e instanceof ZodError) return fail(400, e.issues[0]?.message ?? "Invalid input", "validation_error", { issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
  if (e instanceof NutritionError) return fail(400, e.message, "invalid_quantity");
  // Never echo internals or log request bodies (may contain passwords / personal data).
  if (process.env.NODE_ENV !== "production") {
  console.error("[api] unhandled error:", e);
}  return fail(500, "Something went wrong. Please try again.", "internal_error");
}

type Ctx<P> = { params: P };
export function handle<P = Record<string, string>>(fn: (req: NextRequest, ctx: Ctx<P>) => Promise<NextResponse>) {
  return async (req: NextRequest, ctx: Ctx<P>) => { try { return await fn(req, ctx); } catch (e) { return toResponse(e); } };
}

export interface AuthedCtx<P> { req: NextRequest; user: AuthUser; params: P }
/** Route wrapper: derives the user from the verified session (never from the request body). */
export function authed<P = Record<string, string>>(
  fn: (c: AuthedCtx<P>) => Promise<NextResponse>,
  opts?: { rate?: { name: string; limit: number; windowMs: number } },
) {
  return handle<P>(async (req, ctx) => {
    const user = await getAuthUser();
    if (!user) throw new ApiError(401, "Authentication required.", "unauthenticated");
    if (opts?.rate) enforceRateLimit(`${opts.rate.name}:${user.id}`, opts.rate.limit, opts.rate.windowMs);
    return fn({ req, user, params: ctx.params });
  });
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try { return await req.json(); } catch { throw new ApiError(400, "Request body must be valid JSON.", "bad_json"); }
}

export function oid(id: string): string {
  if (!/^[a-f0-9]{24}$/i.test(id)) throw new ApiError(404, "Not found.", "not_found");
  return id;
}
