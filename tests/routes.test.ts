/**
 * Route-level tests against an in-memory fake of the Mongoose models (no database needed).
 * They exercise the real handlers, validation, ownership scoping and calculation snapshots.
 */

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* eslint-disable @typescript-eslint/no-explicit-any */
const store = vi.hoisted(() => ({
  meals: [] as any[],
  foods: [] as any[],
  seq: 0,
  user: null as any,
}));

const hexId = () => (++store.seq).toString(16).padStart(24, "0");
const same = (a: any, b: any) => String(a) === String(b);

vi.mock("@/lib/db", () => ({ connectDb: async () => {} }));
vi.mock("@/lib/session", () => ({ getAuthUser: async () => store.user }));

vi.mock("@/models", async () => {
  const actual = await vi.importActual<typeof import("@/models")>("@/models");

  const chain = (rows: any[]) => {
    const c: any = {
      sort: () => c,
      limit: () => c,
      lean: async () => rows,
      then: undefined,
    };
    return c;
  };

  const mkDoc = (o: any) =>
    Object.assign(o, {
      save: async () => o,
      toObject: () =>
        Object.fromEntries(
          Object.entries(o).filter(([, v]) => typeof v !== "function")
        ),
    });

  const match = (d: any, f: any): boolean =>
    Object.entries(f).every(([k, v]) =>
      k === "$or"
        ? (v as any[]).some((c: any) => match(d, c))
        : v === null
          ? d[k] === null || d[k] === undefined
          : same(d[k], v)
    );

  return {
    ...actual,
    MealLog: {
      create: async (doc: any) => {
        const o = mkDoc({ _id: hexId(), ...doc });
        store.meals.push(o);
        return o;
      },
      findOne: async (f: any) =>
        store.meals.find((m) => match(m, f)) ?? null,
      find: (f: any) => chain(store.meals.filter((m) => match(m, f))),
      deleteOne: async (f: any) => {
        const i = store.meals.findIndex((m) => match(m, f));
        if (i >= 0) store.meals.splice(i, 1);
        return { deletedCount: i >= 0 ? 1 : 0 };
      },
    },
    Food: {
      findOne: (f: any) => ({
        lean: async () => store.foods.find((x) => match(x, f)) ?? null,
      }),
      findById: (id: any) => ({
        lean: async () => store.foods.find((x) => same(x._id, id)) ?? null,
      }),
    },
  };
});

import * as mealsRoute from "@/app/api/meals/route";
import * as mealRoute from "@/app/api/meals/[id]/route";
import * as totalsRoute from "@/app/api/meals/totals/route";
import { resetRateLimits } from "@/lib/rate-limit";

const A = {
  id: "aaaaaaaaaaaaaaaaaaaaaaaa",
  name: "A",
  email: "a@x.co",
  timezone: "UTC",
  units: "metric",
};

const B = { ...A, id: "bbbbbbbbbbbbbbbbbbbbbbbb", email: "b@x.co" };
const FOOD_ID = "f".repeat(24);

const req = (url: string, method = "GET", body?: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
    headers: { "content-type": "application/json" },
  });

const json = async (r: Response) => r.json();

const mealBody = (o: Record<string, unknown> = {}) => ({
  date: "2026-10-15",
  mealType: "lunch",
  quantity: 150,
  quantityUnit: "g",
  foodId: FOOD_ID,
  ...o,
});

beforeEach(() => {
  resetRateLimits();
  store.meals.length = 0;
  store.user = A;
  store.foods = [
    {
      _id: FOOD_ID,
      ownerId: null,
      name: "Chicken",
      brand: "",
      basis: "g",
      serving: null,
      densityGPerMl: null,
      source: "seed",
      caloriesPer100g: 120,
      proteinPer100g: 8,
      carbohydratesPer100g: null,
      fatPer100g: 2,
      fiberPer100g: null,
    },
  ];
});

describe("authentication on API routes", () => {
  it("returns 401 for user-specific operations when signed out", async () => {
    store.user = null;

    expect(
      (await mealsRoute.GET(req("/api/meals"), { params: {} })).status
    ).toBe(401);

    expect(
      (
        await mealsRoute.POST(
          req("/api/meals", "POST", mealBody()),
          { params: {} }
        )
      ).status
    ).toBe(401);

    expect(
      (
        await mealRoute.DELETE(req("/api/meals/x", "DELETE"), {
          params: { id: "a".repeat(24) },
        })
      ).status
    ).toBe(401);
  });
});

