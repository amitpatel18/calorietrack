import { authed, ok, oid, readJson, ApiError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { WeightLog } from "@/models";
import { weightUpdateSchema } from "@/lib/validators";

export const PATCH = authed<{ id: string }>(async ({ req, user, params }) => {
  const b = weightUpdateSchema.parse(await readJson(req));
  await connectDb();
  const w = await WeightLog.findOneAndUpdate({ _id: oid(params.id), userId: user.id }, { $set: b }, { new: true }).lean();
  if (!w) throw new ApiError(404, "Weight entry not found.", "not_found");
  return ok({ log: { id: String(w._id), date: w.date, weight: w.weight, unit: w.unit } });
});

export const DELETE = authed<{ id: string }>(async ({ user, params }) => {
  await connectDb();
  const r = await WeightLog.deleteOne({ _id: oid(params.id), userId: user.id });
  if (r.deletedCount === 0) throw new ApiError(404, "Weight entry not found.", "not_found");
  return ok({ deleted: true });
});
