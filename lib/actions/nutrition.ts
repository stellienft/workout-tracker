"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { scaleMacros } from "@/lib/nutrition";
import {
  parseRecipeFromHtml,
  isSafeRecipeUrl,
  type ParsedRecipe,
} from "@/lib/recipe-import";

async function auth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const targetsSchema = z.object({
  calories: z.coerce.number().int().min(800).max(8000),
  protein_g: z.coerce.number().int().min(0).max(500),
  carbs_g: z.coerce.number().int().min(0).max(1000),
  fat_g: z.coerce.number().int().min(0).max(400),
});

export async function saveNutritionTargets(input: z.input<typeof targetsSchema>) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = targetsSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };

  const { error } = await supabase.from("nutrition_targets").upsert(
    { user_id: user.id, ...parsed.data, updated_at: new Date().toISOString() },
    { onConflict: "user_id" }
  );
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const };
}

const mealEnum = z.enum(["breakfast", "lunch", "dinner", "snack"]);

/** Add a recipe to a day/meal — macros are computed server-side from the recipe. */
export async function addRecipeToMeal(input: {
  date: string;
  meal: string;
  recipeId: string;
  servings?: number;
}) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      meal: mealEnum,
      recipeId: z.string().uuid(),
      servings: z.coerce.number().min(0.25).max(20).default(1),
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };
  const d = parsed.data;

  const { data: recipe } = await supabase
    .from("recipes")
    .select("title, calories, protein_g, carbs_g, fat_g")
    .eq("id", d.recipeId)
    .maybeSingle();
  if (!recipe) return { ok: false as const, error: "Recipe not found" };

  const m = scaleMacros(recipe, d.servings);
  const { error } = await supabase.from("meal_entries").insert({
    user_id: user.id,
    entry_date: d.date,
    meal: d.meal,
    recipe_id: d.recipeId,
    title: recipe.title,
    servings: d.servings,
    ...m,
  });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const };
}

/** Quick-add a custom food with manually entered macros. */
export async function addCustomFood(input: {
  date: string;
  meal: string;
  title: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      meal: mealEnum,
      title: z.string().min(1).max(120),
      calories: z.coerce.number().int().min(0).max(5000),
      protein_g: z.coerce.number().int().min(0).max(400),
      carbs_g: z.coerce.number().int().min(0).max(600),
      fat_g: z.coerce.number().int().min(0).max(300),
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };
  const d = parsed.data;

  const { error } = await supabase.from("meal_entries").insert({
    user_id: user.id,
    entry_date: d.date,
    meal: d.meal,
    title: d.title,
    calories: d.calories,
    protein_g: d.protein_g,
    carbs_g: d.carbs_g,
    fat_g: d.fat_g,
  });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const };
}

/**
 * Fetch a recipe web page and parse its structured data (schema.org Recipe
 * JSON-LD) into a preview. No DB write — the member confirms before saving.
 */
export async function previewRecipeFromUrl(
  rawUrl: string
): Promise<
  | { ok: true; recipe: ParsedRecipe }
  | { ok: false; error: string }
> {
  const { user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };

  const url = (rawUrl || "").trim();
  if (!url) return { ok: false as const, error: "Paste a recipe link first." };
  if (!isSafeRecipeUrl(url))
    return { ok: false as const, error: "That doesn't look like a valid recipe URL." };

  let html: string;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        // Some sites serve stripped markup to unknown agents; present as a
        // normal browser so the JSON-LD block is included.
        "User-Agent":
          "Mozilla/5.0 (compatible; StellioFitBot/1.0; +https://stellio.com.au)",
        Accept: "text/html,application/xhtml+xml",
      },
    }).finally(() => clearTimeout(timeout));
    if (!res.ok)
      return { ok: false as const, error: `Couldn't load the page (${res.status}).` };
    const type = res.headers.get("content-type") ?? "";
    if (type && !type.includes("html") && !type.includes("xml"))
      return { ok: false as const, error: "That link isn't a web page." };
    // Cap the body so a huge page can't blow up memory.
    html = (await res.text()).slice(0, 2_500_000);
  } catch {
    return { ok: false as const, error: "Couldn't reach that link. Check the URL and try again." };
  }

  const recipe = parseRecipeFromHtml(html, url);
  if (!recipe)
    return {
      ok: false as const,
      error: "Couldn't find a recipe on that page. Try a direct recipe link.",
    };
  return { ok: true as const, recipe };
}

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const parsedRecipeSchema = z.object({
  title: z.string().min(1).max(140),
  imageUrl: z.string().url().max(1000).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
  ingredients: z.array(z.string().max(300)).max(80).default([]),
  steps: z.array(z.string().max(2000)).max(80).default([]),
  calories: z.coerce.number().int().min(0).max(20000).default(0),
  protein_g: z.coerce.number().int().min(0).max(2000).default(0),
  carbs_g: z.coerce.number().int().min(0).max(2000).default(0),
  fat_g: z.coerce.number().int().min(0).max(2000).default(0),
  servings: z.coerce.number().int().min(1).max(100).default(1),
  prepMinutes: z.coerce.number().int().min(0).max(6000).default(0),
  sourceUrl: z.string().url().max(1000),
});

