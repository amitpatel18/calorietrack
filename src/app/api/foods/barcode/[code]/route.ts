import { authed, ok, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Food, serializeFood } from "@/models";
import { barcodeSchema } from "@/lib/validators";
import { normalizeOffProduct, type OffProduct } from "@/lib/barcode";

const STALE_MS = 30 * 24 * 60 * 60 * 1000;

export const GET = authed<{ code: string }>(async ({ user, params }) => {
  const parsed = barcodeSchema.safeParse(params.code);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message, "invalid_barcode");
  const code = parsed.data;
  await connectDb();

  // 1) The user's own custom food for this barcode always wins.
  const own = await Food.findOne({ ownerId: user.id, barcode: code }).lean();
  if (own) return ok({ found: true, food: serializeFood(own), missing: [], source: "your custom foods", cached: true });

  // 2) Shared cache of public product lookups, refreshed when stale.
  const cached = await Food.findOne({ ownerId: null, barcode: code, source: "openfoodfacts" }).lean();
  const fresh = cached?.lastFetchedAt && Date.now() - cached.lastFetchedAt.getTime() < STALE_MS;
  const missingOf = (f: NonNullable<typeof cached>) => ([["calories", f.caloriesPer100g], ["protein", f.proteinPer100g], ["carbohydrates", f.carbohydratesPer100g], ["fat", f.fatPer100g]] as const).filter(([, v]) => v === null).map(([k]) => k);
  if (cached && fresh) return ok({ found: true, food: serializeFood(cached), missing: missingOf(cached), source: "Open Food Facts", cached: true });

  // 3) Live lookup.
  let product: OffProduct | undefined;
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,generic_name,brands,serving_size,serving_quantity,nutriments,categories_tags`, {
      headers: { "User-Agent": process.env.OFF_USER_AGENT || "CalorieTrack/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) product = undefined;
    else if (!res.ok) throw new Error(`HTTP ${res.status}`);
    else { const j = (await res.json()) as { status?: number; product?: OffProduct }; product = j.status === 1 ? j.product : undefined; }
  } catch {
    // Serve stale cache rather than failing hard; otherwise report an honest provider error.
    if (cached) return ok({ found: true, food: serializeFood(cached), missing: missingOf(cached), source: "Open Food Facts (cached, may be outdated)", cached: true, stale: true });
    throw new ApiError(502, "The product database is unavailable right now. Try again, or enter the food manually.", "provider_unavailable");
  }

  const n = product ? normalizeOffProduct(code, product) : null;
  if (!n) return ok({ found: false, barcode: code, message: "No usable product data was found for this barcode. You can create a custom food." });

  const doc = await Food.findOneAndUpdate(
    { ownerId: null, barcode: code },
    { $set: { name: n.name, brand: n.brand, category: n.category, basis: n.basis, serving: n.serving, caloriesPer100g: n.per100.calories, proteinPer100g: n.per100.protein,
        carbohydratesPer100g: n.per100.carbohydrates, fatPer100g: n.per100.fat, fiberPer100g: n.per100.fiber, source: "openfoodfacts", verified: false, lastFetchedAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  return ok({ found: true, food: serializeFood(doc!), missing: n.missing, source: "Open Food Facts", cached: false });
}, { rate: { name: "barcode", limit: 40, windowMs: 60_000 } });
