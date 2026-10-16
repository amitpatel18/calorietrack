import { Types } from "mongoose";
import { authed, ok, readJson } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { WeightLog } from "@/models";
import { weightSchema } from "@/lib/validators";

const ser = (w: { _id: Types.ObjectId; date: string; weight: number; unit: string }) => ({ id: String(w._id), date: w.date, weight: w.weight, unit: w.unit });

export const GET = authed(async ({ req, user }) => {
  await connectDb();
  const limit = Math.min(Number(req.nextUrl.searchParams.get("limit")) || 90, 365);
  const logs = await WeightLog.find({ userId: user.id }).sort({ date: -1 }).limit(limit).lean();
  return ok({ logs: logs.map(ser).reverse() });
});

// One entry per day: logging again on the same date replaces that day's weight.
export const POST = authed(async ({ req, user }) => {
  const b = weightSchema.parse(await readJson(req));
  await connectDb();
  const w = await WeightLog.findOneAndUpdate({ userId: user.id, date: b.date }, { $set: { weight: b.weight, unit: b.unit } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  return ok({ log: ser(w!) }, 201);
});
