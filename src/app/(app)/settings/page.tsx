"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useFetch } from "@/lib/client";
import type { GoalDTO } from "@/lib/types";
import {
  Button,
  Card,
  ErrorBox,
  Field,
  Input,
  Select,
  Spinner,
} from "@/components/ui";
import { useApp } from "@/components/AppShell";

export default function SettingsPage() {
  const { user, toast } = useApp();
  const router = useRouter();
  const goal = useFetch<{ goal: GoalDTO; isDefault: boolean }>("/api/goals");

  const [pBusy, setPBusy] = useState(false);
  const [gBusy, setGBusy] = useState(false);
  const [pErr, setPErr] = useState<string | null>(null);
  const [gErr, setGErr] = useState<string | null>(null);

  const zones: string[] =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : ["UTC"];

  if (!zones.includes(user.timezone)) {
    zones.unshift(user.timezone);
  }

  const opt = (v: FormDataEntryValue | null) =>
    String(v ?? "").trim() === "" ? null : Number(v);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const f = new FormData(e.currentTarget);
    setPBusy(true);
    setPErr(null);

    try {
      await api("/api/settings", {
        method: "PUT",
        json: {
          name: f.get("name"),
          timezone: f.get("timezone"),
          units: f.get("units"),
        },
      });

      toast("Settings saved");
      router.refresh();
    } catch (err) {
      setPErr(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setPBusy(false);
    }
  }

  async function saveGoal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const f = new FormData(e.currentTarget);
    setGBusy(true);
    setGErr(null);

    try {
      await api("/api/goals", {
        method: "PUT",
        json: {
          calorieTarget: Number(f.get("cal")),
          proteinTarget: Number(f.get("p")),
          carbohydrateTarget: opt(f.get("c")),
          fatTarget: opt(f.get("f")),
          goalType: f.get("type"),
        },
      });

      toast("Goals saved");
      await goal.reload();
    } catch (err) {
      setGErr(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setGBusy(false);
    }
  }

  const g = goal.data?.goal;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Card title="Profile & preferences">
        <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" htmlFor="s-name">
            <Input
              id="s-name"
              name="name"
              required
              maxLength={80}
              defaultValue={user.name}
            />
          </Field>

          <Field label="Email" htmlFor="s-email">
            <Input
              id="s-email"
              value={user.email}
              disabled
              readOnly
            />
          </Field>

          <Field label="Timezone" htmlFor="s-tz">
            <Select
              id="s-tz"
              name="timezone"
              defaultValue={user.timezone}
            >
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </Select>
          </Field>

          <Field label="Units" htmlFor="s-units">
            <Select
              id="s-units"
              name="units"
              defaultValue={user.units}
            >
              <option value="metric">Metric (kg)</option>
              <option value="imperial">Imperial (lb)</option>
            </Select>
          </Field>

          <div className="sm:col-span-2">
            {pErr && <ErrorBox message={pErr} />}
            <Button
              type="submit"
              loading={pBusy}
              className="mt-2"
            >
              Save preferences
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Nutrition goals">
        {goal.loading ? (
          <Spinner />
        ) : goal.error ? (
          <ErrorBox message={goal.error} onRetry={goal.reload} />
        ) : g ? (
          <form onSubmit={saveGoal} className="grid gap-3 sm:grid-cols-2">
            <Field label="Goal" htmlFor="g-type">
              <Select
                id="g-type"
                name="type"
                defaultValue={g.goalType}
              >
                <option value="fat_loss">Fat loss</option>
                <option value="maintenance">Maintenance</option>
                <option value="weight_gain">Weight gain</option>
              </Select>
            </Field>

            <Field label="Calories / day" htmlFor="g-cal">
              <Input
                id="g-cal"
                name="cal"
                type="number"
                required
                min={500}
                max={10000}
                defaultValue={g.calorieTarget}
              />
            </Field>

            <Field label="Protein g / day" htmlFor="g-p">
              <Input
                id="g-p"
                name="p"
                type="number"
                required
                min={0}
                defaultValue={g.proteinTarget}
              />
            </Field>

            <Field label="Carbs g / day (optional)" htmlFor="g-c">
              <Input
                id="g-c"
                name="c"
                type="number"
                min={0}
                defaultValue={g.carbohydrateTarget ?? ""}
              />
            </Field>

            <Field label="Fat g / day (optional)" htmlFor="g-f">
              <Input
                id="g-f"
                name="f"
                type="number"
                min={0}
                defaultValue={g.fatTarget ?? ""}
              />
            </Field>

            <div className="sm:col-span-2">
              {gErr && <ErrorBox message={gErr} />}
              <Button
                type="submit"
                loading={gBusy}
                className="mt-2"
              >
                Save goals
              </Button>

              {goal.data?.isDefault && (
                <p className="mt-2 text-xs text-ink-500">
                  You’re using generic defaults — set targets that suit you
                  (a dietitian can help).
                </p>
              )}
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}