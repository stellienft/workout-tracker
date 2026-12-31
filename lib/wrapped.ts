import "server-only";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TZ } from "@/lib/timezone";

// "Ares Wrapped" — a Spotify-Wrapped-style year in review built from the
// member's real training + nutrition data. getWrappedData aggregates a whole
// year; getWrappedTeaser is the cheap check the dashboard uses to decide
// whether to surface the card.

/** Minimum completed workouts in a year before a Wrapped is worth showing. */
export const WRAPPED_MIN_WORKOUTS = 8;

export interface WrappedExercise {
  name: string;
  sets: number;
  reps: number;
}

export interface WrappedData {
  year: number;
  name: string;
  // Headline volume
  workouts: number;
  hours: number;
  activeDays: number;
  activeMonths: number;
  totalSets: number;
  totalReps: number;
  volumeKg: number;
  // Highlights
  topExercises: WrappedExercise[];
  topCategory: string | null;
  heaviest: { weightKg: number; reps: number; exercise: string } | null;
  busiestMonth: { name: string; count: number } | null;
  favouriteDay: { name: string; count: number } | null;
  longestStreakWeeks: number;
  // Transformation
  weightStartKg: number | null;
  weightEndKg: number | null;
  // Nutrition
  mealsLogged: number;
  nutritionDays: number;
  // Derived flavour
  archetype: { title: string; blurb: string };
}

export interface WrappedTeaser {
  available: boolean;
  year: number;
  workouts: number;
}

function yearBounds(year: number) {
  return { start: `${year}-01-01`, end: `${year + 1}-01-01` };
}

/** Cheap: just the completed-workout count for a year (for the dashboard card). */
export async function getWrappedTeaser(
  userId: string,
  year: number
): Promise<WrappedTeaser> {
  const supabase = await createClient();
  const { start, end } = yearBounds(year);
  const { count } = await supabase
    .from("workout_sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed")
    .gte("completed_at", start)
    .lt("completed_at", end);
  const workouts = count ?? 0;
  return { available: workouts >= WRAPPED_MIN_WORKOUTS, year, workouts };
}

/** Pick a playful athlete archetype from the year's training shape. */
function deriveArchetype(input: {
  topExercise: string | null;
  topCategory: string | null;
  volumeKg: number;
  heaviestKg: number;
  favouriteDay: string | null;
}): { title: string; blurb: string } {
  const ex = (input.topExercise ?? "").toLowerCase();
  const leggy = /\b(leg|squat|quad|press|curl|lunge|hamstring|calf|glute)\b/.test(ex);
  const pushy = /\b(bench|chest|shoulder|press|tricep|fly|dip)\b/.test(ex);
  const pully = /\b(row|pull|lat|deadlift|back|curl)\b/.test(ex);

  if (leggy)
    return {
      title: "Leg Day Legend",
      blurb: "You never skipped them. The quads remember.",
    };
  if (input.heaviestKg >= 180)
    return {
      title: "The Powerhouse",
      blurb: "You chased heavy and caught it.",
    };
  if (pushy)
    return { title: "Press Machine", blurb: "Chest and shoulders led the charge." };
  if (pully)
    return { title: "Back Attack", blurb: "You built a back worth turning around for." };
  if (input.volumeKg >= 200_000)
    return { title: "The Workhorse", blurb: "Relentless. The volume speaks for itself." };
  return { title: "The Consistent One", blurb: "Showed up, did the work, repeat." };
}

