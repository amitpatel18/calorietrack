import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { hashPassword, signSession, verifyPassword, verifySession } from "@/lib/auth-core";

beforeAll(() => { process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-1234"; });

describe("password hashing", () => {
  it("hashes (never stores plaintext) and verifies", async () => {
    const h = await hashPassword("correct horse"); expect(h).not.toContain("correct horse");
    expect(await verifyPassword("correct horse", h)).toBe(true); expect(await verifyPassword("wrong", h)).toBe(false);
  });
});
describe("session tokens", () => {
  it("round-trips a user id", async () => { expect(await verifySession(await signSession("u1"))).toBe("u1"); });
  it("rejects missing, garbage and tampered tokens", async () => {
    expect(await verifySession(undefined)).toBeNull(); expect(await verifySession("garbage")).toBeNull();
    const t = await signSession("u1"); expect(await verifySession(t.slice(0, -2) + "xx")).toBeNull();
  });
  it("rejects tokens signed with another secret and expired tokens", async () => {
    const other = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("u1").setExpirationTime("1h").sign(new TextEncoder().encode("another-secret-another-secret-another-1"));
    expect(await verifySession(other)).toBeNull();
    const expired = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("u1").setIssuedAt(1).setExpirationTime(2).sign(new TextEncoder().encode(process.env.AUTH_SECRET!));
    expect(await verifySession(expired)).toBeNull();
  });
  it("refuses to run with a weak secret", async () => {
    const prev = process.env.AUTH_SECRET; process.env.AUTH_SECRET = "short";
    await expect(signSession("u1")).rejects.toThrow(/AUTH_SECRET/); process.env.AUTH_SECRET = prev;
  });
});
