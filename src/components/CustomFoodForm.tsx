"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import type { FoodDTO } from "@/lib/types";
import { Button, Field, Input, Select, ErrorBox } from "./ui";
import { useApp } from "./AppShell";

const num = (v: FormDataEntryValue | null): number | null => { const s = String(v ?? "").trim(); return s === "" ? null : Number(s); };

export function CustomFoodForm({ barcode, defaults, onCreated, onCancel }: { barcode?: string; defaults?: Partial<{ name: string; brand: string }>; onCreated: (f: FoodDTO) => void; onCancel?: () => void }) {
  const { toast } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const size = num(f.get("servingSize"));
    const basis = String(f.get("basis")) as "g" | "ml";
    setBusy(true); setError(null);
    try {
      const { food } = await api<{ food: FoodDTO }>("/api/foods", { method: "POST", json: {
        name: f.get("name"), brand: f.get("brand") || "", category: f.get("category") || "", basis, barcode: barcode || undefined, cookedState: f.get("cookedState"),
        serving: size ? { size, unit: basis, label: String(f.get("servingLabel") || `${size} ${basis}`) } : null,
        caloriesPer100g: num(f.get("cal")), proteinPer100g: num(f.get("p")), carbohydratesPer100g: num(f.get("c")), fatPer100g: num(f.get("f")), fiberPer100g: num(f.get("fi")),
      } });
      toast(`Created “${food.name}”`); onCreated(food);
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't create food."); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {barcode && <p className="text-xs text-ink-500">Barcode: <span className="font-mono">{barcode}</span></p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name *" htmlFor="cf-name"><Input id="cf-name" name="name" required maxLength={120} defaultValue={defaults?.name} /></Field>
        <Field label="Brand" htmlFor="cf-brand"><Input id="cf-brand" name="brand" maxLength={120} defaultValue={defaults?.brand} /></Field>
        <Field label="Nutrition values are per 100…" htmlFor="cf-basis"><Select id="cf-basis" name="basis" defaultValue="g"><option value="g">grams (100 g)</option><option value="ml">millilitres (100 ml)</option></Select></Field>
        <Field label="State" htmlFor="cf-state"><Select id="cf-state" name="cookedState" defaultValue="na"><option value="na">Not applicable</option><option value="raw">Raw</option><option value="cooked">Cooked</option></Select></Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Field label="Calories *" htmlFor="cf-cal"><Input id="cf-cal" name="cal" type="number" step="any" min="0" required inputMode="decimal" /></Field>
        <Field label="Protein g" htmlFor="cf-p"><Input id="cf-p" name="p" type="number" step="any" min="0" inputMode="decimal" /></Field>
        <Field label="Carbs g" htmlFor="cf-c"><Input id="cf-c" name="c" type="number" step="any" min="0" inputMode="decimal" /></Field>
        <Field label="Fat g" htmlFor="cf-f"><Input id="cf-f" name="f" type="number" step="any" min="0" inputMode="decimal" /></Field>
        <Field label="Fiber g" htmlFor="cf-fi"><Input id="cf-fi" name="fi" type="number" step="any" min="0" inputMode="decimal" /></Field>
      </div>
      <p className="text-xs text-ink-500">Leave a field blank if you don’t know it — it will be treated as unknown, not zero.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Serving size (optional)" htmlFor="cf-ss"><Input id="cf-ss" name="servingSize" type="number" step="any" min="0" inputMode="decimal" placeholder="e.g. 30" /></Field>
        <Field label="Serving label" htmlFor="cf-sl"><Input id="cf-sl" name="servingLabel" maxLength={60} placeholder="e.g. 1 bar" /></Field>
      </div>
      {error && <ErrorBox message={error} />}
      <div className="flex gap-2"><Button type="submit" loading={busy}>Save food</Button>{onCancel && <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>}</div>
    </form>
  );
}