/**
 * Save a link-imported recipe as the member's own recipe (image, ingredients
 * and steps preserved) and add it to a day/meal. The recipe then also shows in
 * their library and can be re-added with any servings.
 */
export async function importRecipeToMeal(input: {
  date: string;
  meal: string;
  servings?: number;
  recipe: z.input<typeof parsedRecipeSchema>;
}) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };

  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      meal: mealEnum,
      servings: z.coerce.number().min(0.25).max(20).default(1),
      recipe: parsedRecipeSchema,
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };
  const d = parsed.data;
  const r = d.recipe;

  // Per-serving macros: nutrition in structured data is for the whole recipe,
  // so divide by the recipe's own yield before we scale to the member's serving.
  const perServing = {
    calories: Math.round(r.calories / r.servings),
    protein_g: Math.round(r.protein_g / r.servings),
    carbs_g: Math.round(r.carbs_g / r.servings),
    fat_g: Math.round(r.fat_g / r.servings),
  };

  const rand = Math.random().toString(36).slice(2, 8);
  const slug = `${slugify(r.title).slice(0, 60) || "recipe"}-${rand}`;

  const { data: saved, error: recipeErr } = await supabase
    .from("recipes")
    .insert({
      slug,
      title: r.title,
      category: "Imported",
      image_url: r.imageUrl ?? null,
      description: r.description ?? null,
      ...perServing,
      servings: 1, // stored macros are already per single serving
      prep_minutes: r.prepMinutes || 15,
      tags: ["imported"],
      ingredients: r.ingredients,
      steps: r.steps,
      source: "user_import",
      source_url: r.sourceUrl,
      owner_id: user.id,
    })
    .select("id, title, calories, protein_g, carbs_g, fat_g")
    .single();
  if (recipeErr || !saved)
    return { ok: false as const, error: recipeErr?.message ?? "Could not save recipe" };

  const m = scaleMacros(saved, d.servings);
  const { error: entryErr } = await supabase.from("meal_entries").insert({
    user_id: user.id,
    entry_date: d.date,
    meal: d.meal,
    recipe_id: saved.id,
    title: saved.title,
    servings: d.servings,
    ...m,
  });
  if (entryErr) return { ok: false as const, error: entryErr.message };

  revalidatePath("/nutrition");
  revalidatePath("/nutrition/recipes");
  return { ok: true as const };
}

export interface MealEstimate {
  title: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: "high" | "medium" | "low";
  note: string | null;
}

const MEAL_PHOTO_SYSTEM =
  "You are a nutrition estimation assistant. Look at the meal photo and estimate the nutrition " +
  "for the whole portion visible. Return ONLY valid JSON with these fields: " +
  "title (a short dish name, e.g. 'Chicken & rice bowl'), calories (kcal, integer), " +
  "protein_g, carbs_g, fat_g (grams, integers), confidence ('high'|'medium'|'low'), " +
  "note (one short caveat about any assumption you made, or null), " +
  "notFood (true only if the image is clearly not food). " +
  "Estimate realistically for the serving shown. No markdown, no explanation.";

/**
 * Estimate a meal's macros from a photo using Claude's vision. The (already
 * client-downscaled) image is passed straight through — nothing is stored. The
 * member reviews and can edit the numbers before adding.
 */
