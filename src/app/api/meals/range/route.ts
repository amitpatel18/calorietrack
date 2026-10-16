import { Types } from "mongoose";
import { authed, ok } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { MealLog } from "@/models";
import { dateStr } from "@/lib/validators";
import { addDays, lastNDays, todayInTz } from "@/lib/dates";

/** Per-day calorie/macro totals for the last N days ending at `end` (default: today in the user's timezone). */
export const GET = authed(async ({ req, user }) => {
  const days = Math.min(Math.max(Number(req.nextUrl.searchParams.get("days")) || 7, 1), 60);
  const end = dateStr.parse(req.nextUrl.searchParams.get("end") ?? todayInTz(user.timezone));
  await connectDb();
  const agg = await MealLog.aggregate<{ _id: string; calories: number; protein: number; carbohydrates: number; fat: number }>([
    { $match: { userId: new Types.ObjectId(user.id), date: { $gte: addDays(end, -(days - 1)), $lte: end } } },
    { $group: { _id: "$date", calories: { $sum: { $ifNull: ["$calories", 0] } }, protein: { $sum: { $ifNull: ["$protein", 0] } }, carbohydrates: { $sum: { $ifNull: ["$carbohydrates", 0] } }, fat: { $sum: { $ifNull: ["$fat", 0] } } } },
  ]);
  const map = new Map(agg.map((a) => [a._id, a]));
  return ok({ days: lastNDays(end, days).map((d) => ({ date: d, calories: map.get(d)?.calories ?? 0, protein: map.get(d)?.protein ?? 0, carbohydrates: map.get(d)?.carbohydrates ?? 0, fat: map.get(d)?.fat ?? 0 })) });
});
