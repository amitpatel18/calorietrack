"use client";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { api, useDebounced } from "@/lib/client";
import type { FoodDTO } from "@/lib/types";
import { Empty, ErrorBox, Input, Spinner, fmt } from "./ui";

export function FoodSearch({ onPick, refreshKey = 0 }: { onPick: (f: FoodDTO) => void; refreshKey?: number }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [foods, setFoods] = useState<FoodDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null);
    api<{ foods: FoodDTO[] }>(`/api/foods?q=${encodeURIComponent(dq)}`)
      .then((d) => { if (!cancelled) setFoods(d.foods); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Search failed."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [dq, refreshKey]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-400" aria-hidden />
        <Input aria-label="Search foods" placeholder="Search foods, e.g. “chicken” or “oats”" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <ErrorBox message={error} />}
      {loading && !foods ? <Spinner /> : foods && foods.length === 0 ? <Empty title="No foods found" hint="Try another term or create a custom food." /> : (
        <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200">
          {foods?.map((f) => (
            <li key={f.id}>
              <button onClick={() => onPick(f)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-ink-50 focus-visible:bg-ink-50">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{f.name}{f.isCustom && <span className="ml-2 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">CUSTOM</span>}</span>
                  <span className="block truncate text-xs text-ink-500">{[f.brand, f.category].filter(Boolean).join(" · ") || "—"}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-ink-500"><b className="text-sm text-ink-900">{fmt.kcal(f.per100.calories)}</b> kcal<br />per 100 {f.basis}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
