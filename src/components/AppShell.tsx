
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  LayoutDashboard,
  Apple,
  ScanBarcode,
  Camera,
  Scale,
  CalendarCheck,
  Settings,
  LogOut,
  CheckCircle2,
  XCircle,
  Leaf,
  Sparkles,
  ShoppingCart,
} from "lucide-react";
import { api } from "@/lib/client";
import { todayInTz } from "@/lib/dates";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  timezone: string;
  units: "metric" | "imperial";
}

const Ctx = createContext<{
  user: ShellUser;
  today: () => string;
  toast: (msg: string, kind?: "success" | "error") => void;
} | null>(null);

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppShell");
  return c;
}

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/foods", label: "Foods", icon: Apple },
  { href: "/barcode", label: "Scan", icon: ScanBarcode },
  { href: "/photo", label: "Photo", icon: Camera },
  { href: "/weight", label: "Weight", icon: Scale },
  { href: "/planner", label: "Planner", icon: CalendarCheck },
  { href: "/recommendations", label: "Meal Ideas", icon: Sparkles },
  { href: "/grocery", label: "Grocery List", icon: ShoppingCart },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE = ["/dashboard", "/foods", "/barcode", "/settings"];

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();

  const [toasts, setToasts] = useState<
    Array<{ id: number; msg: string; kind: "success" | "error" }>
  >([]);

  const toast = useCallback(
    (msg: string, kind: "success" | "error" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, msg, kind }]);
      setTimeout(
        () => setToasts((t) => t.filter((x) => x.id !== id)),
        3500
      );
    },
    []
  );

  const today = useCallback(
    () => todayInTz(user.timezone),
    [user.timezone]
  );

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <Ctx.Provider value={{ user, today, toast }}>
      <div className="min-h-screen bg-ink-50 text-ink-900">
        <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-ink-200 bg-white p-4 md:flex">
          <Link
            href="/dashboard"
            className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold"
          >
            <Leaf className="h-5 w-5 text-brand-600" aria-hidden />
            CalorieTrack
          </Link>

          <nav aria-label="Main" className="flex-1 space-y-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className={clsx(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                  path === href
                    ? "bg-brand-50 text-brand-700"
                    : "text-ink-500 hover:bg-ink-100"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            ))}
          </nav>

          <div className="border-t border-ink-200 pt-3">
            <p className="truncate px-2 text-sm font-medium">{user.name}</p>
            <p className="truncate px-2 text-xs text-ink-500">
              {user.email}
            </p>
            <button
              onClick={signOut}
              className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-500 hover:bg-ink-100"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </button>
          </div>
        </aside>

        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-ink-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-semibold"
          >
            <Leaf className="h-5 w-5 text-brand-600" aria-hidden />
            CalorieTrack
          </Link>

          <div className="flex items-center gap-3 text-ink-500">
            <Link href="/photo" aria-label="Photo recognition">
              <Camera className="h-5 w-5" />
            </Link>
            <Link href="/weight" aria-label="Weight">
              <Scale className="h-5 w-5" />
            </Link>
            <Link href="/planner" aria-label="Planner">
              <CalendarCheck className="h-5 w-5" />
            </Link>
          </div>
        </header>

        <main className="px-4 pb-24 pt-4 md:ml-60 md:px-8 md:pb-10 md:pt-8">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>

        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-ink-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {NAV.filter((n) => MOBILE.includes(n.href)).map(
            ({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className={clsx(
                  "flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  path === href ? "text-brand-700" : "text-ink-500"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            )
          )}
        </nav>

        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={clsx(
                "pointer-events-auto flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-white shadow-lg",
                t.kind === "success" ? "bg-ink-900" : "bg-red-600"
              )}
            >
              {t.kind === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-brand-200" aria-hidden />
              ) : (
                <XCircle className="h-4 w-4" aria-hidden />
              )}
              {t.msg}
            </div>
          ))}
        </div>
      </div>
    </Ctx.Provider>
  );
}