export async function analyzeMealPhoto(
  dataUrl: string
): Promise<{ ok: true; estimate: MealEstimate } | { ok: false; error: string }> {
  const { user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };

  const { getUserPlan } = await import("@/lib/entitlements");
  const { isPro } = await getUserPlan();
  if (!isPro)
    return { ok: false as const, error: "Meal photo scanning is a Pro feature." };

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false as const, error: "Photo scanning isn't configured yet." };

  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl || "");
  if (!m) return { ok: false as const, error: "That doesn't look like a photo." };
  const mediaType = m[1];
  const b64 = m[2];
  if (b64.length > 7_000_000)
    return { ok: false as const, error: "That photo is too large — try again." };

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 500,
        system: MEAL_PHOTO_SYSTEM,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: mediaType, data: b64 } },
              { type: "text", text: "Estimate the nutrition for this meal." },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return { ok: false as const, error: "Couldn't reach the photo analyser." };

    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.filter((c) => c.type === "text").map((c) => c.text).join(" ").trim();
    if (!text) return { ok: false as const, error: "No response from the analyser." };

    let parsed: Record<string, unknown>;
    try {
      const jm = text.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jm ? jm[0] : text);
    } catch {
      return { ok: false as const, error: "Couldn't read that photo. Try a clearer, closer shot." };
    }

    if (parsed.notFood === true || parsed.not_food === true) {
      return { ok: false as const, error: "That doesn't look like food. Try another photo." };
    }

    const clampInt = (v: unknown, max: number) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
    };
    const conf = String(parsed.confidence ?? "medium").toLowerCase();
    const estimate: MealEstimate = {
      title: (String(parsed.title ?? "").trim() || "Meal").slice(0, 120),
      calories: clampInt(parsed.calories, 5000),
      protein_g: clampInt(parsed.protein_g ?? parsed.protein, 400),
      carbs_g: clampInt(parsed.carbs_g ?? parsed.carbs, 600),
      fat_g: clampInt(parsed.fat_g ?? parsed.fat, 300),
      confidence: (["high", "medium", "low"].includes(conf) ? conf : "medium") as MealEstimate["confidence"],
      note: parsed.note ? String(parsed.note).slice(0, 200) : null,
    };
    return { ok: true as const, estimate };
  } catch {
    return { ok: false as const, error: "The analyser is busy. Please try again." };
  }
}

/** Toggle a recipe in the member's favourites. */
export async function toggleRecipeFavorite(recipeId: string) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = z.string().uuid().safeParse(recipeId);
  if (!parsed.success) return { ok: false as const, error: "Invalid" };

  const { data: existing } = await supabase
    .from("recipe_favorites")
    .select("recipe_id")
    .eq("user_id", user.id)
    .eq("recipe_id", parsed.data)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("recipe_favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("recipe_id", parsed.data);
    if (error) return { ok: false as const, error: error.message };
  } else {
    const { error } = await supabase
      .from("recipe_favorites")
      .insert({ user_id: user.id, recipe_id: parsed.data });
    if (error) return { ok: false as const, error: error.message };
  }

  revalidatePath("/nutrition");
  revalidatePath("/nutrition/recipes");
  return { ok: true as const, favorited: !existing };
}

/** Add every meal from a ready-made full-day plan to the member's diary. */
export async function addMealPlanToDay(input: { planId: string; date: string }) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = z
    .object({
      planId: z.string().min(1).max(80),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };

  const { MEAL_PLANS } = await import("@/lib/meal-plans");
  const plan = MEAL_PLANS.find((p) => p.id === parsed.data.planId);
  if (!plan) return { ok: false as const, error: "Plan not found" };

  const rows = plan.meals.map((m) => ({
    user_id: user.id,
    entry_date: parsed.data.date,
    meal: m.slot,
    title: m.title,
    calories: m.calories,
    protein_g: m.protein_g,
    carbs_g: m.carbs_g,
    fat_g: m.fat_g,
  }));

  const { error } = await supabase.from("meal_entries").insert(rows);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const, added: rows.length };
}

/** Add a full-day plan to seven consecutive days, starting from a date. */
export async function addMealPlanWeek(input: { planId: string; startDate: string }) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = z
    .object({
      planId: z.string().min(1).max(80),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };

  const { MEAL_PLANS } = await import("@/lib/meal-plans");
  const plan = MEAL_PLANS.find((p) => p.id === parsed.data.planId);
  if (!plan) return { ok: false as const, error: "Plan not found" };

  const [y, m, d] = parsed.data.startDate.split("-").map(Number);
  const base = Date.UTC(y, m - 1, d);
  const rows = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(base + i * 86_400_000).toISOString().slice(0, 10);
    return plan.meals.map((meal) => ({
      user_id: user.id,
      entry_date: day,
      meal: meal.slot,
      title: meal.title,
      calories: meal.calories,
      protein_g: meal.protein_g,
      carbs_g: meal.carbs_g,
      fat_g: meal.fat_g,
    }));
  }).flat();

  const { error } = await supabase.from("meal_entries").insert(rows);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const, days: 7, added: rows.length };
}

