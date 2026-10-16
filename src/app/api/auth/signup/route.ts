import { cookies } from "next/headers";
import { handle, ok, readJson, ApiError, enforceRateLimit, clientIp } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth-core";
import {
  SESSION_COOKIE,
  signSession,
  sessionCookieOptions,
} from "@/lib/session-token";
import { signUpSchema } from "@/lib/validators";
import { User } from "@/models";

export const POST = handle(async (req) => {
  enforceRateLimit(`signup:${clientIp(req)}`, 10, 60 * 60 * 1000);
  const body = signUpSchema.parse(await readJson(req));
  await connectDb();
  if (await User.exists({ email: body.email })) throw new ApiError(409, "An account with this email already exists.", "email_taken");
  try {
    const u = await User.create({ name: body.name, email: body.email, passwordHash: await hashPassword(body.password), timezone: body.timezone ?? "UTC" });
    cookies().set(SESSION_COOKIE, await signSession(String(u._id)), sessionCookieOptions);
    return ok({ id: String(u._id), name: u.name, email: u.email }, 201);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new ApiError(409, "An account with this email already exists.", "email_taken");
    throw e;
  }
});
