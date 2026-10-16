import { authed, ok } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Food, NutritionGoal, per100 } from "@/models";
import { dayTotals, foodVisibleTo } from "@/lib/meal-service";
import { dateStr } from "@/lib/validators";
import { todayInTz } from "@/lib/dates";
import { recommendMeals } from "@/lib/recommend";

export const GET = authed(async ({ req, user }) => {
  const date = dateStr.parse(req.nextUrl.searchParams.get("date") ?? todayInTz(user.timezone));
  await connectDb();
  const [goal, { totals }, foods] = await Promise.all([
    NutritionGoal.findOne({ userId: user.id }).lean(),
    dayTotals(user.id, date),
    Food.find({ ...foodVisibleTo(user.id), source: { $in: ["seed", "custom"] } }).limit(300).lean(),
  ]);
  const g = goal ?? { calorieTarget: 2000, proteinTarget: 100, carbohydrateTarget: null, fatTarget: null };
  const remaining = {
    calories: g.calorieTarget - totals.calories, protein: g.proteinTarget - totals.protein,
    carbohydrates: g.carbohydrateTarget == null ? null : g.carbohydrateTarget - totals.carbohydrates,
    fat: g.fatTarget == null ? null : g.fatTarget - totals.fat,
  };
  const suggestions = recommendMeals(foods.map((f) => ({ id: String(f._id), name: f.name, category: f.category, basis: f.basis, per100: per100(f), serving: f.serving, densityGPerMl: f.densityGPerMl })), remaining);
  return ok({ date, remaining, suggestions });
});
