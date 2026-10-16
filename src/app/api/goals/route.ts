import { authed, ok, readJson } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { NutritionGoal } from "@/models";
import { goalSchema } from "@/lib/validators";

const DEFAULTS = { calorieTarget: 2000, proteinTarget: 100, carbohydrateTarget: null, fatTarget: null, goalType: "maintenance" as const };
const shape = (g: { calorieTarget: number; proteinTarget: number; carbohydrateTarget: number | null; fatTarget: number | null; goalType: string }) =>
  ({ calorieTarget: g.calorieTarget, proteinTarget: g.proteinTarget, carbohydrateTarget: g.carbohydrateTarget, fatTarget: g.fatTarget, goalType: g.goalType });

export const GET = authed(async ({ user }) => {
  await connectDb();
  const g = await NutritionGoal.findOne({ userId: user.id }).lean();
  return ok({ goal: g ? shape(g) : DEFAULTS, isDefault: !g });
});

export const PUT = authed(async ({ req, user }) => {
  const b = goalSchema.parse(await readJson(req));
  await connectDb();
  const g = await NutritionGoal.findOneAndUpdate({ userId: user.id }, { $set: { ...b, carbohydrateTarget: b.carbohydrateTarget ?? null, fatTarget: b.fatTarget ?? null } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  return ok({ goal: shape(g!), isDefault: false });
});
