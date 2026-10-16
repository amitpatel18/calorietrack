import type { Nutrients } from "./nutrition";
export interface FoodDTO {
  id: string; ownerId: string | null; name: string; brand: string; category: string; basis: "g" | "ml";
  serving: { size: number; unit: "g" | "ml"; label?: string } | null; per100: Nutrients; barcode: string | null;
  cookedState: "raw" | "cooked" | "na"; source: string; verified: boolean; isCustom: boolean;
}
export interface MealDTO {
  id: string; date: string; mealType: MealType; foodId: string | null; name: string; brand: string; quantity: number; quantityUnit: string; source: string;
  calories: number | null; protein: number | null; carbohydrates: number | null; fat: number | null; fiber: number | null;
}
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];
export interface GoalDTO { calorieTarget: number; proteinTarget: number; carbohydrateTarget: number | null; fatTarget: number | null; goalType: "fat_loss" | "maintenance" | "weight_gain" }
