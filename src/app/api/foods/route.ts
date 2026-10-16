import { Types } from "mongoose";
import { authed, ok, readJson, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Food, serializeFood } from "@/models";
import { foodVisibleTo } from "@/lib/meal-service";
import { foodCreateSchema } from "@/lib/validators";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const GET = authed(async ({ req, user }) => {
  await connectDb();
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  const mine = req.nextUrl.searchParams.get("mine") === "1";
  const filter: Record<string, unknown> = mine ? { ownerId: new Types.ObjectId(user.id) } : { ...foodVisibleTo(user.id) };
  if (q) filter.$and = [{ $or: [{ name: { $regex: esc(q), $options: "i" } }, { brand: { $regex: esc(q), $options: "i" } }] }];
  const foods = await Food.find(filter).sort({ ownerId: -1, name: 1 }).limit(25).lean();
  return ok({ foods: foods.map(serializeFood) });
});

export const POST = authed(async ({ req, user }) => {
  const b = foodCreateSchema.parse(await readJson(req));
  await connectDb();
  const dup = b.barcode ? await Food.exists({ ownerId: user.id, barcode: b.barcode }) : null;
  if (dup) throw new ApiError(409, "You already have a custom food with this barcode.", "duplicate_barcode");
  const f = await Food.create({
    ownerId: new Types.ObjectId(user.id), name: b.name, brand: b.brand, category: b.category, basis: b.basis, serving: b.serving ?? null,
    caloriesPer100g: b.caloriesPer100g, proteinPer100g: b.proteinPer100g ?? null, carbohydratesPer100g: b.carbohydratesPer100g ?? null,
    fatPer100g: b.fatPer100g ?? null, fiberPer100g: b.fiberPer100g ?? null, barcode: b.barcode, cookedState: b.cookedState, source: "custom", verified: false,
  });
  return ok({ food: serializeFood(f.toObject()) }, 201);
}, { rate: { name: "food-create", limit: 60, windowMs: 60_000 } });
