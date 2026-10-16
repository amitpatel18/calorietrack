import mongoose, { Schema, Types, type Model } from "mongoose";
import type { Nutrients } from "@/lib/nutrition";

function getModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}

const nn = { type: Number, min: 0, default: null };

/* ---------- User ---------- */
export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  authProvider: "credentials";
  units: "metric" | "imperial";
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

export const User = getModel<IUser>(
  "User",
  new Schema<IUser>(
    {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      passwordHash: { type: String, required: true, select: false },
      authProvider: { type: String, enum: ["credentials"], default: "credentials" },
      units: { type: String, enum: ["metric", "imperial"], default: "metric" },
      timezone: { type: String, default: "UTC" },
    },
    { timestamps: true }
  )
);

/* ---------- Food ---------- */
export interface IFood {
  ownerId: Types.ObjectId | null;
  name: string;
  brand: string;
  category: string;
  basis: "g" | "ml";
  serving: { size: number; unit: "g" | "ml"; label?: string } | null;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbohydratesPer100g: number | null;
  fatPer100g: number | null;
  fiberPer100g: number | null;
  densityGPerMl: number | null;
  cookedState: "raw" | "cooked" | "na";
  barcode?: string;
  source: "seed" | "custom" | "openfoodfacts";
  verified: boolean;
  lastFetchedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const foodSchema = new Schema<IFood>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    brand: { type: String, default: "", trim: true },
    category: { type: String, default: "" },
    basis: { type: String, enum: ["g", "ml"], default: "g" },
    serving: {
      type: new Schema(
        {
          size: Number,
          unit: { type: String, enum: ["g", "ml"] },
          label: String,
        },
        { _id: false }
      ),
      default: null,
    },
    caloriesPer100g: nn,
    proteinPer100g: nn,
    carbohydratesPer100g: nn,
    fatPer100g: nn,
    fiberPer100g: nn,
    densityGPerMl: { type: Number, default: null },
    cookedState: { type: String, enum: ["raw", "cooked", "na"], default: "na" },
    barcode: { type: String },
    source: { type: String, enum: ["seed", "custom", "openfoodfacts"], default: "custom" },
    verified: { type: Boolean, default: false },
    lastFetchedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

foodSchema.index({ name: "text", brand: "text" });

// One shared (public) cached product per barcode; each user may also own their own copy.
foodSchema.index(
  { barcode: 1, ownerId: 1 },
  {
    unique: true,
    partialFilterExpression: { barcode: { $type: "string" } },
  }
);

export const Food = getModel<IFood>("Food", foodSchema);

/* ---------- MealLog ---------- */
export interface IMealLog {
  userId: Types.ObjectId;
  date: string;
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  foodId: Types.ObjectId | null;
  foodNameSnapshot: string;
  brandSnapshot: string;
  quantity: number;
  quantityUnit: string;
  source: string;
  calories: number | null;
  protein: number | null;
  carbohydrates: number | null;
  fat: number | null;
  fiber: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const mealSchema = new Schema<IMealLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    mealType: { type: String, enum: ["breakfast", "lunch", "dinner", "snack"], required: true },
    foodId: { type: Schema.Types.ObjectId, ref: "Food", default: null },
    foodNameSnapshot: { type: String, required: true },
    brandSnapshot: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 0 },
    quantityUnit: { type: String, required: true },
    source: { type: String, default: "database" },
    calories: nn,
    protein: nn,
    carbohydrates: nn,
    fat: nn,
    fiber: nn,
  },
  { timestamps: true }
);

mealSchema.index({ userId: 1, date: 1, mealType: 1 });
export const MealLog = getModel<IMealLog>("MealLog", mealSchema);

/* ---------- NutritionGoal ---------- */
export interface INutritionGoal {
  userId: Types.ObjectId;
  calorieTarget: number;
  proteinTarget: number;
  carbohydrateTarget: number | null;
  fatTarget: number | null;
  goalType: "fat_loss" | "maintenance" | "weight_gain";
  updatedAt: Date;
}

export const NutritionGoal = getModel<INutritionGoal>(
  "NutritionGoal",
  new Schema<INutritionGoal>(
    {
      userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
      calorieTarget: { type: Number, required: true, min: 500, max: 10000 },
      proteinTarget: { type: Number, required: true, min: 0 },
      carbohydrateTarget: { type: Number, default: null },
      fatTarget: { type: Number, default: null },
      goalType: { type: String, enum: ["fat_loss", "maintenance", "weight_gain"], default: "maintenance" },
    },
    { timestamps: { createdAt: false, updatedAt: true } }
  )
);

/* ---------- WeightLog ---------- */
export interface IWeightLog {
  userId: Types.ObjectId;
  date: string;
  weight: number;
  unit: "kg" | "lb";
  createdAt: Date;
}

const weightSchema = new Schema<IWeightLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true },
    weight: { type: Number, required: true, min: 20, max: 700 },
    unit: { type: String, enum: ["kg", "lb"], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

weightSchema.index({ userId: 1, date: 1 }, { unique: true });
export const WeightLog = getModel<IWeightLog>("WeightLog", weightSchema);

/* ---------- GroceryItem ---------- */
export interface IGroceryItem {
  userId: Types.ObjectId;
  name: string;
  quantity: string;
  checked: boolean;
  createdAt: Date;
}

const grocerySchema = new Schema<IGroceryItem>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, maxlength: 120 },
    quantity: { type: String, default: "" },
    checked: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const GroceryItem = getModel<IGroceryItem>("GroceryItem", grocerySchema);

/* ---------- Serializers (API shape) ---------- */
type WithId<T> = T & { _id: Types.ObjectId };

export const per100 = (f: IFood): Nutrients => ({
  calories: f.caloriesPer100g,
  protein: f.proteinPer100g,
  carbohydrates: f.carbohydratesPer100g,
  fat: f.fatPer100g,
  fiber: f.fiberPer100g,
});

export function serializeFood(f: WithId<IFood>) {
  return {
    id: String(f._id),
    ownerId: f.ownerId ? String(f.ownerId) : null,
    name: f.name,
    brand: f.brand,
    category: f.category,
    basis: f.basis,
    serving: f.serving ?? null,
    per100: per100(f),
    barcode: f.barcode ?? null,
    cookedState: f.cookedState,
    source: f.source,
    verified: f.verified,
    isCustom: f.ownerId !== null && f.source === "custom",
  };
}

export function serializeMeal(m: WithId<IMealLog>) {
  return {
    id: String(m._id),
    date: m.date,
    mealType: m.mealType,
    foodId: m.foodId ? String(m.foodId) : null,
    name: m.foodNameSnapshot,
    brand: m.brandSnapshot,
    quantity: m.quantity,
    quantityUnit: m.quantityUnit,
    source: m.source,
    calories: m.calories,
    protein: m.protein,
    carbohydrates: m.carbohydrates,
    fat: m.fat,
    fiber: m.fiber,
  };
}