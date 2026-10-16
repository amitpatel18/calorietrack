import { z } from "zod";
import { isValidDateStr, isValidTimezone } from "./dates";
import { QUANTITY_UNITS } from "./nutrition";

export const dateStr = z.string().refine(isValidDateStr, "Invalid date (expected YYYY-MM-DD)");
export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
export const mealType = z.enum(["breakfast", "lunch", "dinner", "snack"]);
export const unitEnum = z.enum(QUANTITY_UNITS);
const nutrient = z.number().min(0).max(100000);
const nullableNutrient = nutrient.nullable().optional();

export const signUpSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  timezone: z.string().refine(isValidTimezone, "Invalid timezone").optional(),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export const foodCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(120).optional().default(""),
  category: z.string().trim().max(60).optional().default(""),
  basis: z.enum(["g", "ml"]).default("g"),
  serving: z.object({
    size: z.number().positive().max(10000),
    unit: z.enum(["g", "ml"]),
    label: z.string().max(60).optional(),
  }).nullable().optional(),
  caloriesPer100g: nutrient,
  proteinPer100g: nullableNutrient,
  carbohydratesPer100g: nullableNutrient,
  fatPer100g: nullableNutrient,
  fiberPer100g: nullableNutrient,
  barcode: z.string().regex(/^\d{8,14}$/).optional(),
  cookedState: z.enum(["raw", "cooked", "na"]).optional().default("na"),
});

const estimateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(120).optional(),
  calories: nullableNutrient,
  protein: nullableNutrient,
  carbohydrates: nullableNutrient,
  fat: nullableNutrient,
  source: z.enum(["ai-estimate", "manual"]),
});

export const mealCreateSchema = z.object({
  date: dateStr,
  mealType,
  quantity: z.number().positive().max(100000),
  quantityUnit: unitEnum,
  foodId: objectId.optional(),
  /** Pre-computed nutrition for the whole entry (AI estimates after user confirmation). */
  estimate: estimateSchema.optional(),
  source: z.enum(["database", "barcode", "custom", "ai-estimate", "manual"]).optional(),
}).refine((v) => !!v.foodId !== !!v.estimate, "Provide exactly one of foodId or estimate");

export const mealUpdateSchema = z.object({
  mealType: mealType.optional(),
  quantity: z.number().positive().max(100000).optional(),
  quantityUnit: unitEnum.optional(),
  date: dateStr.optional(),
}).refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const goalSchema = z.object({
  calorieTarget: z.number().int().min(500).max(10000),
  proteinTarget: z.number().min(0).max(1000),
  carbohydrateTarget: z.number().min(0).max(2000).nullable().optional(),
  fatTarget: z.number().min(0).max(1000).nullable().optional(),
  goalType: z.enum(["fat_loss", "maintenance", "weight_gain"]),
});

export const weightSchema = z.object({
  date: dateStr,
  weight: z.number().min(20).max(700),
  unit: z.enum(["kg", "lb"]),
});

export const weightUpdateSchema = z.object({
  weight: z.number().min(20).max(700).optional(),
  date: dateStr.optional(),
}).refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().refine(isValidTimezone, "Invalid timezone").optional(),
  units: z.enum(["metric", "imperial"]).optional(),
});

export const groceryCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.string().trim().max(60).optional().default(""),
});

export const groceryUpdateSchema = z.object({
  checked: z.boolean().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  quantity: z.string().trim().max(60).optional(),
}).refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const barcodeSchema = z.string().regex(/^\d{8,14}$/, "Barcode must be 8–14 digits");