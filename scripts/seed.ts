/** Seeds shared public foods (per 100 g/ml). Values are approximate generic references (USDA-style). Run: npm run seed */
import mongoose from "mongoose";
import { Food } from "../src/models";

// name, category, kcal, protein, carbs, fat, fiber, serving size (g/ml), serving label, basis, density(g/ml)
const rows: Array<[string, string, number, number, number, number, number, number, string, "g" | "ml", number?]> = [
  ["Chicken breast, cooked", "Protein", 165, 31, 0, 3.6, 0, 120, "1 small breast", "g"],
  ["Chicken breast, raw", "Protein", 120, 22.5, 0, 2.6, 0, 120, "1 small breast", "g"],
  ["Salmon, cooked", "Protein", 206, 22, 0, 12, 0, 120, "1 fillet", "g"],
  ["Egg, whole, boiled", "Protein", 155, 12.6, 1.1, 10.6, 0, 50, "1 large egg", "g"],
  ["Lean ground beef, cooked", "Protein", 250, 26, 0, 15, 0, 100, "100 g", "g"],
  ["Tofu, firm", "Protein", 144, 17, 3, 9, 2.3, 100, "100 g", "g"],
  ["Lentils, cooked", "Legumes", 116, 9, 20, 0.4, 7.9, 200, "1 cup", "g"],
  ["Chickpeas, cooked", "Legumes", 164, 8.9, 27.4, 2.6, 7.6, 164, "1 cup", "g"],
  ["Black beans, cooked", "Legumes", 132, 8.9, 23.7, 0.5, 8.7, 172, "1 cup", "g"],
  ["Greek yogurt, plain, nonfat", "Dairy", 59, 10.2, 3.6, 0.4, 0, 170, "1 container", "g"],
  ["Cottage cheese, low fat", "Dairy", 81, 10.4, 4.3, 2.3, 0, 113, "1/2 cup", "g"],
  ["Cheddar cheese", "Dairy", 403, 24.9, 1.3, 33.1, 0, 28, "1 slice", "g"],
  ["Milk, 2%", "Dairy", 50, 3.3, 4.8, 2, 0, 244, "1 cup", "ml", 1.03],
  ["Almond milk, unsweetened", "Dairy alternative", 15, 0.6, 0.6, 1.2, 0.2, 240, "1 cup", "ml", 1.0],
  ["White rice, cooked", "Grains", 130, 2.7, 28.2, 0.3, 0.4, 158, "1 cup", "g"],
  ["Brown rice, cooked", "Grains", 123, 2.7, 25.6, 1, 1.6, 195, "1 cup", "g"],
  ["Rolled oats, dry", "Grains", 379, 13.2, 67.7, 6.5, 10.1, 40, "1/2 cup", "g"],
  ["Whole wheat bread", "Grains", 252, 12.5, 42.7, 3.5, 6, 32, "1 slice", "g"],
  ["Pasta, cooked", "Grains", 158, 5.8, 30.9, 0.9, 1.8, 140, "1 cup", "g"],
  ["Quinoa, cooked", "Grains", 120, 4.4, 21.3, 1.9, 2.8, 185, "1 cup", "g"],
  ["Potato, baked", "Vegetables", 93, 2.5, 21.2, 0.1, 2.2, 173, "1 medium", "g"],
  ["Sweet potato, baked", "Vegetables", 90, 2, 20.7, 0.2, 3.3, 130, "1 medium", "g"],
  ["Broccoli, cooked", "Vegetables", 35, 2.4, 7.2, 0.4, 3.3, 156, "1 cup", "g"],
  ["Spinach, raw", "Vegetables", 23, 2.9, 3.6, 0.4, 2.2, 30, "1 cup", "g"],
  ["Carrot, raw", "Vegetables", 41, 0.9, 9.6, 0.2, 2.8, 61, "1 medium", "g"],
  ["Tomato, raw", "Vegetables", 18, 0.9, 3.9, 0.2, 1.2, 123, "1 medium", "g"],
  ["Cucumber, raw", "Vegetables", 15, 0.7, 3.6, 0.1, 0.5, 100, "100 g", "g"],
  ["Banana", "Fruit", 89, 1.1, 22.8, 0.3, 2.6, 118, "1 medium", "g"],
  ["Apple", "Fruit", 52, 0.3, 13.8, 0.2, 2.4, 182, "1 medium", "g"],
  ["Orange", "Fruit", 47, 0.9, 11.8, 0.1, 2.4, 131, "1 medium", "g"],
  ["Blueberries", "Fruit", 57, 0.7, 14.5, 0.3, 2.4, 148, "1 cup", "g"],
  ["Avocado", "Fruit", 160, 2, 8.5, 14.7, 6.7, 150, "1 medium", "g"],
  ["Almonds", "Nuts & seeds", 579, 21.2, 21.6, 49.9, 12.5, 28, "1 oz", "g"],
  ["Peanut butter", "Nuts & seeds", 588, 25, 20, 50, 6, 32, "2 tbsp", "g"],
  ["Olive oil", "Fats & oils", 884, 0, 0, 100, 0, 13.5, "1 tbsp", "g"],
  ["Whey protein powder", "Supplements", 400, 80, 8, 6, 0, 30, "1 scoop", "g"],
  ["Dark chocolate (70%)", "Snacks", 598, 7.8, 45.9, 42.6, 10.9, 28, "1 oz", "g"],
  ["Hummus", "Snacks", 166, 7.9, 14.3, 9.6, 6, 30, "2 tbsp", "g"],
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);
  let created = 0;
  for (const [name, category, cal, p, c, f, fib, size, label, basis, density] of rows) {
    const r = await Food.updateOne({ ownerId: null, name, source: "seed" }, { $setOnInsert: {
      ownerId: null, name, brand: "", category, basis, serving: { size, unit: basis, label }, caloriesPer100g: cal, proteinPer100g: p, carbohydratesPer100g: c,
      fatPer100g: f, fiberPer100g: fib, densityGPerMl: density ?? null, cookedState: /cooked/i.test(name) ? "cooked" : /raw/i.test(name) ? "raw" : "na", source: "seed", verified: true } }, { upsert: true });
    if (r.upsertedCount) created++;
  }
  console.log(`Seed complete: ${created} new foods (${rows.length - created} already present).`);
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
