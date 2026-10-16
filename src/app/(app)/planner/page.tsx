"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListPlus, Trash2 } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import type { FoodDTO } from "@/lib/types";
import { Button, Card, Empty, ErrorBox, Field, Input, Notice, Spinner } from "@/components/ui";
import { LogFoodPanel } from "@/components/LogFoodPanel";
import { useApp } from "@/components/AppShell";

interface Suggestion { foodId: string; name: string; grams: number; calories: number; protein: number; reason: string }
interface Grocery { id: string; name: string; quantity: string; checked: boolean }

export default function PlannerPage() {
  const { today, toast } = useApp();
  const router = useRouter();
  const date = today();
  const reco = useFetch<{ remaining: { calories: number; protein: number }; suggestions: Suggestion[] }>(`/api/recommendations?date=${date}`);
  const groc = useFetch<{ items: Grocery[] }>("/api/grocery");
  const [name, setName] = useState(""); const [qty, setQty] = useState("");
  const [logging, setLogging] = useState<FoodDTO | null>(null);

  async function addItem(n: string, q = "") {
    try { await api("/api/grocery", { method: "POST", json: { name: n, quantity: q } }); toast("Added to grocery list"); await groc.reload(); return true; }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn't add", "error"); return false; }
  }
  async function toggle(g: Grocery) { try { await api(`/api/grocery/${g.id}`, { method: "PATCH", json: { checked: !g.checked } }); await groc.reload(); } catch (e) { toast(e instanceof Error ? e.message : "Update failed", "error"); } }
  async function remove(g: Grocery) { try { await api(`/api/grocery/${g.id}`, { method: "DELETE" }); await groc.reload(); } catch (e) { toast(e instanceof Error ? e.message : "Delete failed", "error"); } }
  async function logSuggestion(s: Suggestion) { try { const { food } = await api<{ food: FoodDTO }>(`/api/foods/${s.foodId}`); setLogging(food); } catch (e) { toast(e instanceof Error ? e.message : "Couldn't load food", "error"); } }

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-semibold">Planner</h1><p className="text-sm text-ink-500">Ideas based on what you have left today, plus a simple grocery list.</p></div>
      {logging && <Card title="Log suggestion"><LogFoodPanel food={logging} date={date} onLogged={() => router.push("/dashboard")} onCancel={() => setLogging(null)} /></Card>}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Meal ideas for today">
          {reco.loading ? <Spinner /> : reco.error ? <ErrorBox message={reco.error} onRetry={reco.reload} /> : reco.data ? (
            <div className="space-y-3">
              <Notice>Remaining today: <b>{Math.max(0, Math.round(reco.data.remaining.calories))}</b> kcal · <b>{Math.max(0, Math.round(reco.data.remaining.protein))}</b> g protein</Notice>
              {reco.data.suggestions.length === 0 ? <Empty title="No suggestions right now" hint="You’ve reached your calorie target, or there are no foods with complete data to suggest." /> : (
                <ul className="divide-y divide-ink-100">
                  {reco.data.suggestions.map((s) => (
                    <li key={s.foodId} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{s.name}</p><p className="text-xs text-ink-500">{s.grams} g · {s.calories} kcal · {s.protein} g protein</p><p className="text-xs text-ink-500">{s.reason}</p></div>
                      <div className="flex shrink-0 gap-1"><Button variant="secondary" onClick={() => void logSuggestion(s)}>Log</Button><Button variant="ghost" aria-label={`Add ${s.name} to grocery list`} onClick={() => void addItem(s.name, `${s.grams} g`)}><ListPlus className="h-4 w-4" /></Button></div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-ink-500">Suggestions are simple rule-based matches to your remaining calories and protein, not medical advice.</p>
            </div>
          ) : null}
        </Card>
        <Card title="Grocery list">
          <form className="mb-3 flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (await addItem(name, qty)) { setName(""); setQty(""); } }}>
            <div className="flex-1"><Field label="Item" htmlFor="g-name"><Input id="g-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
            <div className="w-24"><Field label="Qty" htmlFor="g-qty"><Input id="g-qty" maxLength={60} value={qty} onChange={(e) => setQty(e.target.value)} /></Field></div>
            <Button type="submit" disabled={!name.trim()}>Add</Button>
          </form>
          {groc.loading && !groc.data ? <Spinner /> : groc.error ? <ErrorBox message={groc.error} onRetry={groc.reload} /> : groc.data && groc.data.items.length === 0 ? <Empty title="Your list is empty" /> : (
            <ul className="divide-y divide-ink-100">
              {groc.data?.items.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-2 py-2">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-sm"><input type="checkbox" checked={g.checked} onChange={() => void toggle(g)} className="h-4 w-4 accent-emerald-600" /><span className={g.checked ? "truncate text-ink-400 line-through" : "truncate"}>{g.name}{g.quantity && <span className="text-ink-500"> · {g.quantity}</span>}</span></label>
                  <Button variant="ghost" aria-label={`Remove ${g.name}`} onClick={() => void remove(g)}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
