
"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";

type Suggestion = {
  foodId: string;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  reason: string;
};

type RecommendationResponse = {
  date: string;
  remaining: {
    calories: number;
    protein: number;
  };
  suggestions: Suggestion[];
};

export default function RecommendationsPage() {
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyFood, setBusyFood] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadRecommendations() {
    try {
      setLoading(true);
      setError("");

      const result = await api<RecommendationResponse>(
        "/api/recommendations"
      );

      setData(result);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not load meal recommendations."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRecommendations();
  }, []);

  async function addToMeals(food: Suggestion) {
    try {
      setBusyFood(food.foodId);
      setMessage("");
      setError("");

      await api("/api/foods/log", {
        method: "POST",
        body: JSON.stringify({
          foodId: food.foodId,
          grams: food.grams,
        }),
      });

      setMessage(`${food.name} added to your meals.`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not add this food to your meals."
      );
    } finally {
      setBusyFood(null);
    }
  }

  async function addToGroceries(food: Suggestion) {
    try {
      setBusyFood(food.foodId);
      setMessage("");
      setError("");

      await api("/api/grocery", {
        method: "POST",
        body: JSON.stringify({
          name: food.name,
          quantity: `${food.grams} g`,
        }),
      });

      setMessage(`${food.name} added to your grocery list.`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not add this item to your grocery list."
      );
    } finally {
      setBusyFood(null);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <p className="text-gray-600">Loading meal recommendations...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Meal Ideas</h1>
        <p className="mt-2 text-gray-600">
          Discover foods that can help you reach your daily nutrition goals.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-green-800">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
          {error}
        </div>
      )}

      {data && (
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Your remaining daily goals</h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-orange-50 p-4">
              <p className="text-sm text-gray-600">Calories remaining</p>
              <p className="mt-1 text-2xl font-bold">
                {Math.round(data.remaining.calories)} kcal
              </p>
            </div>

            <div className="rounded-lg bg-blue-50 p-4">
              <p className="text-sm text-gray-600">Protein remaining</p>
              <p className="mt-1 text-2xl font-bold">
                {Math.round(data.remaining.protein)} g
              </p>
            </div>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-xl font-semibold">
          Recommended foods
        </h2>

        {data?.suggestions?.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.suggestions.map((food) => (
              <article
                key={food.foodId}
                className="rounded-xl border bg-white p-5 shadow-sm"
              >
                <h3 className="text-lg font-semibold">{food.name}</h3>

                <p className="mt-1 text-sm text-gray-500">
                  Suggested serving: {food.grams} g
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-orange-50 p-3">
                    <p className="text-sm text-gray-600">Calories</p>
                    <p className="font-semibold">
                      {Math.round(food.calories)} kcal
                    </p>
                  </div>

                  <div className="rounded-lg bg-blue-50 p-3">
                    <p className="text-sm text-gray-600">Protein</p>
                    <p className="font-semibold">
                      {Math.round(food.protein * 10) / 10} g
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-sm text-gray-600">
                  {food.reason}
                </p>

                <button
                  onClick={() => void addToMeals(food)}
                  disabled={busyFood !== null}
                  className="mt-4 w-full rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyFood === food.foodId
                    ? "Please wait..."
                    : "Add to meals"}
                </button>

                <button
                  onClick={() => void addToGroceries(food)}
                  disabled={busyFood !== null}
                  className="mt-2 w-full rounded-lg border border-brand-600 px-4 py-2 font-medium text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyFood === food.foodId
                    ? "Please wait..."
                    : "Add to grocery list"}
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border bg-white p-6 text-center">
            <p className="font-medium">No recommendations available yet.</p>
            <p className="mt-2 text-sm text-gray-600">
              Try logging a meal and checking your nutrition goals.
            </p>
            <button
              onClick={() => void loadRecommendations()}
              className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-white hover:opacity-90"
            >
              Refresh recommendations
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
