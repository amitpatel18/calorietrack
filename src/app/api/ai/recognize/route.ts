import { authed, ok, ApiError } from "@/lib/api";
import { AiUnavailableError, getProvider, MAX_IMAGE_BYTES, recognizeImage } from "@/lib/ai";

export const maxDuration = 60;

// Does NOT write to the meal log: the client must show the review screen and POST /api/meals after confirmation.
export const POST = authed(async ({ req }) => {
  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data")) throw new ApiError(415, "Send the photo as multipart/form-data with a 'image' field.", "bad_content_type");
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_IMAGE_BYTES + 100_000) throw new ApiError(413, "Image is too large (max 5 MB).", "too_large");

  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File)) throw new ApiError(400, "Missing image file.", "missing_image");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new ApiError(415, "Only JPEG, PNG or WebP images are supported.", "bad_image_type");
  if (file.size > MAX_IMAGE_BYTES) throw new ApiError(413, "Image is too large (max 5 MB).", "too_large");

  let provider;
  try { provider = getProvider(); } catch (e) {
    if (e instanceof AiUnavailableError) throw new ApiError(503, e.message, "ai_unavailable");
    throw e;
  }
  try {
    const result = await recognizeImage(new Uint8Array(await file.arrayBuffer()), provider);
    return ok({ ...result, provider: provider.name, disclaimer: "AI estimates from a photo. Portion sizes and calories are approximate — please review and edit before saving." });
  } catch (e) {
    if (e instanceof Error && e.message === "UNSUPPORTED_IMAGE") throw new ApiError(415, "That file doesn't look like a valid JPEG, PNG or WebP image.", "bad_image_type");
    if (e instanceof Error && e.name === "AbortError") throw new ApiError(504, "The recognition service timed out. Please try again.", "ai_timeout");
    throw new ApiError(502, "Couldn't analyse that photo. Try a clearer photo or enter the food manually.", "ai_failed");
  }
}, { rate: { name: "ai", limit: 10, windowMs: 60 * 60 * 1000 } });