export async function getWrappedData(
  userId: string,
  year: number,
  opts: { name?: string; timezone?: string | null } = {}
): Promise<WrappedData | null> {
  const supabase = await createClient();
  const tz = opts.timezone || DEFAULT_TZ;
  const { start, end } = yearBounds(year);

  // 1. Completed sessions in the year.
  const { data: sessions } = await supabase
    .from("workout_sessions")
    .select("id, completed_at, total_seconds")
    .eq("user_id", userId)
    .eq("status", "completed")
    .gte("completed_at", start)
    .lt("completed_at", end);

  const sess = sessions ?? [];
  if (sess.length < WRAPPED_MIN_WORKOUTS) return null;

  const sessionIds = sess.map((s) => s.id as string);

  // 2. Set logs for those sessions (fetched in chunks to stay under IN limits).
  type SetRow = { exercise_id: string | null; weight_kg: number | null; reps: number | null };
  const setRows: SetRow[] = [];
  for (let i = 0; i < sessionIds.length; i += 200) {
    const chunk = sessionIds.slice(i, i + 200);
    const { data } = await supabase
      .from("set_logs")
      .select("exercise_id, weight_kg, reps, completed")
      .in("session_id", chunk);
    for (const r of data ?? []) {
      if (r.completed === false) continue;
      setRows.push({
        exercise_id: (r.exercise_id as string) ?? null,
        weight_kg: r.weight_kg as number | null,
        reps: r.reps as number | null,
      });
    }
  }

  // 3. Resolve exercise names/categories for the ids we saw.
  const exIds = Array.from(
    new Set(setRows.map((r) => r.exercise_id).filter(Boolean) as string[])
  );
  const exMap = new Map<string, { name: string; category: string | null }>();
  for (let i = 0; i < exIds.length; i += 300) {
    const chunk = exIds.slice(i, i + 300);
    const { data } = await supabase
      .from("exercises")
      .select("id, name, category")
      .in("id", chunk);
    for (const e of data ?? [])
      exMap.set(e.id as string, {
        name: (e.name as string) ?? "Exercise",
        category: (e.category as string) ?? null,
      });
  }

  // 4. Aggregate.
  let totalReps = 0;
  let volumeKg = 0;
  let heaviest: WrappedData["heaviest"] = null;
  const byExercise = new Map<string, { sets: number; reps: number }>();
  const byCategory = new Map<string, number>();

  for (const r of setRows) {
    const reps = r.reps ?? 0;
    totalReps += reps;
    if (r.weight_kg != null && r.reps != null) volumeKg += r.weight_kg * r.reps;
    const info = r.exercise_id ? exMap.get(r.exercise_id) : undefined;
    const name = info?.name ?? "Exercise";
    const agg = byExercise.get(name) ?? { sets: 0, reps: 0 };
    agg.sets += 1;
    agg.reps += reps;
    byExercise.set(name, agg);
    const cat = info?.category ?? null;
    if (cat) byCategory.set(cat, (byCategory.get(cat) ?? 0) + 1);
    if (r.weight_kg != null && (!heaviest || r.weight_kg > heaviest.weightKg)) {
      heaviest = { weightKg: r.weight_kg, reps: r.reps ?? 0, exercise: name };
    }
  }

  const topExercises: WrappedExercise[] = Array.from(byExercise.entries())
    .map(([name, v]) => ({ name, sets: v.sets, reps: v.reps }))
    .sort((a, b) => b.sets - a.sets)
    .slice(0, 5);

  const topCategory =
    Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // 5. Rhythm — busiest month + favourite weekday (in the member's timezone).
  const monthFmt = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: tz });
  const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: tz });
  const dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz }); // YYYY-MM-DD
  const byMonth = new Map<string, number>();
  const byDay = new Map<string, number>();
  const activeDates = new Set<string>();
  let totalSeconds = 0;

  for (const s of sess) {
    totalSeconds += (s.total_seconds as number) ?? 0;
    const d = new Date(s.completed_at as string);
    const m = monthFmt.format(d);
    const dow = dayFmt.format(d);
    byMonth.set(m, (byMonth.get(m) ?? 0) + 1);
    byDay.set(dow, (byDay.get(dow) ?? 0) + 1);
    activeDates.add(dateFmt.format(d));
  }

  const busiestMonth = (() => {
    const top = Array.from(byMonth.entries()).sort((a, b) => b[1] - a[1])[0];
    return top ? { name: top[0], count: top[1] } : null;
  })();
  const favouriteDay = (() => {
    const top = Array.from(byDay.entries()).sort((a, b) => b[1] - a[1])[0];
    return top ? { name: top[0], count: top[1] } : null;
  })();
  const activeMonths = byMonth.size;

  // Longest streak of consecutive calendar weeks with at least one workout.
  const weekStarts = new Set<number>();
  for (const dstr of activeDates) {
    const d = new Date(dstr + "T00:00:00Z");
    const dow = d.getUTCDay(); // 0 = Sun
    const diff = (dow + 6) % 7; // days since Monday
    weekStarts.add(d.getTime() - diff * 86_400_000);
  }
  const sortedWeeks = Array.from(weekStarts).sort((a, b) => a - b);
  let longestStreakWeeks = sortedWeeks.length ? 1 : 0;
  let run = longestStreakWeeks;
  for (let i = 1; i < sortedWeeks.length; i++) {
    if (sortedWeeks[i] - sortedWeeks[i - 1] === 7 * 86_400_000) {
      run += 1;
      longestStreakWeeks = Math.max(longestStreakWeeks, run);
    } else {
      run = 1;
    }
  }

  // 6. Transformation — first/last bodyweight reading in the year.
  const [{ data: firstW }, { data: lastW }] = await Promise.all([
    supabase
      .from("body_metrics")
      .select("weight_kg")
      .eq("user_id", userId)
      .not("weight_kg", "is", null)
      .gte("recorded_on", start)
      .lt("recorded_on", end)
      .order("recorded_on", { ascending: true })
      .limit(1),
    supabase
      .from("body_metrics")
      .select("weight_kg")
      .eq("user_id", userId)
      .not("weight_kg", "is", null)
      .gte("recorded_on", start)
      .lt("recorded_on", end)
      .order("recorded_on", { ascending: false })
      .limit(1),
  ]);

  // 7. Nutrition — meals + days logged.
  const { data: meals } = await supabase
    .from("meal_entries")
    .select("entry_date")
    .eq("user_id", userId)
    .gte("entry_date", start)
    .lt("entry_date", end);
  const nutritionDays = new Set((meals ?? []).map((m) => m.entry_date as string)).size;

  const archetype = deriveArchetype({
    topExercise: topExercises[0]?.name ?? null,
    topCategory,
    volumeKg,
    heaviestKg: heaviest?.weightKg ?? 0,
    favouriteDay: favouriteDay?.name ?? null,
  });

  return {
    year,
    name: opts.name || "Athlete",
    workouts: sess.length,
    hours: Math.round((totalSeconds / 3600) * 10) / 10,
    activeDays: activeDates.size,
    activeMonths,
    totalSets: setRows.length,
    totalReps,
    volumeKg: Math.round(volumeKg),
    topExercises,
    topCategory,
    heaviest,
    busiestMonth,
    favouriteDay,
    longestStreakWeeks,
    weightStartKg: (firstW?.[0]?.weight_kg as number | null) ?? null,
    weightEndKg: (lastW?.[0]?.weight_kg as number | null) ?? null,
    mealsLogged: (meals ?? []).length,
    nutritionDays,
    archetype,
  };
}
