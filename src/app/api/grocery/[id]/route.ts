import { authed, ok, oid, readJson, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { GroceryItem } from "@/models";
import { groceryUpdateSchema } from "@/lib/validators";

export const PATCH = authed<{ id: string }>(async ({ req, user, params }) => {
  const b = groceryUpdateSchema.parse(await readJson(req));
  await connectDb();
  const g = await GroceryItem.findOneAndUpdate({ _id: oid(params.id), userId: user.id }, { $set: b }, { new: true }).lean();
  if (!g) throw new ApiError(404, "Item not found.", "not_found");
  return ok({ item: { id: String(g._id), name: g.name, quantity: g.quantity, checked: g.checked } });
});

export const DELETE = authed<{ id: string }>(async ({ user, params }) => {
  await connectDb();
  const r = await GroceryItem.deleteOne({ _id: oid(params.id), userId: user.id });
  if (r.deletedCount === 0) throw new ApiError(404, "Item not found.", "not_found");
  return ok({ deleted: true });
});