/** Add a 7-day weekly plan (a different menu each day) to the diary. */
export async function addWeeklyPlan(input: { weekId: string; startDate: string }) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = z
    .object({
      weekId: z.string().min(1).max(80),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };

  const { WEEKLY_PLANS } = await import("@/lib/weekly-plans");
  const wk = WEEKLY_PLANS.find((p) => p.id === parsed.data.weekId);
  if (!wk) return { ok: false as const, error: "Plan not found" };

  const [y, m, d] = parsed.data.startDate.split("-").map(Number);
  const base = Date.UTC(y, m - 1, d);
  const rows = wk.days.flatMap((day, i) => {
    const dayDate = new Date(base + i * 86_400_000).toISOString().slice(0, 10);
    return day.meals.map((meal) => ({
      user_id: user.id,
      entry_date: dayDate,
      meal: meal.slot,
      title: meal.title,
      calories: meal.calories,
      protein_g: meal.protein_g,
      carbs_g: meal.carbs_g,
      fat_g: meal.fat_g,
    }));
  });

  const { error } = await supabase.from("meal_entries").insert(rows);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const, days: 7, added: rows.length };
}

export async function deleteMealEntry(id: string) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const { error } = await supabase
    .from("meal_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/nutrition");
  return { ok: true as const };
}

export interface ScannedProduct {
  code: string;
  name: string;
  brand: string | null;
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  servingG: number | null;
  hasMacros: boolean;
}

/**
 * Look up a scanned barcode against Open Food Facts (free, no key). Returns
 * normalised per-100g macros so the client can scale to any quantity.
 */
export async function lookupBarcode(
  code: string
): Promise<
  | { ok: true; product: ScannedProduct }
  | { ok: false; error: "not_found" | "invalid" | "failed" }
