import { NUTRIENT_KEYS, type Nutrients } from "./nutrition";

export interface OffProduct {
  code?: string;
  product_name?: string;
  generic_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  categories_tags?: string[];
  nutriments?: Record<string, number | string | undefined>;
}

export interface NormalizedProduct {
  barcode: string;
  name: string;
  brand: string;
  category: string;
  basis: "g" | "ml";
  serving: { size: number; unit: "g" | "ml"; label: string } | null;
  per100: Nutrients;
  missing: string[];
  source: "openfoodfacts";
}

function num(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Normalise an Open Food Facts product into our per-100 nutrition shape. Unknown values stay null. */
export function normalizeOffProduct(barcode: string, p: OffProduct): NormalizedProduct | null {
  const name = (p.product_name || p.generic_name || "").trim();
  if (!name) return null;
  const n = p.nutriments ?? {};
  let calories = num(n["energy-kcal_100g"]);
  if (calories === null) {
    const kj = num(n["energy_100g"]) ?? num(n["energy-kj_100g"]);
    if (kj !== null) calories = Math.round((kj / 4.184) * 10) / 10;
  }
  const per100: Nutrients = {
    calories,
    protein: num(n["proteins_100g"]),
    carbohydrates: num(n["carbohydrates_100g"]),
    fat: num(n["fat_100g"]),
    fiber: num(n["fiber_100g"]),
  };
  const labels: Record<string, string> = { calories: "calories", protein: "protein", carbohydrates: "carbohydrates", fat: "fat", fiber: "fiber" };
  const missing = NUTRIENT_KEYS.filter((k) => per100[k] === null && k !== "fiber").map((k) => labels[k]);

  const sizeStr = p.serving_size ?? "";
  const sq = num(p.serving_quantity);
  const unit: "g" | "ml" = /\bm?l\b|ml|cl|fl/i.test(sizeStr) && !/\bg\b/i.test(sizeStr) ? "ml" : "g";
  const serving = sq && sq > 0 ? { size: sq, unit, label: sizeStr || `${sq} ${unit}` } : null;

  const cat = (p.categories_tags?.[p.categories_tags.length - 1] ?? "").replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
  return { barcode, name, brand: (p.brands ?? "").split(",")[0].trim(), category: cat, basis: unit, serving, per100, missing, source: "openfoodfacts" };
}
