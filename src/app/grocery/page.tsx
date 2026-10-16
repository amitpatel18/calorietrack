
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShoppingBasket,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  ShoppingCart,
  PackageCheck,
  Circle,
  Leaf,
  Search,
  X,
} from "lucide-react";
import { api } from "@/lib/client";

type GroceryItem = {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
};

type GroceryResponse = {
  items: GroceryItem[];
};

type FilterType = "all" | "todo" | "done";

export default function GroceryPage() {
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadItems = useCallback(async () => {
    try {
      setError("");
      const result = await api<GroceryResponse>("/api/grocery");
      setItems(result.items ?? []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load your grocery list."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const total = items.length;
  const purchased = items.filter((item) => item.checked).length;
  const remaining = total - purchased;
  const progress = total > 0 ? Math.round((purchased / total) * 100) : 0;

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "todo" && !item.checked) ||
        (filter === "done" && item.checked);

      const matchesSearch = item.name
        .toLowerCase()
        .includes(search.trim().toLowerCase());

      return matchesFilter && matchesSearch;
    });
  }, [items, filter, search]);

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanName = name.trim();
    if (!cleanName) {
      setError("Please enter a grocery item name.");
      return;
    }

    try {
      setAdding(true);
      setError("");
      setMessage("");

      await api("/api/grocery", {
        method: "POST",
        body: JSON.stringify({
          name: cleanName,
          quantity: quantity.trim(),
        }),
      });

      setName("");
      setQuantity("");
      setFilter("all");
      setSearch("");
      setMessage(`${cleanName} added to your shopping list.`);
      await loadItems();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not add the grocery item."
      );
    } finally {
      setAdding(false);
    }
  }

  async function toggleItem(item: GroceryItem) {
    try {
      setBusyId(item.id);
      setError("");
      setMessage("");

      await api(`/api/grocery/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ checked: !item.checked }),
      });

      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id
            ? { ...entry, checked: !entry.checked }
            : entry
        )
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not update this item."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deleteItem(item: GroceryItem) {
    if (!window.confirm(`Delete "${item.name}" from your shopping list?`)) {
      return;
    }

    try {
      setBusyId(item.id);
      setError("");
      setMessage("");

      await api(`/api/grocery/${item.id}`, {
        method: "DELETE",
      });

      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setMessage(`${item.name} removed from your list.`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not delete this item."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50/80 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-7">
        {/* Header */}
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-6 text-white shadow-lg shadow-emerald-900/10 sm:p-9">
          <div className="absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" />
          <div className="absolute -bottom-20 right-36 h-48 w-48 rounded-full bg-white/5" />

          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider">
                <Leaf size={14} />
                Plan your shopping
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Grocery Planning
              </h1>

              <p className="mt-3 max-w-lg text-sm leading-6 text-emerald-50 sm:text-base">
                Plan smarter, shop easier, and keep your nutrition goals on
                track with one organized shopping list.
              </p>
            </div>

            <div className="flex h-20 w-20 shrink-0 items-center justify-center self-start rounded-2xl border border-white/20 bg-white/10 sm:self-center">
              <ShoppingBasket size={42} strokeWidth={1.5} />
            </div>
          </div>
        </header>

        {/* Notifications */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <span>{error}</span>
            <button
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="shrink-0 rounded-md p-1 hover:bg-red-100"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {message && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <span>{message}</span>
            <button
              onClick={() => setMessage("")}
              aria-label="Dismiss message"
              className="shrink-0 rounded-md p-1 hover:bg-emerald-100"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Summary cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Total items
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <ShoppingCart size={20} />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold">{total}</p>
            <p className="mt-1 text-xs text-slate-500">
              Items on your list
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Still to buy
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShoppingBasket size={20} />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold">{remaining}</p>
            <p className="mt-1 text-xs text-slate-500">
              Items left to purchase
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Purchased
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <PackageCheck size={20} />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold">{purchased}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {progress}% shopping progress
            </p>
          </div>
        </section>

        {/* Add item form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Plus size={24} />
            </div>
            <div>
              <h2 className="text-lg font-bold">Add a grocery item</h2>
              <p className="mt-1 text-sm text-slate-500">
                Add ingredients and quantities to your list.
              </p>
            </div>
          </div>

          <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-5">
            <div className="sm:col-span-3">
              <label
                htmlFor="grocery-name"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Item name
              </label>
              <input
                id="grocery-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Bananas, oats, milk"
                maxLength={100}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="grocery-quantity"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Quantity <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="grocery-quantity"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="e.g. 500 g or 6 pieces"
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
            </div>

            <div className="sm:col-span-5">
              <button
                type="submit"
                disabled={adding || !name.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                <Plus size={18} />
                {adding ? "Adding item..." : "Add to grocery list"}
              </button>
            </div>
          </form>
        </section>

        {/* Shopping list */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold">Your shopping list</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {remaining === 0 && total > 0
                    ? "Everything is purchased. Great work!"
                    : `${remaining} item${remaining === 1 ? "" : "s"} remaining to buy`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadItems()}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search your groceries..."
                  aria-label="Search grocery items"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    ["all", "All", total],
                    ["todo", "To buy", remaining],
                    ["done", "Purchased", purchased],
                  ] as [FilterType, string, number][]
                ).map(([value, label, count]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                      filter === value
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                <RefreshCw size={22} className="mx-auto mb-3 animate-spin" />
                Loading your shopping list...
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <ShoppingBasket size={30} />
                </div>
                <h3 className="mt-4 text-lg font-bold">
                  {search
                    ? "No matching groceries"
                    : filter === "done"
                      ? "Nothing purchased yet"
                      : filter === "todo"
                        ? "You're all caught up!"
                        : "Your list is empty"}
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  {search
                    ? "Try another search term."
                    : filter === "todo"
                      ? "All items on your list have been purchased."
                      : "Add your first grocery item above to start planning your shopping."}
                </p>
                {filter !== "all" && !search && (
                  <button
                    type="button"
                    onClick={() => setFilter("all")}
                    className="mt-4 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    View all items
                  </button>
                )}
              </div>
            ) : (
              visibleItems.map((item) => (
                <div
                  key={item.id}
                  className={`group flex items-center gap-3 px-5 py-4 transition hover:bg-slate-50/80 sm:px-7 ${
                    item.checked ? "bg-emerald-50/30" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void toggleItem(item)}
                    disabled={busyId === item.id}
                    aria-label={
                      item.checked
                        ? `Mark ${item.name} as not purchased`
                        : `Mark ${item.name} as purchased`
                    }
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition disabled:opacity-50 ${
                      item.checked
                        ? "text-emerald-600"
                        : "text-slate-300 hover:text-emerald-600"
                    }`}
                  >
                    {item.checked ? (
                      <CheckCircle2 size={24} />
                    ) : (
                      <Circle size={24} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleItem(item)}
                    disabled={busyId === item.id}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`block truncate text-sm font-semibold ${
                        item.checked
                          ? "text-slate-400 line-through"
                          : "text-slate-800"
                      }`}
                    >
                      {item.name}
                    </span>
                    {item.quantity && (
                      <span className="mt-1 block text-xs text-slate-500">
                        {item.quantity}
                      </span>
                    )}
                  </button>

                  {item.checked && (
                    <span className="hidden rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex">
                      Purchased
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void deleteItem(item)}
                    disabled={busyId === item.id}
                    aria-label={`Delete ${item.name}`}
                    title="Delete item"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))
            )}
          </div>

          {!loading && total > 0 && (
            <footer className="flex flex-col justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-7">
              <span>
                Showing {visibleItems.length} of {total} items
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600" />
                Your list is saved to your account
              </span>
            </footer>
          )}
        </section>

        <p className="pb-4 text-center text-xs text-slate-400">
          Plan your meals. Shop with purpose. Stay on track.
        </p>
      </div>
    </main>
  );
}
