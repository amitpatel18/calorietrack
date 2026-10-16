import { Types } from "mongoose";
import { Food, MealLog, serializeMeal, per100, type IFood, type IMealLog } from "@/models";
import { calculateNutrition, storePrecision, sumNutrients, NUTRIENT_KEYS, type QuantityUnit } from "./nutrition";
import { ApiError } from "./api";
import { z } from "zod";
import { mealCreateSchema } from "./validators";

/** A food is usable by a user if it is public (ownerId null) or their own. */
export function foodVisibleTo(userId: string) { return { $or: [{ ownerId: null }, { ownerId: new Types.ObjectId(userId) }] }; }

export function foodForCalc(f: IFood) {
  return { basis: f.basis, per100: per100(f), serving: f.serving, densityGPerMl: f.densityGPerMl };
}

export async function buildMealDoc(userId: string, input: z.infer<typeof mealCreateSchema>): Promise<Omit<IMealLog, "createdAt" | "updatedAt">> {
  if (input.foodId) {
    const food = await Food.findOne({ _id: input.foodId, ...foodVisibleTo(userId) }).lean();
    if (!food) throw new ApiError(404, "Food not found.", "not_found");
    const n = calculateNutrition(foodForCalc(food), input.quantity, input.quantityUnit as QuantityUnit);
    return {
      userId: new Types.ObjectId(userId), date: input.date, mealType: input.mealType, foodId: food._id,
      foodNameSnapshot: food.name, brandSnapshot: food.brand ?? "", quantity: input.quantity, quantityUnit: input.quantityUnit,
      source: input.source ?? (food.source === "openfoodfacts" ? "barcode" : food.ownerId ? "custom" : "database"),
      calories: storePrecision(n.calories), protein: storePrecision(n.protein), carbohydrates: storePrecision(n.carbohydrates),
      fat: storePrecision(n.fat), fiber: storePrecision(n.fiber),
    };
  }
  const e = input.estimate!;
  return {
    userId: new Types.ObjectId(userId), date: input.date, mealType: input.mealType, foodId: null,
    foodNameSnapshot: e.name, brandSnapshot: e.brand ?? "", quantity: input.quantity, quantityUnit: input.quantityUnit, source: e.source,
    calories: e.calories ?? null, protein: e.protein ?? null, carbohydrates: e.carbohydrates ?? null, fat: e.fat ?? null, fiber: null,
  };
}

export async function dayTotals(userId: string, date: string) {
  const meals = await MealLog.find({ userId: new Types.ObjectId(userId), date }).sort({ createdAt: 1 }).lean();
  const { totals, unknownCounts } = sumNutrients(meals);
  const byMeal: Record<string, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
  for (const m of meals) byMeal[m.mealType] += m.calories ?? 0;
  return { meals: meals.map(serializeMeal), totals, unknownCounts, byMeal, entryCount: meals.length };
}

export { NUTRIENT_KEYS };
