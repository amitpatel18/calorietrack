import { cookies } from "next/headers";
import { handle, ok } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/session-token";

export const POST = handle(async () => {
  cookies().set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return ok({ signedOut: true });
});
