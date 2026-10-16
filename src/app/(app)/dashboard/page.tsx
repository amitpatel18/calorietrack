"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  ScanBarcode,
  Trash2,
  Check,
  X,
  CalendarCheck,
} from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { addDays, shortLabel } from "@/lib/dates";
import { MEAL_TYPES, type GoalDTO, type MealDTO } from "@/lib/types";
import type { KnownTotals, NutrientKey } from "@/lib/nutrition";
import {
  Button,
  Card,
  Empty,
  ErrorBox,
  Input,
  Notice,
  Progress,
  Ring,
  Spinner,
  fmt,
} from "@/components/ui";
import { useApp } from "@/components/AppShell";

interface DayData {
  date: string;
  meals: MealDTO[];
}

interface Totals {
  totals: KnownTotals;
  unknownCounts: Record<NutrientKey, number>;
  byMeal: Record<string, number>;
}

export default function Dashboard() {
  const { today, user, toast } = useApp();
  const [date, setDate] = useState(today());

  const meals = useFetch<DayData>(`/api/meals?date=${date}`);
  const totals = useFetch<Totals>(`/api/meals/totals?date=${date}`);
  const goal = useFetch<{ goal: GoalDTO; isDefault: boolean }>("/api/goals");
  const week = useFetch<{
    days: Array<{ date: string; calories: number }>;
  }>(`/api/meals/range?days=7&end=${date}`);
  const weight = useFetch<{
    logs: Array<{ date: string; weight: number; unit: string }>;
  }>("/api/weight?limit=30");

  const [editing, setEditing] = useState<string | null>(null);
  const [editQty, setEditQty] = useState("");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const refreshAll = useCallback(() => {
    void meals.reload();
    void totals.reload();
    void week.reload();
  }, [meals, totals, week]);

  async function saveQty(m: MealDTO) {
    try {
      await api(`/api/meals/${m.id}`, {
        method: "PATCH",
        json: { quantity: Number(editQty) },
      });
      toast("Entry updated");
      setEditing(null);
      refreshAll();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    }
  }

  async function del(m: MealDTO) {
    try {
      await api(`/api/meals/${m.id}`, { method: "DELETE" });
      toast("Entry deleted");
      setConfirmDel(null);
      refreshAll();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  const g = goal.data?.goal;
  const t = totals.data?.totals;
  const remaining = g && t ? g.calorieTarget - t.calories : null;

  const unknown = totals.data
    ? (["calories", "protein", "carbohydrates", "fat"] as NutrientKey[]).filter(
        (k) => totals.data!.unknownCounts[k] > 0
      )
    : [];

  const wLogs = weight.data?.logs ?? [];
  const wLast = wLogs[wLogs.length - 1];
  const wWeekAgo = [...wLogs]
    .reverse()
    .find((l) => l.date <= addDays(date, -6));
  const isToday = date === today();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            Hi, {user.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-ink-500">
            {isToday ? "Today" : shortLabel(date)} · {date}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            aria-label="Previous day"
            onClick={() => setDate(addDays(date, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            disabled={isToday}
            onClick={() => setDate(today())}
          >
            Today
          </Button>
          <Button
            variant="secondary"
            aria-label="Next day"
            disabled={isToday}
            onClick={() => setDate(addDays(date, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/foods">
          <Button>
            <Plus className="h-4 w-4" aria-hidden />
            Add food
          </Button>
        </Link>
        <Link href="/barcode">
          <Button variant="secondary">
            <ScanBarcode className="h-4 w-4" aria-hidden />
            Scan barcode
          </Button>
        </Link>
        <Link href="/photo">
          <Button variant="secondary">
            <Camera className="h-4 w-4" aria-hidden />
            Photo (AI)
          </Button>
        </Link>
        <Link href="/planner">
          <Button variant="secondary">
            <CalendarCheck className="h-4 w-4" aria-hidden />
            Meal ideas &amp; groceries
          </Button>
        </Link>
      </div>

      {!isToday && (
        <Notice>
          Quick-add actions above log to today. You’re viewing {date}.
        </Notice>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Calories">
          {totals.loading || goal.loading ? (
            <Spinner />
          ) : totals.error || goal.error ? (
            <ErrorBox
              message={(totals.error ?? goal.error)!}
              onRetry={() => {
                void totals.reload();
                void goal.reload();
              }}
            />
          ) : g && t ? (
            <div className="flex flex-col items-center gap-3">
              <Ring
                value={t.calories}
                max={g.calorieTarget}
                label={`${Math.round(t.calories)} of ${g.calorieTarget} calories`}
              >
                <span className="text-3xl font-semibold">
                  {fmt.kcal(t.calories)}
                </span>
                <span className="text-xs text-ink-500">
                  of {g.calorieTarget} kcal
                </span>
              </Ring>

              <p className="text-sm">
                {remaining! >= 0 ? (
                  <>
                    <b>{Math.round(remaining!)}</b> kcal remaining
                  </>
                ) : (
                  <span className="text-rose-600">
                    <b>{Math.abs(Math.round(remaining!))}</b> kcal over target
                  </span>
                )}
              </p>

              {goal.data?.isDefault && (
                <p className="text-center text-xs text-ink-500">
                  Using default goals.{" "}
                  <Link
                    className="text-brand-700 underline"
                    href="/settings"
                  >
                    Set your own
                  </Link>
                  .
                </p>
              )}
            </div>
          ) : null}
        </Card>

        <Card title="Macros">
          {t && g ? (
            <div className="space-y-4">
              {(
                [
                  ["Protein", t.protein, g.proteinTarget, "brand"],
                  ["Carbohydrates", t.carbohydrates, g.carbohydrateTarget, "sky"],
                  ["Fat", t.fat, g.fatTarget, "amber"],
                ] as const
              ).map(([label, v, target, tone]) => (
                <div key={label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{label}</span>
                    <span className="text-ink-500">
                      <b className="text-ink-900">{fmt.g(v)}</b>
                      {target ? ` / ${target}` : ""} g
                    </span>
                  </div>
                  <Progress
                    value={v}
                    max={target ?? Math.max(v, 1)}
                    label={label}
                    tone={tone}
                  />
                </div>
              ))}

              {unknown.length > 0 && (
                <p className="text-xs text-amber-700">
                  Some entries have unknown {unknown.join(", ")} data, so
                  totals may be understated.
                </p>
              )}
            </div>
          ) : (
            <Spinner />
          )}
        </Card>
      </div>

      <Card title="Meals">
        {meals.loading && !meals.data ? (
          <Spinner />
        ) : meals.error ? (
          <ErrorBox message={meals.error} onRetry={meals.reload} />
        ) : meals.data && meals.data.meals.length === 0 ? (
          <Empty
            title="Nothing logged for this day"
            hint="Search for a food, scan a barcode, or snap a photo to get started."
            action={
              <Link href="/foods">
                <Button>Add food</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-5">
            {MEAL_TYPES.map((type) => {
              const items =
                meals.data?.meals.filter((m) => m.mealType === type) ?? [];

              if (items.length === 0) return null;

              return (
                <div key={type}>
                  <div className="mb-1 flex justify-between text-xs font-semibold uppercase tracking-wide text-ink-500">
                    <span>{type}</span>
                    <span>
                      {Math.round(totals.data?.byMeal[type] ?? 0)} kcal
                    </span>
                  </div>

                  <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200">
                    {items.map((m) => (
                      <li
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {m.name}
                            {m.source === "ai-estimate" && (
                              <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                AI ESTIMATE
                              </span>
                            )}
                          </p>

                          {editing === m.id ? (
                            <div className="mt-1 flex items-center gap-1">
                              <Input
                                aria-label="Quantity"
                                type="number"
                                step="any"
                                min="0"
                                className="h-9 w-24"
                                value={editQty}
                                onChange={(e) => setEditQty(e.target.value)}
                              />
                              <span className="text-xs text-ink-500">
                                {m.quantityUnit}
                              </span>
                              <Button
                                variant="ghost"
                                aria-label="Save"
                                onClick={() => void saveQty(m)}
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                aria-label="Cancel"
                                onClick={() => setEditing(null)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <p className="text-xs text-ink-500">
                              {m.quantity} {m.quantityUnit} · P {fmt.g(m.protein)} ·
                              C {fmt.g(m.carbohydrates)} · F {fmt.g(m.fat)}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="mr-2 text-sm font-semibold">
                            {fmt.kcal(m.calories)} kcal
                          </span>

                          {confirmDel === m.id ? (
                            <>
                              <Button
                                variant="danger"
                                onClick={() => void del(m)}
                              >
                                Delete?
                              </Button>
                              <Button
                                variant="ghost"
                                onClick={() => setConfirmDel(null)}
                              >
                                No
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="ghost"
                                aria-label={`Edit ${m.name}`}
                                onClick={() => {
                                  setEditing(m.id);
                                  setEditQty(String(m.quantity));
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                aria-label={`Delete ${m.name}`}
                                onClick={() => setConfirmDel(m.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Last 7 days · calories" className="md:col-span-2">
        {week.loading && !week.data ? (
          <Spinner />
        ) : week.error ? (
          <ErrorBox message={week.error} onRetry={week.reload} />
        ) : (
          <div
            className="h-48"
            role="img"
            aria-label="Bar chart of calories per day for the last 7 days"
          >
            <ResponsiveContainer>
              <BarChart
                data={week.data?.days.map((d) => ({
                  ...d,
                  label: shortLabel(d.date),
                  calories: Math.round(d.calories),
                }))}
              >
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <YAxis
                  width={40}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <Tooltip cursor={{ fill: "#f1f5f9" }} />
                {g && (
                  <ReferenceLine
                    y={g.calorieTarget}
                    stroke="#059669"
                    strokeDasharray="4 4"
                  />
                )}
                <Bar
                  dataKey="calories"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card
        title="Weight"
        action={
          <Link href="/weight" className="text-xs font-medium text-brand-700">
            Details
          </Link>
        }
      >
        {weight.loading ? (
          <Spinner />
        ) : weight.error ? (
          <ErrorBox message={weight.error} onRetry={weight.reload} />
        ) : wLast ? (
          <div>
            <p className="text-3xl font-semibold">
              {wLast.weight}
              <span className="ml-1 text-sm font-normal text-ink-500">
                {wLast.unit}
              </span>
            </p>
            <p className="text-xs text-ink-500">{wLast.date}</p>
            {wWeekAgo && wWeekAgo.unit === wLast.unit && (
              <p className="mt-2 text-sm">
                {wLast.weight - wWeekAgo.weight > 0 ? "+" : ""}
                {Math.round((wLast.weight - wWeekAgo.weight) * 10) / 10}{" "}
                {wLast.unit}{" "}
                <span className="text-ink-500">vs. 7+ days ago</span>
              </p>
            )}
          </div>
        ) : (
          <Empty
            title="No weigh-ins yet"
            action={
              <Link href="/weight">
                <Button variant="secondary">Log weight</Button>
              </Link>
            }
          />
        )}
      </Card>
    </div>
  );
}