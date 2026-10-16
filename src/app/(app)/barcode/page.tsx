"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ClientApiError } from "@/lib/client";
import type { FoodDTO } from "@/lib/types";
import { Button, Card, ErrorBox, Field, Input, Notice, Spinner } from "@/components/ui";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { LogFoodPanel } from "@/components/LogFoodPanel";
import { CustomFoodForm } from "@/components/CustomFoodForm";
import { useApp } from "@/components/AppShell";

type Result =
  | { kind: "found"; food: FoodDTO; missing: string[]; source: string; stale?: boolean }
  | { kind: "none"; barcode: string; message: string };

export default function BarcodePage() {
  const { today } = useApp();
  const router = useRouter();
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [lastCode, setLastCode] = useState("");
  const [creating, setCreating] = useState(false);

  async function lookup(raw: string) {
    const code = raw.replace(/\s|-/g, "");
    setError(null); setResult(null); setCreating(false); setLastCode(code);
    if (!/^\d{8,14}$/.test(code)) { setError("That doesn't look like a valid barcode (8–14 digits). Check it and try again."); return; }
    setLoading(true);
    try {
      const r = await api<{ found: boolean; food?: FoodDTO; missing?: string[]; source?: string; stale?: boolean; barcode?: string; message?: string }>(`/api/foods/barcode/${code}`);
      setResult(r.found && r.food ? { kind: "found", food: r.food, missing: r.missing ?? [], source: r.source ?? "unknown", stale: r.stale } : { kind: "none", barcode: code, message: r.message ?? "No product found." });
    } catch (e) { setError(e instanceof ClientApiError ? e.message : "Lookup failed."); } finally { setLoading(false); }
  }

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-semibold">Scan a barcode</h1><p className="text-sm text-ink-500">Look up packaged foods. Always double-check the product and its nutrition label.</p></div>
      {!result && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Camera"><BarcodeScanner onDetect={(c) => void lookup(c)} /></Card>
          <Card title="Enter manually">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void lookup(manual); }}>
              <Field label="Barcode number" htmlFor="barcode" hint="The digits printed under the barcode (EAN/UPC)."><Input id="barcode" inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="e.g. 5449000000996" /></Field>
              <Button type="submit" loading={loading} disabled={!manual.trim()}>Look up</Button>
            </form>
          </Card>
        </div>
      )}
      {loading && <Spinner label="Looking up product…" />}
      {error && <ErrorBox message={error} onRetry={lastCode ? () => void lookup(lastCode) : undefined} />}

      {result?.kind === "found" && (
        <Card title="Confirm product">
          <div className="space-y-3">
            <Notice tone="info">Source: <b>{result.source}</b>. Community-sourced data can be incomplete or wrong — compare with the package label before logging.{result.stale && " The lookup service was unreachable, so this saved copy may be outdated."}</Notice>
            {result.missing.length > 0 && <Notice tone="warn">Missing from the database: {result.missing.join(", ")}. You can create a custom food with the correct values instead.</Notice>}
            <LogFoodPanel food={result.food} date={today()} source="barcode" onLogged={() => router.push("/dashboard")} onCancel={() => setResult(null)} />
            <Button variant="ghost" onClick={() => { setResult({ kind: "none", barcode: result.food.barcode ?? lastCode, message: "" }); setCreating(true); }}>Data looks wrong? Create a custom food</Button>
          </div>
        </Card>
      )}
      {result?.kind === "none" && (
        <Card title={creating ? "Create custom food" : "Product not found"}>
          {!creating ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-700">{result.message}</p>
              <div className="flex gap-2"><Button onClick={() => setCreating(true)}>Create custom food</Button><Button variant="secondary" onClick={() => { setResult(null); setError(null); }}>Try another barcode</Button></div>
            </div>
          ) : <CustomFoodForm barcode={result.barcode} onCreated={(f) => setResult({ kind: "found", food: f, missing: [], source: "your custom foods" })} onCancel={() => { setCreating(false); setResult(null); }} />}
        </Card>
      )}
    </div>
  );
}
