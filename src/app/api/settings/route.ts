import { authed, ok, readJson } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { User } from "@/models";
import { settingsSchema } from "@/lib/validators";

export const GET = authed(async ({ user }) =>
  ok({
    settings: {
      name: user.name,
      email: user.email,
      timezone: user.timezone,
      units: user.units,
    },
  })
);

export const PUT = authed(async ({ req, user }) => {
  const b = settingsSchema.parse(await readJson(req));

  await connectDb();

  const u = await User.findByIdAndUpdate(
    user.id,
    { $set: b },
    { new: true }
  ).lean();

  return ok({
    settings: {
      name: u!.name,
      email: u!.email,
      timezone: u!.timezone,
      units: u!.units,
    },
  });
});