import { calculateNutrition, type FoodForCalc } from "./nutrition";

export interface RecoFood extends FoodForCalc { id: string; name: string; category: string }
export interface Remaining { calories: number; protein: number; carbohydrates: number | null; fat: number | null }
export interface Suggestion { foodId: string; name: string; grams: number; calories: number; protein: number; reason: string }

/**
 * Rule-based suggestions: pick foods that best help close the remaining protein/calorie gap,
 * sized to roughly a third of the remaining calories. Transparent and deterministic — not AI.
 */
export function recommendMeals(foods: RecoFood[], remaining: Remaining, limit = 5): Suggestion[] {
  if (remaining.calories < 80) return [];
  const target = Math.min(Math.max(remaining.calories / 3, 120), 700);
  const out: Array<Suggestion & { score: number }> = [];
  for (const f of foods) {
    if (f.basis !== "g") continue;
    const cal = f.per100.calories, pro = f.per100.protein;
    if (cal == null || cal <= 0 || pro == null) continue; // skip foods with unknown key data
    const grams = Math.max(30, Math.min(400, Math.round(((target / cal) * 100) / 10) * 10));
    const n = calculateNutrition(f, grams, "g");
    if (n.calories == null || n.protein == null || n.calories > remaining.calories) continue;
    const proteinFit = remaining.protein > 0 ? Math.min(n.protein / (remaining.protein / 3), 1.5) : 0;
    const density = n.protein / Math.max(n.calories, 1);
    const score = proteinFit * 2 + density * 10;
    out.push({
      foodId: f.id, name: f.name, grams, calories: Math.round(n.calories), protein: Math.round(n.protein * 10) / 10, score,
      reason: remaining.protein > 10 ? `${Math.round(n.protein)} g protein toward your remaining ${Math.round(remaining.protein)} g` : "Fits within your remaining calories",
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map(({ score: _s, ...rest }) => rest);
}
