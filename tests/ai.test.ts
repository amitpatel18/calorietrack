import { describe, expect, it } from "vitest";
import { extractJson, parseRecognition, recognizeImage, sniffImageType, type VisionProvider } from "@/lib/ai";

const good = { foodName: "Grilled chicken", possibleAlternativeNames: ["Roast chicken"], estimatedQuantity: 150, estimatedUnit: "g", estimatedCalories: 250, estimatedProtein: 45, estimatedCarbohydrates: 0, estimatedFat: 6, confidence: 0.8, uncertaintyNotes: "Skin may add fat" };
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

describe("AI response validation", () => {
  it("accepts valid items and always flags them as estimates needing confirmation", () => {
    const r = parseRecognition({ items: [good] });
    expect(r.items).toHaveLength(1); expect(r.items[0]).toMatchObject({ needsConfirmation: true, isEstimate: true });
  });
  it("drops malformed items instead of inventing values", () => {
    const r = parseRecognition({ items: [good, { foodName: "x" }, { ...good, confidence: 1.7 }, { ...good, estimatedQuantity: -5 }] });
    expect(r.items).toHaveLength(1); expect(r.dropped).toBe(3);
  });
  it("adds a verification note for low-confidence items with no notes", () => {
    const r = parseRecognition({ items: [{ ...good, confidence: 0.3, uncertaintyNotes: "" }] });
    expect(r.items[0].uncertaintyNotes).toMatch(/verify/i);
  });
  it("rejects non-object output", () => { expect(() => parseRecognition({ nope: true })).toThrow(); expect(() => parseRecognition("text")).toThrow(); });
  it("extracts JSON from fenced or chatty output", () => {
    expect(extractJson('```json\n{"items":[]}\n```')).toEqual({ items: [] });
    expect(extractJson('Sure! {"items":[]} Hope this helps')).toEqual({ items: [] });
    expect(() => extractJson("no json here")).toThrow();
  });
  it("verifies image magic bytes", () => {
    expect(sniffImageType(jpeg)).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0]))).toBe("image/png");
    expect(sniffImageType(new TextEncoder().encode("<html>not an image</html>"))).toBeNull();
  });
});

describe("recognizeImage with a mocked provider (no network)", () => {
  const provider = (text: string): VisionProvider => ({ name: "mock", recognize: async () => text });
  it("returns validated items", async () => {
    const r = await recognizeImage(jpeg, provider(JSON.stringify({ items: [good], imageQualityNote: "ok" })));
    expect(r.items[0].foodName).toBe("Grilled chicken");
  });
  it("rejects non-images before calling the provider", async () => {
    await expect(recognizeImage(new TextEncoder().encode("hello world, not an image"), provider("{}"))).rejects.toThrow("UNSUPPORTED_IMAGE");
  });
  it("surfaces unparseable model output as an error", async () => { await expect(recognizeImage(jpeg, provider("I can't tell"))).rejects.toThrow(); });
  it("aborts on timeout", async () => {
    const slow: VisionProvider = { name: "slow", recognize: (_i, signal) => new Promise((_res, rej) => signal.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })))) };
    await expect(recognizeImage(jpeg, slow, 20)).rejects.toMatchObject({ name: "AbortError" });
  });
});
