"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ClientApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

export async function api<T>(url: string, init?: Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, { ...rest, headers: json !== undefined ? { "content-type": "application/json", ...headers } : headers, body: json !== undefined ? JSON.stringify(json) : rest.body });
  } catch { throw new ClientApiError("Network error. Check your connection and try again.", 0, "network"); }
  const payload = await res.json().catch(() => null);
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth")) window.location.href = "/login";
  if (!res.ok) throw new ClientApiError(payload?.error?.message ?? "Request failed.", res.status, payload?.error?.code);
  return payload.data as T;
}

/** Minimal data-fetching hook with loading/error states and manual reload. */
export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(!!url);
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!url) return;
    const id = ++seq.current;
    setLoading(true); setError(null);
    try { const d = await api<T>(url); if (id === seq.current) setData(d); }
    catch (e) { if (id === seq.current) setError(e instanceof Error ? e.message : "Failed to load."); }
    finally { if (id === seq.current) setLoading(false); }
  }, [url]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
