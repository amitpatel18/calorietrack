import { Types } from "mongoose";
import { authed, ok, readJson, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { GroceryItem } from "@/models";
import { groceryCreateSchema } from "@/lib/validators";

const ser = (g: { _id: Types.ObjectId; name: string; quantity: string; checked: boolean }) => ({ id: String(g._id), name: g.name, quantity: g.quantity, checked: g.checked });

export const GET = authed(async ({ user }) => {
  await connectDb();
  const items = await GroceryItem.find({ userId: user.id }).sort({ checked: 1, createdAt: -1 }).limit(300).lean();
  return ok({ items: items.map(ser) });
});

export const POST = authed(async ({ req, user }) => {
  const b = groceryCreateSchema.parse(await readJson(req));
  await connectDb();
  if ((await GroceryItem.countDocuments({ userId: user.id })) >= 300) throw new ApiError(400, "Grocery list is full (300 items).", "limit");
  const g = await GroceryItem.create({ userId: new Types.ObjectId(user.id), ...b });
  return ok({ item: ser(g.toObject()) }, 201);
});
