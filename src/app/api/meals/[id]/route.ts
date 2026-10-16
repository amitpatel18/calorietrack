import { authed, ok, oid, readJson, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Food, MealLog, serializeMeal } from "@/models";
import { foodForCalc } from "@/lib/meal-service";
import { calculateNutrition, storePrecision, type QuantityUnit } from "@/lib/nutrition";
import { mealUpdateSchema } from "@/lib/validators";

// Every query is scoped by userId from the verified session: other users' records look like 404s.
export const PATCH = authed<{ id: string }>(async ({ req, user, params }) => {
  const body = mealUpdateSchema.parse(await readJson(req));
  await connectDb();
  const meal = await MealLog.findOne({ _id: oid(params.id), userId: user.id });
  if (!meal) throw new ApiError(404, "Meal entry not found.", "not_found");

  const qty = body.quantity ?? meal.quantity;
  const unit = (body.quantityUnit ?? meal.quantityUnit) as QuantityUnit;
  if (body.quantity !== undefined || body.quantityUnit !== undefined) {
    if (meal.foodId) {
      const food = await Food.findById(meal.foodId).lean();
      if (!food) throw new ApiError(409, "The original food was deleted; entry quantity can't be recalculated. Delete and re-add it.", "food_missing");
      const n = calculateNutrition(foodForCalc(food), qty, unit);
      Object.assign(meal, { calories: storePrecision(n.calories), protein: storePrecision(n.protein), carbohydrates: storePrecision(n.carbohydrates), fat: storePrecision(n.fat), fiber: storePrecision(n.fiber) });
    } else if (meal.quantity > 0) {
      // Estimate-only entries scale linearly with quantity (same unit required).
      if (unit !== meal.quantityUnit) throw new ApiError(400, "Estimated entries can't change unit; delete and re-add instead.", "invalid_unit");
      const r = qty / meal.quantity;
      for (const k of ["calories", "protein", "carbohydrates", "fat"] as const) meal[k] = meal[k] === null ? null : storePrecision(meal[k]! * r);
    }
    meal.quantity = qty; meal.quantityUnit = unit;
  }
  if (body.mealType) meal.mealType = body.mealType;
  if (body.date) meal.date = body.date;
  await meal.save();
  return ok({ meal: serializeMeal(meal.toObject()) });
});

export const DELETE = authed<{ id: string }>(async ({ user, params }) => {
  await connectDb();
  const r = await MealLog.deleteOne({ _id: oid(params.id), userId: user.id });
  if (r.deletedCount === 0) throw new ApiError(404, "Meal entry not found.", "not_found");
  return ok({ deleted: true });
});
