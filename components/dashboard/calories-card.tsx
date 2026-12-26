import Link from "next/link";
import { Camera, Flame, Plus, Wand2 } from "lucide-react";

/**
 * Dashboard "Calories today" card. Surfaces the member's running calorie total
 * against their saved goal and puts the two fastest ways to log — the camera
 * and a plain add — one tap from the home screen, so daily tracking becomes a
 * habit instead of a buried menu. When no goal is set yet it nudges them into
 * the deficit setup wizard on the Nutrition page.
 */
export function CaloriesTodayCard({
  consumed,
  goal,
  protein,
  proteinGoal,
}: {
  consumed: number;
  goal: number | null;
  protein: number;
  proteinGoal: number | null;
}) {
  // No goal yet → point them at the setup wizard.
  if (!goal) {
    return (
      <section className="mt-6 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-active)] bg-[var(--accent-muted)] p-5">
        <div className="flex items-start gap-3">
          <span className="shrink-0 rounded-xl bg-[var(--accent-primary)]/15 p-2.5 text-[var(--accent-primary)]">
            <Wand2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold">Start a calorie plan</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Set up a calorie-deficit target in under a minute — we work out your
              daily calories &amp; protein from your stats. Then just snap a photo
              of what you eat to log it.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/nutrition"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]"
              >
                <Wand2 className="h-4 w-4" /> Set up my plan
              </Link>
              <Link
                href="/nutrition?add=photo"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-primary)] px-4 py-2 text-sm font-medium"
              >
                <Camera className="h-4 w-4" /> Snap a photo
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const remaining = goal - consumed;
  const over = remaining < 0;
  const pct = Math.min(100, Math.round((consumed / goal) * 100));
  const proteinPct =
    proteinGoal && proteinGoal > 0
      ? Math.min(100, Math.round((protein / proteinGoal) * 100))
      : 0;

  return (
    <section className="mt-6 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold">
          <Flame className="h-5 w-5 text-[var(--accent-primary)]" />
          Calories today
        </h3>
        <Link
          href="/nutrition"
          className="text-sm text-[var(--accent-primary)] hover:underline"
        >
          Diary →
        </Link>
      </div>

      {/* Headline numbers */}
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-3xl font-bold leading-none">
            {Math.round(consumed).toLocaleString()}
            <span className="text-base font-medium text-[var(--text-muted)]">
              {" "}
              / {goal.toLocaleString()} kcal
            </span>
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {over ? (
              <span className="text-[var(--accent-danger,#ef4444)]">
                {Math.abs(Math.round(remaining)).toLocaleString()} kcal over goal
              </span>
            ) : (
              <>
                {Math.round(remaining).toLocaleString()} kcal left
              </>
            )}
          </p>
        </div>
      </div>

      {/* Calorie progress bar */}
      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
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

      {/* Protein */}
      {proteinGoal && proteinGoal > 0 && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Protein</span>
            <span>
              {Math.round(protein)} / {proteinGoal} g
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)]/70"
              style={{ width: `${proteinPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Quick-log actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/nutrition?add=photo"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-ink)]"
        >
          <Camera className="h-4 w-4" /> Snap a photo
        </Link>
        <Link
          href="/nutrition"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-sm font-medium hover:border-[var(--border-active)]"
        >
          <Plus className="h-4 w-4" /> Log food
        </Link>
      </div>
    </section>
  );
}
