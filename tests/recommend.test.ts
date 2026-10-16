import { describe, expect, it } from "vitest";
import { recommendMeals, type RecoFood } from "@/lib/recommend";

const food = (id: string, cal: number | null, p: number | null, basis: "g" | "ml" = "g"): RecoFood => ({ id, name: id, category: "", basis, per100: { calories: cal, protein: p, carbohydrates: 0, fat: 0, fiber: null } });
describe("recommendMeals", () => {
  const remaining = { calories: 900, protein: 90, carbohydrates: null, fat: null };
  it("prefers protein-dense foods when protein is still needed", () => {
    const s = recommendMeals([food("candy", 400, 0), food("chicken", 165, 31), food("rice", 130, 3)], remaining);
    expect(s[0].foodId).toBe("chicken");
  });
  it("skips foods with unknown calories/protein and non-gram foods", () => {
    expect(recommendMeals([food("mystery", null, 5), food("unk", 100, null), food("juice", 40, 0, "ml")], remaining)).toEqual([]);
  });
  it("never suggests a portion exceeding remaining calories, and nothing when nearly at target", () => {
    for (const s of recommendMeals([food("oil", 884, 0)], { ...remaining, calories: 200 })) expect(s.calories).toBeLessThanOrEqual(200);
    expect(recommendMeals([food("chicken", 165, 31)], { ...remaining, calories: 30 })).toEqual([]);
  });
});
