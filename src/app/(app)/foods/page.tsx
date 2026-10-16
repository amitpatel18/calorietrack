"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { FoodSearch } from "@/components/FoodSearch";
import { LogFoodPanel } from "@/components/LogFoodPanel";
import { CustomFoodForm } from "@/components/CustomFoodForm";
import { useApp } from "@/components/AppShell";
import type { FoodDTO } from "@/lib/types";

export default function FoodsPage() {
  const { today } = useApp();
  const router = useRouter();
  const [picked, setPicked] = useState<FoodDTO | null>(null);
  const [creating, setCreating] = useState(false);
  const [key, setKey] = useState(0);
  const date = today();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold">Add food</h1><p className="text-sm text-ink-500">Logging to {date}</p></div>
        {!creating && <Button variant="secondary" onClick={() => { setCreating(true); setPicked(null); }}><Plus className="h-4 w-4" aria-hidden />Custom food</Button>}
      </div>
      {creating ? (
        <Card title="Create custom food"><CustomFoodForm onCreated={(f) => { setCreating(false); setPicked(f); setKey((k) => k + 1); }} onCancel={() => setCreating(false)} /></Card>
      ) : picked ? (
        <Card title="Log food"><LogFoodPanel food={picked} date={date} onLogged={() => router.push("/dashboard")} onCancel={() => setPicked(null)} /></Card>
      ) : (
        <Card><FoodSearch onPick={setPicked} refreshKey={key} /></Card>
      )}
    </div>
  );
}
