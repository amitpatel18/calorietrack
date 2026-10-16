import { beforeEach, describe, expect, it } from "vitest";
import { hit, resetRateLimits } from "@/lib/rate-limit";

describe("rate limiter", () => {
  beforeEach(resetRateLimits);
  it("allows up to the limit then blocks with a retry-after", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(hit("k", 3, 60_000, t).allowed).toBe(true);
    const blocked = hit("k", 3, 60_000, t + 1000); expect(blocked.allowed).toBe(false); expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
  it("resets after the window and isolates keys", () => {
    const t = 1_000_000;
    hit("a", 1, 1000, t); expect(hit("a", 1, 1000, t).allowed).toBe(false);
    expect(hit("b", 1, 1000, t).allowed).toBe(true); expect(hit("a", 1, 1000, t + 1001).allowed).toBe(true);
  });
});
