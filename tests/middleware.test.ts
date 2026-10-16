
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { middleware } from "@/middleware";
import {
  SESSION_COOKIE,
  signSession,
} from "@/lib/session-token";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-1234";
});

const r = (path: string, token?: string) =>
  new NextRequest(`http://localhost${path}`, {
    headers: token ? { cookie: `${SESSION_COOKIE}=${token}` } : {},
  });

describe("protected pages", () => {
  it("redirects signed-out visitors from every app page to /login", async () => {
    for (const path of [
      "/dashboard",
      "/foods",
      "/barcode",
      "/photo",
      "/weight",
      "/planner",
      "/settings",
    ]) {
      const response = await middleware(r(path));

      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/login"
      );
    }
  });

  it("rejects forged cookies", async () => {
    const response = await middleware(
      r("/dashboard", "forged.token.value")
    );

    expect(response.status).toBe(307);
  });

  it("lets signed-in users through and redirects them away from login", async () => {
    const token = await signSession("a".repeat(24));

    expect(
      (await middleware(r("/dashboard", token))).headers.get("location")
    ).toBeNull();

    expect(
      new URL(
        (await middleware(r("/login", token))).headers.get("location")!
      ).pathname
    ).toBe("/dashboard");
  });
});
