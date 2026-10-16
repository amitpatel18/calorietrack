/**
 * Single nutrition calculation service. Everything (meal logging, totals,
 * barcode normalisation, AI estimates, recommendations) goes through here.
 *
 * Unknown nutrient values are `null` and are NEVER silently treated as zero.
 */
export const NUTRIENT_KEYS = ["calories", "protein", "carbohydrates", "fat", "fiber"] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type Nutrients = Record<NutrientKey, number | null>;
export type KnownTotals = Record<NutrientKey, number>;

export const QUANTITY_UNITS = ["g", "ml", "oz", "lb", "cup", "tbsp", "tsp", "serving"] as const;
export type QuantityUnit = (typeof QUANTITY_UNITS)[number];
export type Basis = "g" | "ml";

export interface FoodForCalc {
  basis: Basis;
  per100: Nutrients;
  serving?: { size: number; unit: Basis; label?: string } | null;
  /** g per ml; required to convert between mass and volume. */
  densityGPerMl?: number | null;
}

export class NutritionError extends Error {}

const G_PER_OZ = 28.349523125;
const G_PER_LB = 453.59237;
const ML_PER_CUP = 240;
const ML_PER_TBSP = 14.78676478;
const ML_PER_TSP = 4.92892159;

export function emptyNutrients(): Nutrients {
  return { calories: null, protein: null, carbohydrates: null, fat: null, fiber: null };
}

/** Convert a user quantity into the food's nutrition basis (g or ml). */
export function toBasisAmount(food: FoodForCalc, quantity: number, unit: QuantityUnit): number {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new NutritionError("Quantity must be a positive number.");
  if (quantity > 100000) throw new NutritionError("Quantity is unreasonably large.");
  const density = food.densityGPerMl && food.densityGPerMl > 0 ? food.densityGPerMl : null;

  // Normalise the requested unit to either grams or millilitres.
  let amount: number;
  let kind: Basis;
  switch (unit) {
    case "g": amount = quantity; kind = "g"; break;
    case "oz": amount = quantity * G_PER_OZ; kind = "g"; break;
    case "lb": amount = quantity * G_PER_LB; kind = "g"; break;
    case "ml": amount = quantity; kind = "ml"; break;
    case "cup": amount = quantity * ML_PER_CUP; kind = "ml"; break;
    case "tbsp": amount = quantity * ML_PER_TBSP; kind = "ml"; break;
    case "tsp": amount = quantity * ML_PER_TSP; kind = "ml"; break;
    case "serving": {
      const s = food.serving;
      if (!s || !(s.size > 0)) throw new NutritionError("This food has no defined serving size; use grams or ml.");
      amount = quantity * s.size;
      kind = s.unit;
      break;
    }
    default: throw new NutritionError(`Unsupported unit: ${String(unit)}`);
  }

  if (kind === food.basis) return amount;
  if (!density) {
    throw new NutritionError(
      `Cannot convert ${unit} to ${food.basis} for this food (no reliable density). Use ${food.basis} or a serving.`,
    );
  }
  return kind === "ml" ? amount * density : amount / density; // ml->g or g->ml
}

/** nutrition = per100 × amount / 100, with null-propagation for unknowns. */
export function calculateNutrition(food: FoodForCalc, quantity: number, unit: QuantityUnit): Nutrients {
  const factor = toBasisAmount(food, quantity, unit) / 100;
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) {
    const v = food.per100[k];
    out[k] = v === null || v === undefined ? null : v * factor;
  }
  return out;
}

export interface Totals {
  totals: KnownTotals;
  /** Number of entries whose value for the nutrient was unknown (not counted in totals). */
  unknownCounts: Record<NutrientKey, number>;
}

export function sumNutrients(entries: Array<Partial<Nutrients>>): Totals {
  const totals = { calories: 0, protein: 0, carbohydrates: 0, fat: 0, fiber: 0 } as KnownTotals;
  const unknownCounts = { calories: 0, protein: 0, carbohydrates: 0, fat: 0, fiber: 0 } as Record<NutrientKey, number>;
  for (const e of entries) {
    for (const k of NUTRIENT_KEYS) {
      const v = e[k];
      if (v === null || v === undefined || Number.isNaN(v)) unknownCounts[k] += 1;
      else totals[k] += v;
    }
  }
  return { totals, unknownCounts };
}

/** Consistent display rounding: kcal -> integer, grams -> 1 decimal. */
export function roundCalories(v: number): number { return Math.round(v); }
export function roundGrams(v: number): number { return Math.round(v * 10) / 10; }
export function roundNutrient(k: NutrientKey, v: number): number {
  return k === "calories" ? roundCalories(v) : roundGrams(v);
}
/** Keeps enough precision for storage without float noise. */
export function storePrecision(v: number | null): number | null {
  return v === null ? null : Math.round(v * 10000) / 10000;
}

/** Calories implied by macros (4/4/9). Used only for sanity-checking AI/barcode data. */
export function macroCalories(n: Partial<Nutrients>): number | null {
  if (n.protein == null || n.carbohydrates == null || n.fat == null) return null;
  return n.protein * 4 + n.carbohydrates * 4 + n.fat * 9;
}