> {
  const barcode = (code || "").replace(/\D/g, "");
  if (barcode.length < 6 || barcode.length > 14) return { ok: false, error: "invalid" };

  try {
    const url =
      `https://world.openfoodfacts.org/api/v2/product/${barcode}.json` +
      `?fields=product_name,brands,nutriments,serving_quantity`;
    const res = await fetch(url, {
      headers: { "User-Agent": "StellioFit/1.0 (hello@stellio.com.au)" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return { ok: false, error: "failed" };
    const data = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        brands?: string;
        serving_quantity?: number | string;
        nutriments?: Record<string, number | string>;
      };
    };
    if (data.status !== 1 || !data.product) return { ok: false, error: "not_found" };

    const p = data.product;
    const n = p.nutriments ?? {};
    const num = (v: unknown) => {
      const x = typeof v === "number" ? v : Number(v);
      return Number.isFinite(x) ? x : 0;
    };
    let kcal = num(n["energy-kcal_100g"]);
    if (!kcal && n["energy_100g"]) kcal = num(n["energy_100g"]) / 4.184; // kJ → kcal
    const per100 = {
      kcal: Math.round(kcal),
      protein: Math.round(num(n["proteins_100g"])),
      carbs: Math.round(num(n["carbohydrates_100g"])),
      fat: Math.round(num(n["fat_100g"])),
    };
    const servingRaw = num(p.serving_quantity);
    return {
      ok: true,
      product: {
        code: barcode,
        name: (p.product_name || "").trim() || "Scanned product",
        brand: (p.brands || "").split(",")[0]?.trim() || null,
        per100,
        servingG: servingRaw > 0 ? servingRaw : null,
        hasMacros:
          per100.kcal > 0 || per100.protein > 0 || per100.carbs > 0 || per100.fat > 0,
      },
    };
  } catch {
    return { ok: false, error: "failed" };
  }
}

// ---------------------------------------------------------------------------
// Personal food library + AI text estimate ("type it in and find it")
// ---------------------------------------------------------------------------

export interface MyFood {
  id: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

/**
 * Search the member's personal food library — the foods they've saved or
 * corrected. An empty query returns their most-used foods, so the search tab
 * opens with something useful.
 */
export async function searchMyFoods(
  query: string
): Promise<{ ok: true; foods: MyFood[] } | { ok: false; error: string }> {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const q = (query || "").trim();
  let builder = supabase
    .from("user_foods")
    .select("id, name, calories, protein_g, carbs_g, fat_g")
    .eq("user_id", user.id)
    .order("use_count", { ascending: false })
    .limit(10);
  if (q.length > 0) builder = builder.ilike("name", `%${q}%`);
  const { data, error } = await builder;
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, foods: (data ?? []) as MyFood[] };
}

const userFoodSchema = z.object({
  name: z.string().min(1).max(120),
  calories: z.coerce.number().int().min(0).max(5000),
  protein_g: z.coerce.number().int().min(0).max(400),
  carbs_g: z.coerce.number().int().min(0).max(600),
  fat_g: z.coerce.number().int().min(0).max(300),
  source: z.enum(["manual", "ai", "photo"]).default("manual"),
});

/**
 * Remember a food in the member's personal library. New names are added; an
 * existing one (matched case-insensitively by name) has its macros updated and
 * its use-count bumped — so correcting a food "teaches" it for next time.
 */
export async function saveUserFood(input: z.input<typeof userFoodSchema>) {
  const { supabase, user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };
  const parsed = userFoodSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid" };
  const d = parsed.data;
  const key = d.name.trim().toLowerCase();

  const { data: existing } = await supabase
    .from("user_foods")
    .select("id, use_count")
    .eq("user_id", user.id)
    .eq("name_key", key)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("user_foods")
      .update({
        calories: d.calories,
        protein_g: d.protein_g,
        carbs_g: d.carbs_g,
        fat_g: d.fat_g,
        source: d.source,
        use_count: (existing.use_count as number) + 1,
        last_used_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) return { ok: false as const, error: error.message };
  } else {
    const { error } = await supabase.from("user_foods").insert({
      user_id: user.id,
      name: d.name,
      calories: d.calories,
      protein_g: d.protein_g,
      carbs_g: d.carbs_g,
      fat_g: d.fat_g,
      source: d.source,
    });
    if (error) return { ok: false as const, error: error.message };
  }
  return { ok: true as const };
}

const FOOD_TEXT_SYSTEM =
  "You are a nutrition estimation assistant. Given a short text description of a food or meal " +
  "(with optional quantity), estimate the nutrition for the portion described. Return ONLY valid " +
  "JSON with these fields: title (a clean food name, e.g. 'Grilled chicken breast'), calories " +
  "(kcal, integer), protein_g, carbs_g, fat_g (grams, integers), confidence ('high'|'medium'|'low'), " +
  "note (one short caveat about any assumption such as portion size, or null), " +
  "notFood (true only if the text clearly isn't a food). If no quantity is given, assume one typical " +
  "serving and say so in the note. No markdown, no explanation.";

/**
 * Estimate a food's macros from a typed description using Claude — the
 * "type it in and find it" path when a food isn't already in the member's
 * library. The member reviews and can edit the numbers before adding.
 */
export async function estimateFoodFromText(
  description: string
): Promise<{ ok: true; estimate: MealEstimate } | { ok: false; error: string }> {
  const { user } = await auth();
  if (!user) return { ok: false as const, error: "Not authenticated" };

  const { getUserPlan } = await import("@/lib/entitlements");
  const { isPro } = await getUserPlan();
  if (!isPro) return { ok: false as const, error: "AI food estimates are a Pro feature." };

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { ok: false as const, error: "Food estimates aren't configured yet." };

  const desc = (description || "").trim();
  if (desc.length < 2) return { ok: false as const, error: "Type a food to estimate." };
  if (desc.length > 300) return { ok: false as const, error: "That description is too long." };

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 400,
        system: FOOD_TEXT_SYSTEM,
        messages: [{ role: "user", content: `Estimate the nutrition for: ${desc}` }],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return { ok: false as const, error: "Couldn't reach the estimator." };

    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.filter((c) => c.type === "text").map((c) => c.text).join(" ").trim();
    if (!text) return { ok: false as const, error: "No response from the estimator." };

    let parsed: Record<string, unknown>;
    try {
      const jm = text.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jm ? jm[0] : text);
    } catch {
      return { ok: false as const, error: "Couldn't read that. Try rephrasing the food." };
    }
    if (parsed.notFood === true || parsed.not_food === true)
      return { ok: false as const, error: "That doesn't look like a food." };

    const clampInt = (v: unknown, max: number) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
    };
    const conf = String(parsed.confidence ?? "medium").toLowerCase();
    const estimate: MealEstimate = {
      title: (String(parsed.title ?? "").trim() || desc).slice(0, 120),
      calories: clampInt(parsed.calories, 5000),
      protein_g: clampInt(parsed.protein_g ?? parsed.protein, 400),
      carbs_g: clampInt(parsed.carbs_g ?? parsed.carbs, 600),
      fat_g: clampInt(parsed.fat_g ?? parsed.fat, 300),
      confidence: (["high", "medium", "low"].includes(conf) ? conf : "medium") as MealEstimate["confidence"],
      note: parsed.note ? String(parsed.note).slice(0, 200) : null,
    };
    return { ok: true as const, estimate };
  } catch {
    return { ok: false as const, error: "The estimator is busy. Please try again." };
  }
}
