/**
 * Fixed-window in-memory rate limiter. Good for a single instance / local dev.
 * On serverless (Vercel) each instance has its own memory, so swap `hit` for a
 * shared store (e.g. Upstash Redis) before relying on it in production.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export interface RateResult { allowed: boolean; remaining: number; retryAfterSec: number }

export function hit(key: string, limit: number, windowMs: number, now = Date.now()): RateResult {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  b.count += 1;
  const allowed = b.count <= limit;
  return { allowed, remaining: Math.max(0, limit - b.count), retryAfterSec: allowed ? 0 : Math.ceil((b.resetAt - now) / 1000) };
}
export function resetRateLimits() { buckets.clear(); }
