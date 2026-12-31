"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { X, Share2, Check, ChevronLeft, ChevronRight } from "lucide-react";
import type { WrappedData } from "@/lib/wrapped";
import { LightningStrike } from "@/components/ui/lightning-strike";
import { MYTHIC_QUOTES } from "@/lib/mythic-quotes";

/* ---------------- Count-up number ---------------- */
function easeOutCubic(p: number) {
  return 1 - Math.pow(1 - p, 3);
}
function CountUp({
  to,
  dur = 1300,
  decimals = 0,
}: {
  to: number;
  dur?: number;
  decimals?: number;
}) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setV(to * easeOutCubic(p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, dur]);
  const n = decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString();
  return <>{n}</>;
}

/* ---------------- The Ares face ---------------- */
function AresFace({
  className = "",
  size = 170,
  float = true,
  glow = true,
}: {
  className?: string;
  size?: number;
  float?: boolean;
  glow?: boolean;
}) {
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      {glow && (
        <div
          className="aw-glow absolute inset-0 rounded-full blur-2xl"
          style={{ background: "radial-gradient(circle,#ff7a29,transparent 68%)" }}
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/mascot.png"
        alt="Ares"
        className={`relative h-full w-full object-contain ${float ? "aw-float" : ""}`}
        style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.45))" }}
      />
    </div>
  );
}

/* ---------------- Slide model ---------------- */
interface Slide {
  key: string;
  gradient: string;
  duration: number;
  lightning?: boolean;
  render: () => React.ReactNode;
}

const KICKER =
  "text-xs font-semibold uppercase tracking-[0.2em] text-white/70 aw-rise";
const BIG =
  "mt-3 text-6xl font-black leading-none tracking-tight sm:text-7xl aw-pop";
const LEAD = "mt-4 max-w-sm text-lg font-medium text-white/90 aw-rise";
const SUB = "mt-2 max-w-sm text-sm text-white/70 aw-rise";