describe("meal entries", () => {
  it("creates an entry with a persisted nutrition snapshot (unknown carbs stay null)", async () => {
    const res = await mealsRoute.POST(
      req("/api/meals", "POST", mealBody()),
      { params: {} }
    );

    expect(res.status).toBe(201);

    const { meal } = (await json(res)).data;

    expect(meal).toMatchObject({
      name: "Chicken",
      calories: 180,
      protein: 12,
      carbohydrates: null,
      fat: 3,
    });
  });

  it("snapshot stays stable when the food record later changes", async () => {
    await mealsRoute.POST(req("/api/meals", "POST", mealBody()), {
      params: {},
    });

    store.foods[0].caloriesPer100g = 999;

    const t = (
      await json(
        await totalsRoute.GET(
          req("/api/meals/totals?date=2026-10-15"),
          { params: {} }
        )
      )
    ).data;

    expect(t.totals.calories).toBe(180);
  });

  it("edits quantity and recalculates; deletes and recalculates totals", async () => {
    const created = (
      await json(
        await mealsRoute.POST(req("/api/meals", "POST", mealBody()), {
          params: {},
        })
      )
    ).data.meal;

    await mealsRoute.POST(
      req("/api/meals", "POST", mealBody({ quantity: 100 })),
      { params: {} }
    );

    let t = (
      await json(
        await totalsRoute.GET(
          req("/api/meals/totals?date=2026-10-15"),
          { params: {} }
        )
      )
    ).data;

    expect(t.totals.calories).toBe(300);
    expect(t.entryCount).toBe(2);

    const patched = await mealRoute.PATCH(
      req(`/api/meals/${created.id}`, "PATCH", { quantity: 200 }),
      { params: { id: created.id } }
    );

    expect(patched.status).toBe(200);

    t = (
      await json(
        await totalsRoute.GET(
          req("/api/meals/totals?date=2026-10-15"),
          { params: {} }
        )
      )
    ).data;

    expect(t.totals.calories).toBe(360);
    expect(t.unknownCounts.carbohydrates).toBe(2);

    expect(
      (
        await mealRoute.DELETE(req(`/api/meals/${created.id}`, "DELETE"), {
          params: { id: created.id },
        })
      ).status
    ).toBe(200);

    t = (
      await json(
        await totalsRoute.GET(
          req("/api/meals/totals?date=2026-10-15"),
          { params: {} }
        )
      )
    ).data;

    expect(t.totals.calories).toBe(120);
    expect(t.entryCount).toBe(1);
  });

  it("daily totals respect date boundaries", async () => {
    await mealsRoute.POST(
      req("/api/meals", "POST", mealBody({ date: "2026-10-14" })),
      { params: {} }
    );

    await mealsRoute.POST(
      req("/api/meals", "POST", mealBody({ date: "2026-10-15" })),
      { params: {} }
    );

    const t14 = (
      await json(
        await totalsRoute.GET(
          req("/api/meals/totals?date=2026-10-14"),
          { params: {} }
        )
      )
    ).data;

    const t16 = (
      await json(
        await totalsRoute.GET(
          req("/api/meals/totals?date=2026-10-16"),
          { params: {} }
        )
      )
    ).data;

    expect(t14.totals.calories).toBe(180);
    expect(t16.totals.calories).toBe(0);
  });

  it("accepts AI estimates only as explicit estimate payloads and labels the source", async () => {
    const res = await mealsRoute.POST(
      req(
        "/api/meals",
        "POST",
        mealBody({
          foodId: undefined,
          estimate: {
            name: "Pasta (photo)",
            calories: 520,
            protein: 18,
            carbohydrates: 80,
            fat: 12,
            source: "ai-estimate",
          },
        })
      ),
      { params: {} }
    );

    expect(res.status).toBe(201);
    expect((await json(res)).data.meal).toMatchObject({
      source: "ai-estimate",
      calories: 520,
    });
  });

  it("rejects invalid input with 400 and safe messages", async () => {
    for (const bad of [
      mealBody({ quantity: -1 }),
      mealBody({ date: "nope" }),
      mealBody({ foodId: "123" }),
      mealBody({ quantityUnit: "cup" }),
    ]) {
      const res = await mealsRoute.POST(
        req("/api/meals", "POST", bad),
        { params: {} }
      );

      expect(res.status).toBe(400);
    }

    expect(
      (
        await mealsRoute.POST(
          req("/api/meals", "POST", mealBody({ foodId: "e".repeat(24) })),
          { params: {} }
        )
      ).status
    ).toBe(404);
  });
});

describe("cross-user access prevention", () => {
  it("user B cannot read, edit or delete user A's meal (404, record untouched)", async () => {
    const m = (
      await json(
        await mealsRoute.POST(req("/api/meals", "POST", mealBody()), {
          params: {},
        })
      )
    ).data.meal;

    store.user = B;

    expect(
      (
        await json(
          await mealsRoute.GET(req("/api/meals?date=2026-10-15"), {
            params: {},
          })
        )
      ).data.meals
    ).toHaveLength(0);

    expect(
      (
        await mealRoute.PATCH(
          req(`/api/meals/${m.id}`, "PATCH", { quantity: 1 }),
          { params: { id: m.id } }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await mealRoute.DELETE(req(`/api/meals/${m.id}`, "DELETE"), {
          params: { id: m.id },
        })
      ).status
    ).toBe(404);

    expect(store.meals).toHaveLength(1);
    expect(store.meals[0].quantity).toBe(150);
  });

  it("ignores a userId supplied by the browser", async () => {
    store.user = B;

    const res = await mealsRoute.POST(
      req("/api/meals", "POST", { ...mealBody(), userId: A.id }),
      { params: {} }
    );

    expect(res.status).toBe(201);
    expect(String(store.meals[0].userId)).toBe(B.id);
  });

  it("prevents users from logging another user's private custom food", async () => {
    store.foods.push({
      ...store.foods[0],
      _id: "c".repeat(24),
      ownerId: A.id,
      name: "Secret recipe",
    });

    store.user = B;

    const res = await mealsRoute.POST(
      req(
        "/api/meals",
        "POST",
        mealBody({ foodId: "c".repeat(24) })
      ),
      { params: {} }
    );

    expect(res.status).toBe(404);
  });
});