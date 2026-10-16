/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Sparkles } from "lucide-react";
import { api, ClientApiError } from "@/lib/client";
import { MEAL_TYPES, type MealType } from "@/lib/types";
import { Button, Card, ErrorBox, Field, Input, Notice, Select } from "@/components/ui";
import { useApp } from "@/components/AppShell";

interface Detected { foodName: string; possibleAlternativeNames: string[]; estimatedQuantity: number; estimatedUnit: "g" | "ml" | "serving"; estimatedCalories: number | null; estimatedProtein: number | null; estimatedCarbohydrates: number | null; estimatedFat: number | null; confidence: number; uncertaintyNotes: string }
interface Row { include: boolean; name: string; qty: string; unit: "g" | "ml" | "serving"; cal: string; p: string; c: string; f: string; src: Detected }
const MAX = 5 * 1024 * 1024;
const s = (v: number | null) => (v === null ? "" : String(Math.round(v * 10) / 10));
const n = (v: string): number | null => (v.trim() === "" ? null : Number(v));

export default function PhotoPage() {
  const { today, toast } = useApp();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [note, setNote] = useState("");
  const [meal, setMeal] = useState<MealType>("lunch");
  const [saving, setSaving] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setError(null); setRows(null);
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { setError("Please choose a JPEG, PNG or WebP image."); return; }
    if (f.size > MAX) { setError("That image is larger than 5 MB. Choose a smaller photo."); return; }
    setFile(f); setPreview(URL.createObjectURL(f));
  }

  async function analyze() {
    if (!file) return;
    setBusy(true); setError(null); setUnavailable(false);
    try {
      const fd = new FormData(); fd.append("image", file);
      const r = await api<{ items: Detected[]; imageQualityNote: string; dropped: number }>("/api/ai/recognize", { method: "POST", body: fd });
      setNote(r.imageQualityNote);
      setRows(r.items.map((d) => ({ include: d.confidence >= 0.3, name: d.foodName, qty: String(d.estimatedQuantity), unit: d.estimatedUnit, cal: s(d.estimatedCalories), p: s(d.estimatedProtein), c: s(d.estimatedCarbohydrates), f: s(d.estimatedFat), src: d })));
    } catch (e) {
      if (e instanceof ClientApiError && e.code === "ai_unavailable") setUnavailable(true);
      setError(e instanceof Error ? e.message : "Recognition failed.");
    } finally { setBusy(false); }
  }

  const upd = (i: number, patch: Partial<Row>) => setRows((rs) => rs!.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  async function confirm() {
    const chosen = rows!.filter((r) => r.include);
    if (chosen.length === 0) { toast("Select at least one item", "error"); return; }
    for (const r of chosen) if (!r.name.trim() || !(Number(r.qty) > 0)) { toast("Each selected item needs a name and a quantity above 0", "error"); return; }
    setSaving(true);
    let saved = 0;
    try {
      for (const r of chosen) {
        await api("/api/meals", { method: "POST", json: { date: today(), mealType: meal, quantity: Number(r.qty), quantityUnit: r.unit, estimate: { name: r.name.trim(), calories: n(r.cal), protein: n(r.p), carbohydrates: n(r.c), fat: n(r.f), source: "ai-estimate" } } });
        saved++;
      }
      toast(`Added ${saved} item${saved > 1 ? "s" : ""} (AI estimates)`); router.push("/dashboard");
    } catch (e) { toast(`${e instanceof Error ? e.message : "Save failed"}${saved ? ` (${saved} already saved)` : ""}`, "error"); setSaving(false); }
  }

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-semibold">Photo recognition</h1><p className="text-sm text-ink-500">AI suggests foods and portions from a photo. Nothing is saved until you review and confirm.</p></div>
      <Card>
        <div className="space-y-3">
          <input ref={inputRef} id="photo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={pick} aria-label="Choose or take a photo" />
          {preview ? <img src={preview} alt="Selected meal" className="max-h-72 w-full rounded-lg object-contain bg-ink-100" /> : (
            <button onClick={() => inputRef.current?.click()} className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-ink-200 text-ink-500 hover:bg-ink-50"><ImagePlus className="h-6 w-6" aria-hidden />Tap to choose or take a photo</button>
          )}
          <div className="flex flex-wrap gap-2">
            {preview && <Button variant="secondary" onClick={() => inputRef.current?.click()}>Change photo</Button>}
            <Button onClick={() => void analyze()} loading={busy} disabled={!file}><Sparkles className="h-4 w-4" aria-hidden />Analyze photo</Button>
          </div>
          <p className="text-xs text-ink-500">The photo is sent to the configured AI provider for analysis and is not stored by CalorieTrack. Max 5 MB (JPEG, PNG, WebP).</p>
          {error && <ErrorBox message={error} onRetry={unavailable ? undefined : file ? () => void analyze() : undefined} />}
        </div>
      </Card>

      {rows && (
        <Card title="Review detected foods">
          <div className="space-y-4">
            <Notice tone="warn"><b>These are estimates.</b> Portion size, hidden ingredients, oils and sauces can’t be determined reliably from a photo. Edit anything that looks off.{note && ` ${note}`}</Notice>
            {rows.length === 0 && <p className="text-sm text-ink-700">No foods were detected. Try a clearer, well-lit photo, or <a className="text-brand-700 underline" href="/foods">add food manually</a>.</p>}
            {rows.map((r, i) => (
              <fieldset key={i} className="space-y-3 rounded-lg border border-ink-200 p-3">
                <legend className="px-1 text-xs text-ink-500">Item {i + 1} · confidence {Math.round(r.src.confidence * 100)}%{r.src.confidence < 0.6 && <span className="ml-1 font-semibold text-amber-700">· low — please verify</span>}</legend>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.include} onChange={(e) => upd(i, { include: e.target.checked })} className="h-4 w-4 accent-emerald-600" />Include in log</label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-3"><Field label="Food name" htmlFor={`n${i}`}><Input id={`n${i}`} value={r.name} onChange={(e) => upd(i, { name: e.target.value })} /></Field></div>
                  <Field label="Quantity" htmlFor={`q${i}`}><Input id={`q${i}`} type="number" step="any" min="0" value={r.qty} onChange={(e) => upd(i, { qty: e.target.value })} /></Field>
                  <Field label="Unit" htmlFor={`u${i}`}><Select id={`u${i}`} value={r.unit} onChange={(e) => upd(i, { unit: e.target.value as Row["unit"] })}><option>g</option><option>ml</option><option>serving</option></Select></Field>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="kcal (est.)" htmlFor={`c${i}`}><Input id={`c${i}`} type="number" step="any" min="0" value={r.cal} onChange={(e) => upd(i, { cal: e.target.value })} /></Field>
                  <Field label="Protein g" htmlFor={`p${i}`}><Input id={`p${i}`} type="number" step="any" min="0" value={r.p} onChange={(e) => upd(i, { p: e.target.value })} /></Field>
                  <Field label="Carbs g" htmlFor={`cb${i}`}><Input id={`cb${i}`} type="number" step="any" min="0" value={r.c} onChange={(e) => upd(i, { c: e.target.value })} /></Field>
                  <Field label="Fat g" htmlFor={`f${i}`}><Input id={`f${i}`} type="number" step="any" min="0" value={r.f} onChange={(e) => upd(i, { f: e.target.value })} /></Field>
                </div>
                {r.src.possibleAlternativeNames.length > 0 && <p className="text-xs text-ink-500">Could also be: {r.src.possibleAlternativeNames.join(", ")}</p>}
                {r.src.uncertaintyNotes && <p className="text-xs text-amber-800">⚠ {r.src.uncertaintyNotes}</p>}
              </fieldset>
            ))}
            {rows.length > 0 && (
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Add to meal" htmlFor="pm"><Select id="pm" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>{MEAL_TYPES.map((m) => <option key={m}>{m}</option>)}</Select></Field>
                <Button onClick={() => void confirm()} loading={saving}>Confirm &amp; add to log</Button>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