function buildSlides(d: WrappedData): Slide[] {
  const slides: Slide[] = [];
  const tonnes = Math.round(d.volumeKg / 1000);
  const elephants = Math.max(1, Math.round(d.volumeKg / 6000));
  const weightDelta =
    d.weightStartKg != null && d.weightEndKg != null
      ? Math.round((d.weightStartKg - d.weightEndKg) * 10) / 10
      : null;
  // Two stable god-voice quotes for this member's year.
  const q1 = MYTHIC_QUOTES[(d.year * 7 + d.workouts) % MYTHIC_QUOTES.length];
  const q2 =
    MYTHIC_QUOTES[(d.year * 13 + d.totalSets + 5) % MYTHIC_QUOTES.length];

  // Intro — the Ares face, lightning, the year.
  slides.push({
    key: "intro",
    gradient: "linear-gradient(165deg,#1a0a04 0%,#3a0f02 52%,#7a1e00 100%)",
    duration: 4600,
    lightning: true,
    render: () => (
      <div className="flex flex-col items-center text-center">
        <AresFace size={190} className="aw-pop" />
        <p className={KICKER} style={{ animationDelay: "0.2s" }}>
          Ares Wrapped
        </p>
        <h1 className="mt-2 text-7xl font-black tracking-tighter aw-pop sm:text-8xl">
          {d.year}
        </h1>
        <p className={LEAD} style={{ animationDelay: "0.4s" }}>
          {d.name}, here&apos;s the year you forged — one rep at a time.
        </p>
        <p className={SUB} style={{ animationDelay: "0.6s" }}>
          Tap to begin →
        </p>
      </div>
    ),
  });

  // Workouts
  slides.push({
    key: "workouts",
    gradient: "linear-gradient(160deg,#141414 0%,#2a1206 100%)",
    duration: 5000,
    render: () => (
      <div className="flex flex-col items-center text-center">
        <p className={KICKER}>You answered the call</p>
        <p className={BIG}>
          <CountUp to={d.workouts} />
        </p>
        <p className={LEAD}>workouts, done and dusted.</p>
        <p className={SUB}>
          {d.activeDays} days in the arena across {d.activeMonths} month
          {d.activeMonths === 1 ? "" : "s"} —{" "}
          <span className="font-semibold text-white">{d.hours}</span> hours under
          the iron.
        </p>
      </div>
    ),
  });

  // Volume — the big one, with fire + lightning
  slides.push({
    key: "volume",
    gradient: "linear-gradient(160deg,#7a1e00 0%,#ff520e 58%,#ffab00 100%)",
    duration: 5800,
    lightning: true,
    render: () => (
      <div className="flex flex-col items-center text-center">
        <p className={KICKER}>Total weight moved</p>
        <p className={BIG}>
          <CountUp to={d.volumeKg} dur={1800} />
        </p>
        <p className={LEAD}>kilograms. The earth felt that.</p>
        <p className={SUB}>
          That&apos;s <span className="font-semibold text-white">{tonnes}</span>{" "}
          tonnes — like lifting{" "}
          <span className="font-semibold text-white">{elephants}</span> elephant
          {elephants === 1 ? "" : "s"} over the year. 🐘
        </p>
      </div>
    ),
  });

  // Reps & sets
  slides.push({
    key: "reps",
    gradient: "linear-gradient(160deg,#1a1a1a 0%,#4a0e0e 100%)",
    duration: 4800,
    render: () => (
      <div className="flex flex-col items-center text-center">
        <p className={KICKER}>Rep after rep</p>
        <p className={BIG}>
          <CountUp to={d.totalReps} dur={1600} />
        </p>
        <p className={LEAD}>reps across {d.totalSets.toLocaleString()} sets.</p>
        <p className={SUB}>Every single one chosen. None of them easy.</p>
      </div>
    ),
  });

  // Favourite exercise
  if (d.topExercises[0]) {
    const top = d.topExercises[0];
    slides.push({
      key: "fav-ex",
      gradient: "linear-gradient(160deg,#2a1206 0%,#ff520e 100%)",
      duration: 5400,
      render: () => (
        <div className="flex w-full flex-col items-center text-center">
          <p className={KICKER}>Your weapon of choice</p>
          <h2 className="mt-3 text-4xl font-black leading-tight aw-pop sm:text-5xl">
            {top.name}
          </h2>
          <p className={LEAD}>
            {top.sets} sets · {top.reps.toLocaleString()} reps
          </p>
          {d.topExercises.length > 1 && (
            <div className="mt-6 w-full max-w-xs space-y-2">
              {d.topExercises.slice(1, 4).map((e, i) => (
                <div
                  key={e.name}
                  className="flex items-center justify-between gap-3 rounded-xl bg-black/25 px-4 py-2.5 text-left text-sm aw-rise"
                  style={{ animationDelay: `${0.2 + i * 0.12}s` }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-bold text-white/60">{i + 2}</span>
                    <span className="truncate font-medium">{e.name}</span>
                  </span>
                  <span className="shrink-0 text-white/70">{e.sets} sets</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    });
  }

  // God quote #1
  slides.push({
    key: "quote-1",
    gradient: "linear-gradient(160deg,#0d0d0d 0%,#1a0a04 100%)",
    duration: 5000,
    render: () => (
      <div className="relative flex flex-col items-center text-center">
        <div className="pointer-events-none absolute -top-10 opacity-20">
          <AresFace size={240} float={false} glow={false} />
        </div>
        <p className={KICKER}>Words for the worthy</p>
        <blockquote className="relative mt-6 max-w-sm text-3xl font-black leading-tight aw-pop">
          &ldquo;{q1}&rdquo;
        </blockquote>
      </div>
    ),
  });

  // Archetype — with lightning
  slides.push({
    key: "archetype",
    gradient: "linear-gradient(160deg,#1a1a1a 0%,#7a1e00 100%)",
    duration: 5400,
    lightning: true,
    render: () => (
      <div className="flex flex-col items-center text-center">
        <p className={KICKER}>This year, you were a…</p>
        <h2 className="mt-4 text-5xl font-black leading-none aw-pop sm:text-6xl">
          {d.archetype.title}
        </h2>
        <p className={LEAD}>{d.archetype.blurb}</p>
      </div>
    ),
  });

  // Heaviest lift — god-tier, with lightning
  if (d.heaviest && d.heaviest.weightKg > 0) {
    const h = d.heaviest;
    slides.push({
      key: "heaviest",
      gradient: "linear-gradient(160deg,#232526 0%,#3a1000 100%)",
      duration: 5200,
      lightning: true,
      render: () => (
        <div className="flex flex-col items-center text-center">
          <p className={KICKER}>Your heaviest moment</p>
          <p className={BIG}>
            <CountUp to={h.weightKg} decimals={h.weightKg % 1 === 0 ? 0 : 1} />
            <span className="text-3xl font-bold text-white/70"> kg</span>
          </p>
          <p className={LEAD}>
            for {h.reps} rep{h.reps === 1 ? "" : "s"} — {h.exercise}.
          </p>
          <p className={SUB}>Strength the gods would nod at.</p>
        </div>
      ),
    });
  }

  // Rhythm
  if (d.favouriteDay || d.busiestMonth) {
    slides.push({
      key: "rhythm",
      gradient: "linear-gradient(160deg,#3a0f02 0%,#ff7e00 100%)",
      duration: 5200,
      render: () => (
        <div className="flex flex-col items-center text-center">
          <p className={KICKER}>You had a rhythm</p>
          {d.favouriteDay && (
            <h2 className="mt-3 text-5xl font-black aw-pop sm:text-6xl">
              {d.favouriteDay.name}s
            </h2>
          )}
          <p className={LEAD}>
            {d.favouriteDay
              ? `were your day — ${d.favouriteDay.count} sessions landed on one.`
              : "you kept a steady beat all year."}
          </p>
          {d.busiestMonth && (
            <p className={SUB}>
              And{" "}
              <span className="font-semibold text-white">
                {d.busiestMonth.name}
              </span>{" "}
              was your biggest month, with {d.busiestMonth.count} workouts.
            </p>
          )}
        </div>
      ),
    });
  }

  // Streak
  if (d.longestStreakWeeks >= 2) {
    slides.push({
      key: "streak",
      gradient: "linear-gradient(160deg,#f12711 0%,#f5af19 100%)",
      duration: 4800,
      render: () => (
        <div className="flex flex-col items-center text-center">
          <p className={KICKER}>Your longest streak</p>
          <p className={BIG}>
            <CountUp to={d.longestStreakWeeks} />
          </p>
          <p className={LEAD}>weeks in a row without missing. 🔥</p>
          <p className={SUB}>Discipline is the blade the gods respect.</p>
        </div>
      ),
    });
  }

  // Transformation
  if (weightDelta != null && Math.abs(weightDelta) >= 0.5) {
    const lost = weightDelta > 0;
    slides.push({
      key: "transform",
      gradient: "linear-gradient(160deg,#141414 0%,#e35d05 100%)",
      duration: 6000,
      render: () => (
        <div className="flex flex-col items-center text-center">
          <p className={KICKER}>The transformation</p>
          <div className="mt-4 flex items-center gap-3 aw-rise">
            <span className="text-3xl font-bold text-white/70 line-through">
              {d.weightStartKg} kg
            </span>
            <ChevronRight className="h-6 w-6 text-white/60" />
            <span className="text-4xl font-black">{d.weightEndKg} kg</span>
          </div>
          <p className="mt-6 text-5xl font-black aw-pop">
            {lost ? "−" : "+"}
            <CountUp to={Math.abs(weightDelta)} decimals={1} /> kg
          </p>
          <p className={SUB}>
            {lost
              ? "Momentum you can feel. The marble is taking shape."
              : "You put in the work and your body answered."}
          </p>
        </div>
      ),
    });
  }

  // Nutrition
  if (d.nutritionDays >= 3) {
    slides.push({
      key: "nutrition",
      gradient: "linear-gradient(160deg,#2a1206 0%,#ff8a00 100%)",
      duration: 4600,
      render: () => (
        <div className="flex flex-col items-center text-center">
          <p className={KICKER}>You fuelled it too</p>
          <p className={BIG}>
            <CountUp to={d.mealsLogged} />
          </p>
          <p className={LEAD}>meals logged across {d.nutritionDays} days.</p>
          <p className={SUB}>Training is half of it. You showed up for the rest.</p>
        </div>
      ),
    });
  }

  // Finale — face, logo, recap, quote, share
  slides.push({
    key: "finale",
    gradient: "linear-gradient(160deg,#ff8a00 0%,#ff520e 42%,#120a06 100%)",
    duration: 999999,
    lightning: true,
    render: () => <WrappedFinale d={d} tonnes={tonnes} quote={q2} />,
  });

  return slides;
}

/* ---------------- Finale (recap + share) ---------------- */
function WrappedFinale({
  d,
  tonnes,
  quote,
}: {
  d: WrappedData;
  tonnes: number;
  quote: string;
}) {
  const [copied, setCopied] = useState(false);
  const shareText = `My ${d.year} with Ares 💪 ${d.workouts} workouts · ${tonnes}t lifted · ${d.totalReps.toLocaleString()} reps. This year I was: ${d.archetype.title}. Train like a god.`;

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Ares Wrapped", text: shareText });
        return;
      }
    } catch {
      /* cancelled/unsupported — fall through to copy */
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  const stats: [string, string][] = [
    ["Workouts", d.workouts.toLocaleString()],
    ["Hours", String(d.hours)],
    ["Volume", `${tonnes.toLocaleString()} t`],
    ["Reps", d.totalReps.toLocaleString()],
    ["Top lift", d.topExercises[0]?.name ?? "—"],
    ["You were", d.archetype.title],
  ];

  return (
    <div className="flex w-full flex-col items-center text-center">
      <AresFace size={92} className="aw-pop" />
      <h2 className="mt-3 text-3xl font-black tracking-tight aw-pop">
        Ares Wrapped {d.year}
      </h2>
      <div className="mt-5 grid w-full max-w-sm grid-cols-2 gap-2.5">
        {stats.map(([label, value], i) => (
          <div
            key={label}
            className="rounded-2xl bg-black/25 p-3 text-left aw-rise"
            style={{ animationDelay: `${0.15 + i * 0.08}s` }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
              {label}
            </p>
            <p className="mt-0.5 truncate text-lg font-black">{value}</p>
          </div>
        ))}
      </div>
      <p className="mt-5 max-w-xs text-sm font-semibold italic text-white/80">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="mt-5 flex w-full max-w-sm flex-col gap-2.5">
        <button
          onClick={share}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-base font-bold text-[#c31432]"
        >
          {copied ? (
            <>
              <Check className="h-5 w-5" /> Copied!
            </>
          ) : (
            <>
              <Share2 className="h-5 w-5" /> Share my year
            </>
          )}
        </button>
        <Link
          href="/dashboard"
          className="flex h-12 w-full items-center justify-center rounded-2xl border border-white/40 text-base font-semibold text-white"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}

/* ---------------- Animated embers (brand pattern) ---------------- */
function Embers() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 22 }).map((_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 7,
        dur: 6 + Math.random() * 7,
        size: 3 + Math.random() * 5,
        opacity: 0.25 + Math.random() * 0.4,
        key: i,
      })),
    []
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.key}
          className="aw-ember-piece absolute bottom-0 block rounded-full"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            background: "#ffb27a",
            opacity: p.opacity,
            boxShadow: "0 0 8px 1px rgba(255,122,41,0.8)",
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- Story shell ---------------- */
export function WrappedStory({ data }: { data: WrappedData }) {
  const slides = useMemo(() => buildSlides(data), [data]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const isLast = index === slides.length - 1;

  const next = useCallback(() => {
    setProgress(0);
    setIndex((i) => Math.min(i + 1, slides.length - 1));
  }, [slides.length]);
  const prev = useCallback(() => {
    setProgress(0);
    setIndex((i) => Math.max(i - 1, 0));
  }, []);

  // Auto-advance driven by rAF (pausable; independent of CSS animation so it
  // still paces under prefers-reduced-motion).
  useEffect(() => {
    if (isLast) return;
    const duration = slides[index].duration;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      if (!paused) {
        elapsed += dt;
        const p = Math.min(1, elapsed / duration);
        setProgress(p);
        if (p >= 1) {
          next();
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, paused, isLast, slides, next]);

  // Keyboard controls (desktop).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const slide = slides[index];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden text-white"
      style={{ background: slide.gradient }}
    >
      {/* soft vignette + glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(255,180,120,0.18),transparent_60%)]" />
      {/* animated ember pattern (every slide) */}
      <Embers />
      {/* lightning on the dramatic slides, re-fired per slide */}
      {slide.lightning && <LightningStrike key={slide.key} strikes={3} />}

      {/* progress segments */}
      <div className="absolute inset-x-0 top-0 z-20 flex gap-1.5 p-3">
        {slides.map((s, i) => (
          <div
            key={s.key}
            className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
          >
            <div
              className="h-full rounded-full bg-white"
              style={{
                width:
                  i < index ? "100%" : i === index ? `${progress * 100}%` : "0%",
              }}
            />
          </div>
        ))}
      </div>

      {/* close */}
      <Link
        href="/dashboard"
        aria-label="Close"
        className="absolute right-3 top-7 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm"
      >
        <X className="h-5 w-5" />
      </Link>

      {/* tap zones (hold to pause) */}
      {!isLast && (
        <>
          <button
            aria-label="Previous"
            onClick={prev}
            onPointerDown={() => setPaused(true)}
            onPointerUp={() => setPaused(false)}
            onPointerLeave={() => setPaused(false)}
            className="absolute inset-y-0 left-0 z-10 w-1/3"
          />
          <button
            aria-label="Next"
            onClick={next}
            onPointerDown={() => setPaused(true)}
            onPointerUp={() => setPaused(false)}
            onPointerLeave={() => setPaused(false)}
            className="absolute inset-y-0 right-0 z-10 w-2/3"
          />
        </>
      )}

      {/* slide content — click-through on non-finale slides so a tap anywhere
          advances, like Instagram/Spotify stories. */}
      <div
        key={slide.key}
        className={`relative z-[15] flex w-full max-w-md flex-col items-center px-6 ${
          isLast ? "" : "pointer-events-none"
        }`}
      >
        {slide.render()}
      </div>

      {/* desktop nav arrows */}
      <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 hidden items-center justify-between px-6 sm:flex">
        <button
          onClick={prev}
          disabled={index === 0}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/15 disabled:opacity-0"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={next}
          disabled={isLast}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/15 disabled:opacity-0"
          aria-label="Next slide"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
