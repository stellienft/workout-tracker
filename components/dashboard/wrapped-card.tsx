import Link from "next/link";
import { Play, Sparkles } from "lucide-react";

/**
 * Seasonal promo card that surfaces the member's year-in-review on the
 * dashboard. Branded to Ares (ember orange + the god mascot); links into the
 * full-screen "Ares Wrapped" story.
 */
export function WrappedCard({ year, workouts }: { year: number; workouts: number }) {
  return (
    <Link
      href={`/wrapped/${year}`}
      className="group relative mt-5 block overflow-hidden rounded-[var(--radius-card)] p-5"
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
          <p className="mt-0.5 text-sm text-white/85">
            {workouts} workouts, every tonne and PR — watch the highlights.
          </p>
        </div>
        <span className="hidden shrink-0 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#c31432] sm:block">
          Watch
        </span>
      </div>
    </Link>
  );
}
