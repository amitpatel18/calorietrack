"use client";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Trash2 } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { shortLabel } from "@/lib/dates";
import { Button, Card, Empty, ErrorBox, Field, Input, Spinner } from "@/components/ui";
import { useApp } from "@/components/AppShell";

interface Log { id: string; date: string; weight: number; unit: "kg" | "lb" }
const conv = (w: number, from: "kg" | "lb", to: "kg" | "lb") => (from === to ? w : from === "kg" ? w * 2.20462 : w / 2.20462);
const r1 = (v: number) => Math.round(v * 10) / 10;

export default function WeightPage() {
  const { user, today, toast } = useApp();
  const unit: "kg" | "lb" = user.units === "imperial" ? "lb" : "kg";
  const { data, error, loading, reload } = useFetch<{ logs: Log[] }>("/api/weight?limit=120");
  const [date, setDate] = useState(today());
  const [w, setW] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setFormError(null); setBusy(true);
    try { await api("/api/weight", { method: "POST", json: { date, weight: Number(w), unit } }); toast("Weight saved"); setW(""); await reload(); }
    catch (err) { setFormError(err instanceof Error ? err.message : "Couldn't save."); } finally { setBusy(false); }
  }
  async function del(id: string) {
    try { await api(`/api/weight/${id}`, { method: "DELETE" }); toast("Entry deleted"); setPending(null); await reload(); }
    catch (err) { toast(err instanceof Error ? err.message : "Delete failed", "error"); }
  }

  const logs = (data?.logs ?? []).map((l) => ({ ...l, shown: r1(conv(l.weight, l.unit, unit)) }));
  const last = logs[logs.length - 1];
  const delta = (days: number) => { if (!last) return null; const cutoff = new Date(`${last.date}T00:00:00Z`); cutoff.setUTCDate(cutoff.getUTCDate() - days); const prev = [...logs].reverse().find((l) => l.date <= cutoff.toISOString().slice(0, 10)); return prev ? r1(last.shown - prev.shown) : null; };
  const d7 = delta(7), d30 = delta(30);
  const fmtD = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${v} ${unit}`);

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-semibold">Weight</h1><p className="text-sm text-ink-500">One entry per day — logging the same date again replaces it.</p></div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Log weight" className="md:col-span-1">
          <form onSubmit={add} className="space-y-3">
            <Field label="Date" htmlFor="w-date"><Input id="w-date" type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label={`Weight (${unit})`} htmlFor="w-val"><Input id="w-val" type="number" inputMode="decimal" step="0.1" min="20" max="700" required value={w} onChange={(e) => setW(e.target.value)} /></Field>
            {formError && <ErrorBox message={formError} />}
            <Button type="submit" loading={busy} disabled={!w}>Save</Button>
          </form>
        </Card>
        <Card title="Trend" className="md:col-span-2">
          {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : logs.length === 0 ? <Empty title="No weigh-ins yet" hint="Log your first weight to see a chart." /> : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-ink-50 p-2"><div className="text-lg font-semibold">{last.shown}</div><div className="text-xs text-ink-500">Latest ({unit})</div></div>
                <div className="rounded-lg bg-ink-50 p-2"><div className="text-lg font-semibold">{fmtD(d7)}</div><div className="text-xs text-ink-500">vs 7 days ago</div></div>
                <div className="rounded-lg bg-ink-50 p-2"><div className="text-lg font-semibold">{fmtD(d30)}</div><div className="text-xs text-ink-500">vs 30 days ago</div></div>
              </div>
              <div className="h-56" role="img" aria-label="Line chart of weight over time">
                <ResponsiveContainer><LineChart data={logs.map((l) => ({ label: shortLabel(l.date), weight: l.shown }))}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} minTickGap={24} /><YAxis width={40} domain={["dataMin - 1", "dataMax + 1"]} tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip formatter={(v: number) => [`${v} ${unit}`, "Weight"]} /><Line type="monotone" dataKey="weight" stroke="#059669" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart></ResponsiveContainer>
              </div>
            </div>
          )}
        </Card>
      </div>
      {logs.length > 0 && (
        <Card title="History">
          <ul className="divide-y divide-ink-100">
            {[...logs].reverse().slice(0, 30).map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2 text-sm">
                <span>{l.date}</span><span className="font-medium">{l.shown} {unit}</span>
                {pending === l.id ? <span className="flex gap-1"><Button variant="danger" onClick={() => void del(l.id)}>Delete</Button><Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button></span>
                  : <Button variant="ghost" aria-label={`Delete entry for ${l.date}`} onClick={() => setPending(l.id)}><Trash2 className="h-4 w-4" /></Button>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
