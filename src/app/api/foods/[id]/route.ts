import { authed, ok, oid, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Food, MealLog, serializeFood } from "@/models";
import { foodVisibleTo } from "@/lib/meal-service";

export const GET = authed<{ id: string }>(async ({ user, params }) => {
  await connectDb();
  const f = await Food.findOne({ _id: oid(params.id), ...foodVisibleTo(user.id) }).lean();
  if (!f) throw new ApiError(404, "Food not found.", "not_found");
  return ok({ food: serializeFood(f) });
});

// Users can only delete their own custom foods. Meal logs keep their snapshots, so history is unaffected.
export const DELETE = authed<{ id: string }>(async ({ user, params }) => {
  await connectDb();
  const f = await Food.findOneAndDelete({ _id: oid(params.id), ownerId: user.id });
  if (!f) throw new ApiError(404, "Food not found.", "not_found");
  await MealLog.updateMany({ userId: user.id, foodId: f._id }, { $set: { foodId: null } });
  return ok({ deleted: true });
});
