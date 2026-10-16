"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Leaf } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Field, Input, ErrorBox } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try {
      await api(mode === "login" ? "/api/auth/login" : "/api/auth/signup", {
        method: "POST",
        json: mode === "login"
          ? { email: f.get("email"), password: f.get("password") }
          : { name: f.get("name"), email: f.get("email"), password: f.get("password"), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      router.push("/dashboard"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); setBusy(false); }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-ink-200 bg-white p-6 shadow-card">
        <div className="mb-5 flex items-center gap-2 text-lg font-semibold"><Leaf className="h-5 w-5 text-brand-600" aria-hidden />CalorieTrack</div>
        <h1 className="mb-4 text-xl font-semibold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && <Field label="Name" htmlFor="name"><Input id="name" name="name" required maxLength={80} autoComplete="name" /></Field>}
          <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" required autoComplete="email" /></Field>
          <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
            <Input id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </Field>
          {error && <ErrorBox message={error} />}
          <Button type="submit" loading={busy} className="w-full">{mode === "login" ? "Sign in" : "Create account"}</Button>
        </form>
        <p className="mt-4 text-center text-sm text-ink-500">
          {mode === "login" ? <>New here? <Link className="font-medium text-brand-700" href="/signup">Create an account</Link></> : <>Already registered? <Link className="font-medium text-brand-700" href="/login">Sign in</Link></>}
        </p>
      </div>
    </div>
  );
}
