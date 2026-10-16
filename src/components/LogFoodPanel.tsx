"use client";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { calculateNutrition, NutritionError, type QuantityUnit } from "@/lib/nutrition";
import { MEAL_TYPES, type FoodDTO, type MealType } from "@/lib/types";
import { Button, Field, Input, Select, fmt, ErrorBox, Notice } from "./ui";
import { useApp } from "./AppShell";

function defaultMeal(): MealType { const h = new Date().getHours(); return h < 10 ? "breakfast" : h < 15 ? "lunch" : h < 21 ? "dinner" : "snack"; }

export function LogFoodPanel({ food, date, source, onLogged, onCancel }: { food: FoodDTO; date: string; source?: "barcode" | "database"; onLogged: () => void; onCancel?: () => void }) {
  const { toast } = useApp();
  const unitOptions = useMemo<QuantityUnit[]>(() => {
    const base: QuantityUnit[] = food.basis === "g" ? ["g", "oz"] : ["ml", "cup", "tbsp", "tsp"];
    return food.serving ? ["serving", ...base] : base;
  }, [food]);
  const [unit, setUnit] = useState<QuantityUnit>(unitOptions[0]);
  const [qty, setQty] = useState<string>(unitOptions[0] === "serving" ? "1" : "100");
  const [meal, setMeal] = useState<MealType>(defaultMeal());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = Number(qty);
  const preview = useMemo(() => {
    if (!Number.isFinite(q) || q <= 0) return { err: "Enter a quantity greater than 0." } as const;
    try { return { n: calculateNutrition({ basis: food.basis, per100: food.per100, serving: food.serving }, q, unit) } as const; }
    catch (e) { return { err: e instanceof NutritionError ? e.message : "Invalid quantity." } as const; }
  }, [food, q, unit]);

  async function save() {
    setBusy(true); setError(null);
    try {
      await api("/api/meals", { method: "POST", json: { date, mealType: meal, quantity: q, quantityUnit: unit, foodId: food.id, source } });
      toast(`Added ${food.name} to ${meal}`); onLogged(); // success only after the server confirmed
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't save."); } finally { setBusy(false); }
  }
  const missing = (["calories", "protein", "carbohydrates", "fat"] as const).filter((k) => food.per100[k] === null);

  return (
    <div className="space-y-3">
      <div>
        <p className="font-medium">{food.name}</p>
        <p className="text-xs text-ink-500">{[food.brand, food.category, food.cookedState !== "na" ? food.cookedState : ""].filter(Boolean).join(" · ")}{food.serving?.label ? ` · serving: ${food.serving.label}` : ""}</p>
      </div>
      {missing.length > 0 && <Notice tone="warn">Nutrition data is missing for: {missing.join(", ")}. These values will show as “—” and won’t be counted in your totals.</Notice>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Quantity" htmlFor="qty"><Input id="qty" inputMode="decimal" type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="Unit" htmlFor="unit"><Select id="unit" value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)}>{unitOptions.map((u) => <option key={u}>{u}</option>)}</Select></Field>
        <Field label="Meal" htmlFor="meal"><Select id="meal" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>{MEAL_TYPES.map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}</Select></Field>
      </div>
      <div className="grid grid-cols-4 gap-2 rounded-lg bg-ink-50 p-3 text-center text-sm" aria-live="polite">
        {"n" in preview && preview.n ? (<>
          <div><div className="text-lg font-semibold">{fmt.kcal(preview.n.calories)}</div><div className="text-xs text-ink-500">kcal</div></div>
          <div><div className="font-semibold">{fmt.g(preview.n.protein)}</div><div className="text-xs text-ink-500">protein g</div></div>
          <div><div className="font-semibold">{fmt.g(preview.n.carbohydrates)}</div><div className="text-xs text-ink-500">carbs g</div></div>
          <div><div className="font-semibold">{fmt.g(preview.n.fat)}</div><div className="text-xs text-ink-500">fat g</div></div>
        </>) : <p className="col-span-4 text-xs text-amber-700">{"err" in preview ? preview.err : ""}</p>}
      </div>
      {error && <ErrorBox message={error} />}
      <div className="flex gap-2">
        <Button onClick={save} loading={busy} disabled={!("n" in preview)}>Add to log</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
      </div>
    </div>
  );
}
