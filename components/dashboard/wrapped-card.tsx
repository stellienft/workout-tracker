"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play, Sparkles, X } from "lucide-react";

/**
 * Seasonal promo card that surfaces the member's year-in-review on the
 * dashboard. Branded to Ares (ember orange + the god mascot); links into the
 * full-screen "Ares Wrapped" story.
 *
 * The big card can be dismissed with the X — that choice is remembered per year
 * in localStorage — but it collapses to a slim "Watch again" link rather than
 * vanishing, so the recap is always one tap away.
 */
export function WrappedCard({ year, workouts }: { year: number; workouts: number }) {
  const storageKey = `ares-wrapped-dismissed-${year}`;
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(storageKey) === "1");
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      /* ignore */
    }
  }

  // Collapsed state: a slim, always-available way back into the recap.
  if (dismissed) {
    return (
      <Link
        href={`/wrapped/${year}`}
        className="mt-5 flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]">
          <Play className="h-3 w-3 fill-[var(--accent-ink)] text-[var(--accent-ink)]" />
        </span>
        <span className="flex-1">
          Watch Ares Wrapped {year}
        </span>
        <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
      </Link>
    );
  }

  return (
    <div
      className="relative mt-5 overflow-hidden rounded-[var(--radius-card)]"
      style={{
        background: "linear-gradient(120deg,#1a0a04 0%,#7a1e00 42%,#ff520e 100%)",
      }}
    >
      {/* ember glow */}
      <div className="pointer-events-none absolute -right-8 -top-14 h-44 w-44 rounded-full bg-[#ff7a29]/40 blur-2xl" />
      {/* the Ares face, peeking from the right */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/mascot.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute -right-4 -top-3 h-[130%] w-auto object-contain opacity-30"
      />

      {/* close — a sibling of the Link so it never triggers navigation */}
      <button
        onClick={dismiss}
        aria-label="Dismiss Ares Wrapped"
        className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-white/80 backdrop-blur-sm transition-colors hover:bg-black/50 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      <Link href={`/wrapped/${year}`} className="group block p-5">
        <div className="relative flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <Play className="h-6 w-6 fill-white text-white" />
          </div>
          <div className="min-w-0 flex-1 text-white">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white/85">
              <Sparkles className="h-3.5 w-3.5" /> Ares Wrapped {year}
            </p>
            <p className="mt-1 text-lg font-black leading-tight">
              Your year in review is ready
            </p>
            <p className="mt-0.5 pr-8 text-sm text-white/85">
              {workouts} workouts, every tonne and PR — watch the highlights.
            </p>
          </div>
          <span className="hidden shrink-0 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#c31432] sm:block">
            Watch
          </span>
        </div>
      </Link>
    </div>
  );
}
