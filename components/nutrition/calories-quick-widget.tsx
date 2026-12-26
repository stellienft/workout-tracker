import Link from "next/link";
import { Camera, Flame, Plus, Wand2 } from "lucide-react";

/**
 * Compact calorie widget for tight spots like the workout summary screen.
 * Shows today's intake against the saved goal and the two fastest ways to log,
 * so members can fuel up right after training without hunting for the menu.
 * Falls back to a slim "set up a plan" link when no goal is saved yet.
 */
export function CaloriesQuickWidget({
  consumed,
  goal,
}: {
  consumed: number;
  goal: number | null;
}) {
  if (!goal) {
    return (
      <Link
        href="/nutrition"
        className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-4 text-left transition hover:border-[var(--border-active)]"
      >
        <span className="shrink-0 rounded-xl bg-[var(--accent-primary)]/15 p-2 text-[var(--accent-primary)]">
          <Wand2 className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Set up a calorie plan</span>
          <span className="block text-xs text-[var(--text-muted)]">
            Get a daily target, then log food with a photo.
          </span>
        </span>
        <span className="shrink-0 text-[var(--text-muted)]">›</span>
      </Link>
    );
  }

  const remaining = goal - consumed;
  const over = remaining < 0;
  const pct = Math.min(100, Math.round((consumed / goal) * 100));

  return (
    <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-4 text-left">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <Flame className="h-4 w-4 text-[var(--accent-primary)]" /> Calories today
        </span>
        <span className="text-sm text-[var(--text-muted)]">
          {Math.round(consumed).toLocaleString()} / {goal.toLocaleString()}
        </span>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${pct}%`,
            backgroundColor: over
              ? "var(--accent-danger, #ef4444)"
              : "var(--accent-primary)",
          }}
        />
      </div>

      <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
        {over ? (
          <span className="text-[var(--accent-danger,#ef4444)]">
            {Math.abs(Math.round(remaining)).toLocaleString()} kcal over goal
          </span>
        ) : (
          <>{Math.round(remaining).toLocaleString()} kcal left today</>
        )}
      </p>

      <div className="mt-3 flex gap-2">
        <Link
          href="/nutrition?add=photo"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)]"
        >
          <Camera className="h-4 w-4" /> Snap a photo
        </Link>
        <Link
          href="/nutrition"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:border-[var(--border-active)]"
        >
          <Plus className="h-4 w-4" /> Log food
        </Link>
      </div>
    </div>
  );
}
