
import { cookies } from "next/headers";
import {
  handle,
  readJson,
  ApiError,
  enforceRateLimit,
  clientIp,
  ok,
} from "@/lib/api";
import { connectDb } from "@/lib/db";
import { verifyPassword } from "@/lib/auth-core";
import {
  SESSION_COOKIE,
  signSession,
  sessionCookieOptions,
} from "@/lib/session-token";
import { signInSchema } from "@/lib/validators";
import { User } from "@/models";

export const POST = handle(async (req) => {
  enforceRateLimit(`login:${clientIp(req)}`, 20, 15 * 60 * 1000);

  const body = signInSchema.parse(await readJson(req));
  await connectDb();

  const user = await User.findOne({ email: body.email }).select(
    "+passwordHash"
  );

  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    throw new ApiError(
      401,
      "Invalid email or password.",
      "invalid_credentials"
    );
  }

  cookies().set(
    SESSION_COOKIE,
    await signSession(String(user._id)),
    sessionCookieOptions
  );

  return ok({ id: String(user._id), name: user.name, email: user.email });
});
