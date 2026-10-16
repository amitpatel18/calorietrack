import { describe, expect, it } from "vitest";
import {
  foodCreateSchema,
  goalSchema,
  mealCreateSchema,
  signUpSchema,
  barcodeSchema,
  weightSchema,
} from "@/lib/validators";

const id = "a".repeat(24);

describe("validators", () => {
  it("custom food: requires calories, allows unknown macros as null", () => {
    expect(
      foodCreateSchema.safeParse({
        name: "Bar",
        caloriesPer100g: 400,
      }).success
    ).toBe(true);

    expect(foodCreateSchema.safeParse({ name: "Bar" }).success).toBe(false);

    expect(
      foodCreateSchema.safeParse({
        name: "Bar",
        caloriesPer100g: -1,
      }).success
    ).toBe(false);

    expect(
      foodCreateSchema.safeParse({
        name: "Bar",
        caloriesPer100g: 1,
        proteinPer100g: null,
      }).success
    ).toBe(true);
  });

  it("meal create: exactly one of foodId or estimate", () => {
    const base = {
      date: "2026-10-15",
      mealType: "lunch",
      quantity: 100,
      quantityUnit: "g",
    };

    expect(
      mealCreateSchema.safeParse({ ...base, foodId: id }).success
    ).toBe(true);

    expect(mealCreateSchema.safeParse(base).success).toBe(false);

    expect(
      mealCreateSchema.safeParse({
        ...base,
        foodId: id,
        estimate: { name: "x", source: "ai-estimate" },
      }).success
    ).toBe(false);

    expect(
      mealCreateSchema.safeParse({
        ...base,
        estimate: {
          name: "x",
          calories: 100,
          source: "ai-estimate",
        },
      }).success
    ).toBe(true);

    expect(
      mealCreateSchema.safeParse({
        ...base,
        foodId: id,
        date: "2026-13-40",
      }).success
    ).toBe(false);

    expect(
      mealCreateSchema.safeParse({
        ...base,
        foodId: id,
        quantity: 0,
      }).success
    ).toBe(false);

    expect(
      mealCreateSchema.safeParse({
        ...base,
        foodId: id,
        quantityUnit: "bushel",
      }).success
    ).toBe(false);
  });

  it("goals: bounds and goal type", () => {
    expect(
      goalSchema.safeParse({
        calorieTarget: 2200,
        proteinTarget: 140,
        goalType: "fat_loss",
      }).success
    ).toBe(true);

    expect(
      goalSchema.safeParse({
        calorieTarget: 100,
        proteinTarget: 140,
        goalType: "fat_loss",
      }).success
    ).toBe(false);

    expect(
      goalSchema.safeParse({
        calorieTarget: 2200,
        proteinTarget: 140,
        goalType: "bulk",
      }).success
    ).toBe(false);
  });

  it("sign up normalises email and enforces password length", () => {
    const result = signUpSchema.parse({
      name: " Ana ",
      email: " ANA@Example.com ",
      password: "longenough",
    });

    expect(result.email).toBe("ana@example.com");
    expect(result.name).toBe("Ana");

    expect(
      signUpSchema.safeParse({
        name: "A",
        email: "a@b.co",
        password: "short",
      }).success
    ).toBe(false);

    expect(
      signUpSchema.safeParse({
        name: "A",
        email: "a@b.co",
        password: "longenough",
        timezone: "Nope/Zone",
      }).success
    ).toBe(false);
  });

  it("barcodes and weights", () => {
    expect(barcodeSchema.safeParse("5449000000996").success).toBe(true);

    for (const barcode of [
      "123",
      "abc12345",
      "123456789012345",
    ]) {
      expect(barcodeSchema.safeParse(barcode).success).toBe(false);
    }

    expect(
      weightSchema.safeParse({
        date: "2026-10-15",
        weight: 70,
        unit: "kg",
      }).success
    ).toBe(true);

    expect(
      weightSchema.safeParse({
        date: "2026-10-15",
        weight: 5,
        unit: "kg",
      }).success
    ).toBe(false);
  });
});