import { describe, expect, it } from "vitest";
import { normalizeOffProduct } from "@/lib/barcode";

describe("Open Food Facts normalisation", () => {
  it("normalises a complete product", () => {
    const p = normalizeOffProduct("5449000000996", { product_name: "Cola", brands: "Brand A, Brand B", serving_size: "330 ml", serving_quantity: 330,
      nutriments: { "energy-kcal_100g": 42, proteins_100g: 0, carbohydrates_100g: 10.6, fat_100g: 0, fiber_100g: 0 }, categories_tags: ["en:beverages", "en:sodas"] });
    expect(p).toMatchObject({ name: "Cola", brand: "Brand A", basis: "ml", missing: [] });
    expect(p!.per100.calories).toBe(42); expect(p!.serving).toEqual({ size: 330, unit: "ml", label: "330 ml" }); expect(p!.category).toBe("sodas");
  });
  it("reports missing nutrition explicitly and keeps unknowns null (not zero)", () => {
    const p = normalizeOffProduct("12345678", { product_name: "Mystery snack", nutriments: { "energy-kcal_100g": 500 } })!;
    expect(p.per100.protein).toBeNull(); expect(p.per100.fat).toBeNull();
    expect(p.missing).toEqual(["protein", "carbohydrates", "fat"]);
  });
  it("converts kJ to kcal when kcal is absent", () => {
    const p = normalizeOffProduct("12345678", { product_name: "X", nutriments: { energy_100g: 418.4 } })!;
    expect(p.per100.calories).toBeCloseTo(100, 0);
  });
  it("returns null when the product has no usable name", () => { expect(normalizeOffProduct("12345678", { nutriments: {} })).toBeNull(); });
  it("ignores invalid numeric values", () => {
    const p = normalizeOffProduct("12345678", { product_name: "X", nutriments: { "energy-kcal_100g": "abc", proteins_100g: -3 } })!;
    expect(p.per100.calories).toBeNull(); expect(p.per100.protein).toBeNull();
  });
});
