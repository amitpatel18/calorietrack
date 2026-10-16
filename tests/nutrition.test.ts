import { describe, expect, it } from "vitest";
import { calculateNutrition, NutritionError, roundGrams, roundCalories, sumNutrients, toBasisAmount, macroCalories, type FoodForCalc } from "@/lib/nutrition";

const chicken: FoodForCalc = { basis: "g", per100: { calories: 120, protein: 8, carbohydrates: 0, fat: 2, fiber: null }, serving: { size: 120, unit: "g", label: "1 breast" } };
const milk: FoodForCalc = { basis: "ml", per100: { calories: 50, protein: 3.3, carbohydrates: 4.8, fat: 2, fiber: 0 }, serving: { size: 244, unit: "ml" }, densityGPerMl: 1.03 };

describe("calculateNutrition", () => {
  it("matches the spec example: 120 kcal / 8 g protein per 100 g × 150 g = 180 kcal / 12 g", () => {
    const n = calculateNutrition(chicken, 150, "g");
    expect(n.calories).toBeCloseTo(180); expect(n.protein).toBeCloseTo(12);
  });
  it("supports decimal quantities", () => { expect(calculateNutrition(chicken, 62.5, "g").calories).toBeCloseTo(75); });
  it("scales for several serving sizes", () => {
    for (const [g, kcal] of [[50, 60], [100, 120], [250, 300], [1, 1.2]] as const) expect(calculateNutrition(chicken, g, "g").calories).toBeCloseTo(kcal);
  });
  it("keeps unknown nutrients as null instead of zero", () => { expect(calculateNutrition(chicken, 100, "g").fiber).toBeNull(); });
  it("converts ounces and pounds", () => {
    expect(toBasisAmount(chicken, 1, "oz")).toBeCloseTo(28.3495, 3);
    expect(toBasisAmount(chicken, 1, "lb")).toBeCloseTo(453.592, 2);
  });
  it("converts servings only when a serving size is defined", () => {
    expect(calculateNutrition(chicken, 2, "serving").calories).toBeCloseTo(288);
    expect(() => calculateNutrition({ ...chicken, serving: null }, 1, "serving")).toThrow(NutritionError);
  });
  it("refuses unreliable mass/volume conversions but allows them with a density", () => {
    expect(() => toBasisAmount(chicken, 1, "cup")).toThrow(NutritionError);
    expect(toBasisAmount({ ...chicken, densityGPerMl: 0.5 }, 100, "ml")).toBeCloseTo(50);
    expect(toBasisAmount(milk, 1, "cup")).toBeCloseTo(240);
    expect(toBasisAmount(milk, 100, "g")).toBeCloseTo(100 / 1.03);
  });
  it("rejects invalid quantities", () => {
    for (const q of [0, -5, NaN, Infinity, 1e9]) expect(() => calculateNutrition(chicken, q, "g")).toThrow(NutritionError);
  });
});

describe("sumNutrients", () => {
  it("sums known values and counts unknowns separately (no double counting, no silent zeros)", () => {
    const { totals, unknownCounts } = sumNutrients([
      { calories: 100, protein: 10, carbohydrates: null, fat: 1, fiber: null },
      { calories: 50.5, protein: null, carbohydrates: 5, fat: 2, fiber: 1 },
    ]);
    expect(totals.calories).toBeCloseTo(150.5); expect(totals.protein).toBe(10); expect(totals.carbohydrates).toBe(5);
    expect(unknownCounts.protein).toBe(1); expect(unknownCounts.carbohydrates).toBe(1); expect(unknownCounts.calories).toBe(0);
  });
  it("returns zeros for an empty day", () => { expect(sumNutrients([]).totals.calories).toBe(0); });
});

describe("rounding & sanity helpers", () => {
  it("rounds consistently", () => { expect(roundCalories(180.49)).toBe(180); expect(roundGrams(12.34)).toBe(12.3); expect(roundGrams(12.36)).toBe(12.4); });
  it("computes macro-implied calories only when all macros are known", () => {
    expect(macroCalories({ protein: 10, carbohydrates: 10, fat: 10 })).toBe(170);
    expect(macroCalories({ protein: 10, carbohydrates: null, fat: 10 })).toBeNull();
  });
});
