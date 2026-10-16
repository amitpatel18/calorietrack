import { authed, ok, readJson } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { MealLog, serializeMeal } from "@/models";
import { buildMealDoc, dayTotals } from "@/lib/meal-service";
import { dateStr, mealCreateSchema } from "@/lib/validators";
import { todayInTz } from "@/lib/dates";

export const GET = authed(async ({ req, user }) => {
  const date = dateStr.parse(req.nextUrl.searchParams.get("date") ?? todayInTz(user.timezone));
  await connectDb();
  const { meals } = await dayTotals(user.id, date);
  return ok({ date, meals });
});

export const POST = authed(async ({ req, user }) => {
  const body = mealCreateSchema.parse(await readJson(req));
  await connectDb();
  const doc = await buildMealDoc(user.id, body);
  const created = await MealLog.create(doc);
  return ok({ meal: serializeMeal(created.toObject()) }, 201);
}, { rate: { name: "meal-create", limit: 120, windowMs: 60_000 } });
