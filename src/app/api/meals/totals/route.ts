import { authed, ok } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { dayTotals } from "@/lib/meal-service";
import { dateStr } from "@/lib/validators";
import { todayInTz } from "@/lib/dates";

export const GET = authed(async ({ req, user }) => {
  const date = dateStr.parse(req.nextUrl.searchParams.get("date") ?? todayInTz(user.timezone));
  await connectDb();
  const { totals, unknownCounts, byMeal, entryCount } = await dayTotals(user.id, date);
  return ok({ date, totals, unknownCounts, byMeal, entryCount });
});
