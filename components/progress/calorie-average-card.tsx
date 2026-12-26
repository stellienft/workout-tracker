import Link from "next/link";
import { Flame } from "lucide-react";

/**
 * Weekly calorie average for the Progress page: the member's mean daily intake
 * across the days they logged in the last 7, with how that sits against their
 * saved goal (a deficit program wants the average under goal). Averages over
 * days actually logged, not a flat /7, so a few missed days don't deflate it.
 */
export function CalorieAverageCard({
  avg,
  daysLogged,
  goal,
}: {
  avg: number;
  daysLogged: number;
  goal: number | null;
}) {
  // Nothing logged in the window → gentle prompt rather than a "0".
  if (daysLogged === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Flame className="h-5 w-5 text-[var(--accent-primary)]" /> Weekly calories
        </h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          No meals logged in the last 7 days.{" "}
          <Link href="/nutrition" className="font-medium text-[var(--accent-primary)] hover:underline">
            Start tracking →
          </Link>
        </p>
      </div>
    );
  }

  const delta = goal != null ? avg - goal : null;
  const under = delta != null && delta <= 0;

  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Flame className="h-5 w-5 text-[var(--accent-primary)]" /> Weekly calories
        </h2>
        <Link href="/nutrition" className="text-sm text-[var(--accent-primary)] hover:underline">
          Diary →
        </Link>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p className="text-3xl font-bold leading-none">
            {avg.toLocaleString()}
            <span className="text-base font-medium text-[var(--text-muted)]"> kcal/day</span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            average · {daysLogged} of 7 day{daysLogged === 1 ? "" : "s"} logged
          </p>
        </div>

        {goal != null && (
          <div>
            <p
              className="text-sm font-semibold"
              style={{ color: under ? "var(--accent-primary)" : "var(--accent-danger, #ef4444)" }}
            >
              {under ? "−" : "+"}
              {Math.abs(Math.round(delta as number)).toLocaleString()} kcal/day
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              vs {goal.toLocaleString()} goal
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
