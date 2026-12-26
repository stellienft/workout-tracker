"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import type { ShopCategory } from "@/lib/meal-plan-shopping";

const STORAGE_KEY = "stellio.shopping.checked.v1";

export function ShoppingList({ categories }: { categories: ShopCategory[] }) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  // Persist ticks locally so the list survives a trip to the shops.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setChecked(JSON.parse(raw));
    } catch {
      // ignore malformed storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [checked, hydrated]);

  const total = useMemo(
    () => categories.reduce((n, c) => n + c.items.length, 0),
    [categories]
  );
  const done = useMemo(
    () => Object.values(checked).filter(Boolean).length,
    [checked]
  );

  function toggle(key: string) {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-4">
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {done} of {total} in the trolley
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            One week of your 1,800 kcal plan
          </p>
        </div>
        {done > 0 && (
          <button
            onClick={() => setChecked({})}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:border-[var(--border-active)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>

      {categories.map((cat) => (
        <section key={cat.title}>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <span aria-hidden>{cat.emoji}</span>
            {cat.title}
          </h2>
          <ul className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)]">
            {cat.items.map((item, i) => {
              const key = `${cat.title}:${item.name}`;
              const isChecked = Boolean(checked[key]);
              return (
                <li key={key}>
                  <button
                    onClick={() => toggle(key)}
                    className={[
                      "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                      i > 0 ? "border-t border-[var(--border-subtle)]" : "",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                        isChecked
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                          : "border-[var(--border-active)]",
                      ].join(" ")}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={[
                          "block text-sm",
                          isChecked
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {item.name}
                      </span>
                      {item.note && (
                        <span className="block text-xs text-[var(--text-muted)]">
                          {item.note}
                        </span>
                      )}
                    </span>
                    <span
                      className={[
                        "shrink-0 text-xs font-medium",
                        isChecked
                          ? "text-[var(--text-muted)]"
                          : "text-[var(--text-secondary)]",
                      ].join(" ")}
                    >
                      {item.qty}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
