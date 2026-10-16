import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./session-token";
import { connectDb } from "./db";
import { User } from "@/models";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  timezone: string;
  units: "metric" | "imperial";
}

/** Resolve the signed-in user from the verified session cookie, or null. */
export async function getAuthUser(): Promise<AuthUser | null> {
  const userId = await verifySession(cookies().get(SESSION_COOKIE)?.value);

  if (!userId || !/^[a-f0-9]{24}$/i.test(userId)) {
    return null;
  }

  await connectDb();

  const u = await User.findById(userId).lean();

  if (!u) {
    return null;
  }

  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    timezone: u.timezone,
    units: u.units,
  };
}