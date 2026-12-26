"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Search,
  Trash2,
  Clock,
  SlidersHorizontal,
  ScanLine,
  Link2,
  ChefHat,
  Camera,
  Wand2,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { MEAL_SLOTS, RECIPE_CATEGORIES, type MacroTargets } from "@/lib/nutrition";
import {
  NutritionSetup,
  type SetupScan,
  type SetupProfile,
} from "@/components/nutrition/nutrition-setup";
import {
  addRecipeToMeal,
  addCustomFood,
  deleteMealEntry,
  saveNutritionTargets,
  lookupBarcode,
  previewRecipeFromUrl,
  importRecipeToMeal,
  analyzeMealPhoto,
  searchMyFoods,
  saveUserFood,
  estimateFoodFromText,
  type ScannedProduct,
  type MealEstimate,
  type MyFood,
} from "@/lib/actions/nutrition";
import type { ParsedRecipe } from "@/lib/recipe-import";
import { BarcodeScanner } from "@/components/nutrition/barcode-scanner";

interface Entry {
  id: string;
  meal: string;
  title: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  servings: number;
}
interface Recipe {
  id: string;
  title: string;
  category: string;
  image_url: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  prep_minutes: number;
}

const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

type AddTab = "find" | "recipes" | "link" | "photo" | "custom" | "scan";

function shiftDate(date: string, days: number) {
  const d = new Date(date + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function NutritionDashboard({
  date,
  today,
  targets,
  suggested,
  hasSavedTargets,
  entries,
  recipes,
  favoriteIds,
  setupScan,
  setupProfile,
  initialAdd,
}: {
  date: string;
  today: string;
  targets: MacroTargets;
  suggested: MacroTargets;
  hasSavedTargets: boolean;
  entries: Entry[];
  recipes: Recipe[];
  favoriteIds: string[];
  setupScan: SetupScan | null;
  setupProfile: SetupProfile;
  initialAdd?: { meal: string; tab: AddTab } | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [addFor, setAddFor] = useState<string | null>(null);
  const [addTab, setAddTab] = useState<AddTab | undefined>(undefined);
  const [editingTargets, setEditingTargets] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);

  // Open the add sheet straight away when deep-linked from the dashboard
  // quick-log card (?add=photo). Runs once on mount.
  useEffect(() => {
    if (initialAdd) {
      setAddTab(initialAdd.tab);
      setAddFor(initialAdd.meal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(() => {
    return entries.reduce(
      (t, e) => ({
        calories: t.calories + e.calories,
        protein_g: t.protein_g + e.protein_g,
        carbs_g: t.carbs_g + e.carbs_g,
        fat_g: t.fat_g + e.fat_g,
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
    );
  }, [entries]);

  const isToday = date === today;
  const dateLabel = new Date(date + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  function go(days: number) {
    router.push(`/nutrition?date=${shiftDate(date, days)}`);
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteMealEntry(id);
      if (res.ok) router.refresh();
      else toast(res.error ?? "Could not remove", "error");
    });
  }

  return (
    <div className="space-y-6">
      {/* Date navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => go(-1)}
          className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          aria-label="Previous day"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="font-semibold">{isToday ? "Today" : dateLabel}</p>
          {!isToday && <p className="text-xs text-[var(--text-muted)]">{dateLabel}</p>}
        </div>
        <button
          onClick={() => go(1)}
          className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          aria-label="Next day"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Setup banner — shown until the member has calculated their targets */}
      {!hasSavedTargets && (
        <button
          onClick={() => setSetupOpen(true)}
          className="flex w-full items-center gap-3 rounded-[var(--radius-card)] border border-[var(--border-active)] bg-[var(--accent-muted)] p-4 text-left transition hover:brightness-105"
        >
          <span className="rounded-xl bg-[var(--accent-primary)]/15 p-2.5 text-[var(--accent-primary)]">
            <Wand2 className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Set up your daily goals</span>
            <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
              {setupScan?.lean_mass_kg
                ? "Work out your calories & protein — straight from your body-composition scan."
                : "Work out your calories & protein from your details in under a minute."}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
        </button>
      )}

      {/* Macro summary */}
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)] p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Daily macros</p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSetupOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:brightness-110"
            >
              <Wand2 className="h-3.5 w-3.5" /> Set up
            </button>
            <button
              onClick={() => setEditingTargets((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MacroBar label="Calories" unit="kcal" value={totals.calories} target={targets.calories} />
          <MacroBar label="Protein" unit="g" value={totals.protein_g} target={targets.protein_g} />
          <MacroBar label="Carbs" unit="g" value={totals.carbs_g} target={targets.carbs_g} />
          <MacroBar label="Fat" unit="g" value={totals.fat_g} target={targets.fat_g} />
        </div>

        {editingTargets && (
          <TargetsEditor
            targets={targets}
            suggested={suggested}
            hasSaved={hasSavedTargets}
            onClose={() => setEditingTargets(false)}
          />
        )}
      </div>

      {/* Meals */}
      <div className="space-y-4">
        {MEAL_SLOTS.map((slot) => {
          const slotEntries = entries.filter((e) => e.meal === slot);
          return (
            <div
              key={slot}
              className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-primary)]"
            >
              <div className="flex items-center justify-between p-4">
                <p className="font-semibold">{MEAL_LABELS[slot]}</p>
                <button
                  onClick={() => setAddFor(slot)}
                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-active)]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              {slotEntries.length > 0 && (
                <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                  {slotEntries.map((e) => (
                    <div key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.title}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {e.calories} kcal · {e.protein_g}p / {e.carbs_g}c / {e.fat_g}f
                          {e.servings !== 1 ? ` · ${e.servings}×` : ""}
                        </p>
                      </div>
                      <button
                        onClick={() => remove(e.id)}
                        disabled={pending}
                        aria-label="Remove"
                        className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {addFor && (
        <AddModal
          date={date}
          meal={addFor}
          recipes={recipes}
          favoriteIds={favoriteIds}
          initialTab={addTab}
          onClose={() => {
            setAddFor(null);
            setAddTab(undefined);
          }}
          onDone={() => {
            setAddFor(null);
            setAddTab(undefined);
            router.refresh();
          }}
        />
      )}

      {setupOpen && (
        <NutritionSetup
          scan={setupScan}
          profile={setupProfile}
          onClose={() => setSetupOpen(false)}
        />
      )}
    </div>
  );
}

function MacroBar({
  label,
  unit,
  value,
  target,
}: {
  label: string;
  unit: string;
  value: number;
  target: number;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const over = value > target && target > 0;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-[var(--text-secondary)]">{label}</span>
        <span className="text-xs text-[var(--text-muted)]">
          {value}/{target}
          {unit === "g" ? "g" : ""}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
        <div
          className={cn(
            "h-full rounded-full",
            over ? "bg-[var(--danger)]" : "bg-[var(--accent-primary)]"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function TargetsEditor({
  targets,
  suggested,
  hasSaved,
  onClose,
}: {
  targets: MacroTargets;
  suggested: MacroTargets;
  hasSaved: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [t, setT] = useState<MacroTargets>(targets);

  function set(key: keyof MacroTargets, v: string) {
    setT((cur) => ({ ...cur, [key]: Number(v) || 0 }));
  }
  function save() {
    startTransition(async () => {
      const res = await saveNutritionTargets(t);
      if (res.ok) {
        toast("Targets saved.", "success");
        onClose();
        router.refresh();
      } else {
        toast(res.error ?? "Could not save", "error");
      }
    });
  }

  const fields: [keyof MacroTargets, string][] = [
    ["calories", "Calories"],
    ["protein_g", "Protein (g)"],
    ["carbs_g", "Carbs (g)"],
    ["fat_g", "Fat (g)"],
  ];

  return (
    <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
      {!hasSaved && (
        <p className="text-xs text-[var(--text-muted)]">
          Suggested from your goal and body weight — tweak anything and save.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {fields.map(([key, label]) => (
          <label key={key} className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            {label}
            <input
              type="number"
              value={t[key]}
              onChange={(e) => set(key, e.target.value)}
              className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={pending} size="sm">
          {pending ? "Saving…" : "Save targets"}
        </Button>
        <button
          onClick={() => setT(suggested)}
          className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Use suggested
        </button>
      </div>
    </div>
  );
}

function AddModal({
  date,
  meal,
  recipes,
  favoriteIds,
  initialTab,
  onClose,
  onDone,
}: {
  date: string;
  meal: string;
  recipes: Recipe[];
  favoriteIds: string[];
  initialTab?: AddTab;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<AddTab>(initialTab ?? "recipes");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [servings, setServings] = useState(1);
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const FAV = "★ Favourites";

  // Custom
  const [cTitle, setCTitle] = useState("");
  const [cKcal, setCKcal] = useState("");
  const [cP, setCP] = useState("");
  const [cC, setCC] = useState("");
  const [cF, setCF] = useState("");

  // Scan
  const [scanBusy, setScanBusy] = useState(false);
  const [scanned, setScanned] = useState<ScannedProduct | null>(null);
  const [grams, setGrams] = useState("100");

  // Link import
  const [url, setUrl] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [parsed, setParsed] = useState<ParsedRecipe | null>(null);
  const [importServings, setImportServings] = useState(1);

  // Photo (AI) estimate
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [phTitle, setPhTitle] = useState("");
  const [phKcal, setPhKcal] = useState("");
  const [phP, setPhP] = useState("");
  const [phC, setPhC] = useState("");
  const [phF, setPhF] = useState("");

  // Find / describe: personal library search + AI text estimate
  const [fdQuery, setFdQuery] = useState("");
  const [fdBusy, setFdBusy] = useState(false);
  const [fdAiBusy, setFdAiBusy] = useState(false);
  const [fdFoods, setFdFoods] = useState<MyFood[]>([]);
  const [fdSearched, setFdSearched] = useState(false);
  const [fdEstimate, setFdEstimate] = useState<MealEstimate | null>(null);
  const [fdTitle, setFdTitle] = useState("");
  const [fdKcal, setFdKcal] = useState("");
  const [fdP, setFdP] = useState("");
  const [fdC, setFdC] = useState("");
  const [fdF, setFdF] = useState("");
  const [fdRemember, setFdRemember] = useState(true);

  // Downscale a chosen photo to keep the upload small (and cheap to analyse).
  async function fileToDataUrl(file: File): Promise<string> {
    const bitmap = await createImageBitmap(file);
    const max = 1024;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  function onPhotoChosen(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setEstimate(null);
    fileToDataUrl(file)
      .then((dataUrl) => {
        setPhotoPreview(dataUrl);
        startTransition(async () => {
          const res = await analyzeMealPhoto(dataUrl);
          setPhotoBusy(false);
          if (res.ok) {
            const e = res.estimate;
            setEstimate(e);
            setPhTitle(e.title);
            setPhKcal(String(e.calories));
            setPhP(String(e.protein_g));
            setPhC(String(e.carbs_g));
            setPhF(String(e.fat_g));
          } else {
            setPhotoPreview(null);
            toast(res.error, "error");
          }
        });
      })
      .catch(() => {
        setPhotoBusy(false);
        setPhotoPreview(null);
        toast("Couldn't read that image. Try another.", "error");
      });
  }

  function resetPhoto() {
    setPhotoPreview(null);
    setEstimate(null);
  }

  function addPhotoMeal() {
    startTransition(async () => {
      const res = await addCustomFood({
        date,
        meal,
        title: phTitle.trim() || "Meal",
        calories: Number(phKcal) || 0,
        protein_g: Number(phP) || 0,
        carbs_g: Number(phC) || 0,
        fat_g: Number(phF) || 0,
      });
      if (res.ok) {
        // Remember the (possibly corrected) photo result so it's a one-tap
        // match next time — this is how the photo tracker "learns".
        await saveUserFood({
          name: phTitle.trim() || "Meal",
          calories: Number(phKcal) || 0,
          protein_g: Number(phP) || 0,
          carbs_g: Number(phC) || 0,
          fat_g: Number(phF) || 0,
          source: "photo",
        });
        toast("Added to " + meal, "success");
        onDone();
      } else {
        toast(res.error ?? "Could not add", "error");
      }
    });
  }

  function fetchLink() {
    const link = url.trim();
    if (!link) return;
    setImportBusy(true);
    startTransition(async () => {
      const res = await previewRecipeFromUrl(link);
      setImportBusy(false);
      if (res.ok) {
        setParsed(res.recipe);
        setImportServings(1);
      } else {
        toast(res.error, "error");
      }
    });
  }

  function addImported() {
    if (!parsed) return;
    startTransition(async () => {
      const res = await importRecipeToMeal({
        date,
        meal,
        servings: importServings,
        recipe: parsed,
      });
      if (res.ok) {
        toast("Added to " + meal, "success");
        onDone();
      } else {
        toast(res.error ?? "Could not add", "error");
      }
    });
  }

  function handleBarcode(code: string) {
    setScanBusy(true);
    startTransition(async () => {
      const res = await lookupBarcode(code);
      setScanBusy(false);
      if (res.ok) {
        setScanned(res.product);
        setGrams(String(res.product.servingG ?? 100));
      } else {
        toast(
          res.error === "not_found"
            ? "No product found for that barcode."
            : "Couldn't look up that barcode.",
          "error"
        );
      }
    });
  }

  function addScanned() {
    if (!scanned) return;
    const g = Math.max(0, Number(grams) || 0);
    const f = g / 100;
    startTransition(async () => {
      const res = await addCustomFood({
        date,
        meal,
        title: scanned.brand ? `${scanned.name} (${scanned.brand})` : scanned.name,
        calories: Math.round(scanned.per100.kcal * f),
        protein_g: Math.round(scanned.per100.protein * f),
        carbs_g: Math.round(scanned.per100.carbs * f),
        fat_g: Math.round(scanned.per100.fat * f),
      });
      if (res.ok) {
        toast("Added to " + meal, "success");
        onDone();
      } else {
        toast(res.error ?? "Could not add", "error");
      }
    });
  }

  // --- Find / describe (personal library + AI text estimate) ---
  async function runFind() {
    setFdBusy(true);
    setFdEstimate(null);
    const res = await searchMyFoods(fdQuery.trim());
    setFdBusy(false);
    setFdSearched(true);
    setFdFoods(res.ok ? res.foods : []);
  }

  // Load the member's most-used foods as soon as the Search tab opens.
  useEffect(() => {
    if (tab === "find" && !fdSearched) runFind();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function logFood(
    food: { title: string; calories: number; protein_g: number; carbs_g: number; fat_g: number },
    remember: boolean,
    source: "manual" | "ai" | "photo"
  ) {
    if (food.title.trim().length < 1) {
      toast("Give the food a name", "error");
      return;
    }
    startTransition(async () => {
      const res = await addCustomFood({
        date,
        meal,
        title: food.title.trim(),
        calories: food.calories,
        protein_g: food.protein_g,
        carbs_g: food.carbs_g,
        fat_g: food.fat_g,
      });
      if (!res.ok) {
        toast(res.error ?? "Could not add", "error");
        return;
      }
      if (remember) {
        await saveUserFood({
          name: food.title.trim(),
          calories: food.calories,
          protein_g: food.protein_g,
          carbs_g: food.carbs_g,
          fat_g: food.fat_g,
          source,
        });
      }
      toast("Added to " + meal, "success");
      onDone();
    });
  }

  async function estimateFind() {
    const query = fdQuery.trim();
    if (query.length < 2) {
      toast("Type a food to estimate", "error");
      return;
    }
    setFdAiBusy(true);
    const res = await estimateFoodFromText(query);
    setFdAiBusy(false);
    if (!res.ok) {
      toast(res.error ?? "Could not estimate", "error");
      return;
    }
    const e = res.estimate;
    setFdEstimate(e);
    setFdTitle(e.title);
    setFdKcal(String(e.calories));
    setFdP(String(e.protein_g));
    setFdC(String(e.carbs_g));
    setFdF(String(e.fat_g));
  }

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return recipes.filter((r) => {
      if (cat === FAV && !favSet.has(r.id)) return false;
      if (cat && cat !== FAV && r.category !== cat) return false;
      if (query && !r.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [recipes, q, cat, favSet]);

  // Infinite scroll: render a growing window instead of the whole list at once.
  const PAGE = 12;
  const [visible, setVisible] = useState(PAGE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset the window whenever the filters change or the list shrinks.
  useEffect(() => {
    setVisible(PAGE);
  }, [q, cat]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible((v) => (v < filtered.length ? v + PAGE : v));
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [filtered.length]);

  const shown = filtered.slice(0, visible);

  function addRecipe() {
    if (!selected) return;
    startTransition(async () => {
      const res = await addRecipeToMeal({
        date,
        meal,
        recipeId: selected.id,
        servings,
      });
      if (res.ok) {
        toast("Added to " + meal, "success");
        onDone();
      } else {
        toast(res.error ?? "Could not add", "error");
      }
    });
  }

  function addCustom() {
    startTransition(async () => {
      const res = await addCustomFood({
        date,
        meal,
        title: cTitle,
        calories: Number(cKcal) || 0,
        protein_g: Number(cP) || 0,
        carbs_g: Number(cC) || 0,
        fat_g: Number(cF) || 0,
      });
      if (res.ok) {
        toast("Added to " + meal, "success");
        onDone();
      } else {
        toast(res.error ?? "Could not add", "error");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 sm:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[var(--radius-card)] bg-[var(--surface-primary)] sm:rounded-[var(--radius-card)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] p-4">
          <p className="font-bold capitalize">Add to {meal}</p>
          <button onClick={onClose} aria-label="Close">
            <X className="h-5 w-5 text-[var(--text-muted)]" />
          </button>
        </div>

        {selected ? (
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selected.image_url ?? ""}
                alt=""
                className="h-16 w-16 rounded-xl bg-[var(--surface-secondary)] object-cover"
              />
              <div>
                <p className="font-semibold">{selected.title}</p>
                <p className="text-xs capitalize text-[var(--text-muted)]">
                  {selected.calories > 0
                    ? `${selected.calories} kcal · ${selected.protein_g}p / ${selected.carbs_g}c / ${selected.fat_g}f per serving`
                    : `${selected.category} · no macro data`}
                </p>
              </div>
            </div>
            <label className="flex items-center gap-3 text-sm">
              Servings
              <input
                type="number"
                min={0.25}
                step={0.25}
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="h-11 w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
              />
            </label>
            <div className="flex gap-2">
              <Button onClick={addRecipe} disabled={pending} size="lg" className="flex-1">
                {pending ? "Adding…" : "Add"}
              </Button>
              <Button onClick={() => setSelected(null)} variant="secondary" size="lg">
                Back
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] p-3">
              {(["find", "recipes", "photo", "link", "custom", "scan"] as const).map((tb) => (
                <button
                  key={tb}
                  onClick={() => setTab(tb)}
                  className={cn(
                    "flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium sm:text-sm",
                    tab === tb
                      ? "bg-[var(--accent-muted)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)]"
                  )}
                >
                  {tb === "find" && <Search className="h-4 w-4" />}
                  {tb === "scan" && <ScanLine className="h-4 w-4" />}
                  {tb === "link" && <Link2 className="h-4 w-4" />}
                  {tb === "photo" && <Camera className="h-4 w-4" />}
                  {tb === "find"
                    ? "Search"
                    : tb === "custom"
                      ? "Quick add"
                      : tb === "scan"
                        ? "Scan"
                        : tb === "link"
                          ? "Link"
                          : tb === "photo"
                            ? "Photo"
                            : "Recipes"}
                </button>
              ))}
            </div>

            {tab === "find" ? (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="space-y-2 border-b border-[var(--border-subtle)] p-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      value={fdQuery}
                      onChange={(e) => setFdQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") runFind();
                      }}
                      placeholder="Search your foods, or type a food…"
                      className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-active)] focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={runFind}
                      disabled={fdBusy}
                      variant="secondary"
                      className="flex-1"
                    >
                      {fdBusy ? "Searching…" : "My foods"}
                    </Button>
                    <Button
                      onClick={estimateFind}
                      disabled={fdAiBusy || fdQuery.trim().length < 2}
                      className="flex-1"
                    >
                      <Wand2 className="mr-1.5 h-4 w-4" />
                      {fdAiBusy ? "Estimating…" : "AI estimate"}
                    </Button>
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-3">
                  {/* AI estimate — review & edit before adding */}
                  {fdEstimate && (
                    <div className="space-y-3 rounded-xl border border-[var(--border-active)] bg-[var(--accent-muted)] p-3">
                      <div className="flex items-center justify-between">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)]">
                          <Wand2 className="h-4 w-4" /> AI estimate
                        </p>
                        <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                          {fdEstimate.confidence} confidence
                        </span>
                      </div>
                      <input
                        value={fdTitle}
                        onChange={(e) => setFdTitle(e.target.value)}
                        placeholder="Food name"
                        className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-active)] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ["Calories", fdKcal, setFdKcal],
                            ["Protein (g)", fdP, setFdP],
                            ["Carbs (g)", fdC, setFdC],
                            ["Fat (g)", fdF, setFdF],
                          ] as const
                        ).map(([label, val, setter]) => (
                          <label
                            key={label}
                            className="flex flex-col gap-1 text-xs text-[var(--text-muted)]"
                          >
                            {label}
                            <input
                              type="number"
                              value={val}
                              onChange={(e) => setter(e.target.value)}
                              className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
                            />
                          </label>
                        ))}
                      </div>
                      {fdEstimate.note && (
                        <p className="text-xs text-[var(--text-muted)]">{fdEstimate.note}</p>
                      )}
                      <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={fdRemember}
                          onChange={(e) => setFdRemember(e.target.checked)}
                          className="h-4 w-4 accent-[var(--accent-primary)]"
                        />
                        Save to my foods (so it&apos;s remembered next time)
                      </label>
                      <Button
                        onClick={() =>
                          logFood(
                            {
                              title: fdTitle,
                              calories: Number(fdKcal) || 0,
                              protein_g: Number(fdP) || 0,
                              carbs_g: Number(fdC) || 0,
                              fat_g: Number(fdF) || 0,
                            },
                            fdRemember,
                            "ai"
                          )
                        }
                        disabled={pending || fdTitle.trim().length < 1}
                        size="lg"
                        className="w-full"
                      >
                        {pending ? "Adding…" : "Add to " + meal}
                      </Button>
                    </div>
                  )}

                  {/* Saved foods (personal library) */}
                  {fdFoods.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        {fdQuery.trim() ? "Your matching foods" : "Your foods"}
                      </p>
                      {fdFoods.map((f) => (
                        <button
                          key={f.id}
                          onClick={() =>
                            logFood(
                              {
                                title: f.name,
                                calories: f.calories,
                                protein_g: f.protein_g,
                                carbs_g: f.carbs_g,
                                fat_g: f.fat_g,
                              },
                              true,
                              "manual"
                            )
                          }
                          disabled={pending}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-left hover:border-[var(--border-active)]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{f.name}</span>
                            <span className="block text-xs text-[var(--text-muted)]">
                              {f.calories} kcal · {f.protein_g}g P · {f.carbs_g}g C · {f.fat_g}g F
                            </span>
                          </span>
                          <Plus className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    fdSearched &&
                    !fdEstimate && (
                      <p className="p-4 text-center text-sm text-[var(--text-muted)]">
                        {fdQuery.trim()
                          ? "No saved food matches — try an AI estimate."
                          : "No saved foods yet. Foods you log here are remembered for one-tap re-adding."}
                      </p>
                    )
                  )}
                </div>
              </div>
            ) : tab === "recipes" ? (
              <>
                <div className="space-y-2 border-b border-[var(--border-subtle)] p-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search recipes…"
                      className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-active)] focus:outline-none"
                    />
                  </div>
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                    <FilterChip active={!cat} onClick={() => setCat(null)} label="All" />
                    <FilterChip
                      active={cat === FAV}
                      onClick={() => setCat(cat === FAV ? null : FAV)}
                      label={FAV}
                    />
                    {RECIPE_CATEGORIES.map((c) => (
                      <FilterChip
                        key={c}
                        active={cat === c}
                        onClick={() => setCat(cat === c ? null : c)}
                        label={c}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  <div className="grid grid-cols-2 gap-3">
                    {shown.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => {
                          setSelected(r);
                          setServings(1);
                        }}
                        className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-left"
                      >
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={r.image_url ?? ""}
                            alt=""
                            loading="lazy"
                            className="h-24 w-full bg-[var(--surface-elevated)] object-cover"
                          />
                          {r.calories > 0 && (
                            <span className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                              <Flame className="h-2.5 w-2.5" />
                              {r.calories}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="line-clamp-2 text-xs font-medium">{r.title}</p>
                          <p className="mt-1 flex items-center gap-1 text-[10px] capitalize text-[var(--text-muted)]">
                            {r.calories > 0 ? (
                              <>
                                <Clock className="h-3 w-3" /> {r.prep_minutes}m · {r.calories} kcal
                                · {r.protein_g}g P
                              </>
                            ) : (
                              r.category
                            )}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  {filtered.length === 0 && (
                    <p className="p-6 text-center text-sm text-[var(--text-muted)]">
                      No recipes match.
                    </p>
                  )}
                  {visible < filtered.length && (
                    <div
                      ref={sentinelRef}
                      className="flex items-center justify-center py-4 text-xs text-[var(--text-muted)]"
                    >
                      Loading more…
                    </div>
                  )}
                </div>
              </>
            ) : tab === "photo" ? (
              <div className="space-y-4 overflow-y-auto p-4">
                {!estimate ? (
                  <>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Snap or upload a photo of your meal and we&apos;ll estimate the
                      calories and macros. You can adjust anything before adding.
                    </p>
                    {photoPreview && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photoPreview}
                        alt=""
                        className="max-h-56 w-full rounded-xl object-cover"
                      />
                    )}
                    <label
                      className={cn(
                        "flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-subtle)] py-6 text-sm font-medium text-[var(--text-secondary)]",
                        photoBusy && "pointer-events-none opacity-60"
                      )}
                    >
                      <Camera className="h-5 w-5" />
                      {photoBusy ? "Analysing photo…" : "Take or choose a photo"}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        disabled={photoBusy}
                        onChange={(e) => onPhotoChosen(e.target.files?.[0])}
                      />
                    </label>
                    <p className="text-xs text-[var(--text-muted)]">
                      Estimates are approximate — best for a quick log. Tip: a clear,
                      top-down shot of the whole plate works best.
                    </p>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      {photoPreview && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photoPreview}
                          alt=""
                          className="h-20 w-20 shrink-0 rounded-xl object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <span
                          className={cn(
                            "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
                            estimate.confidence === "high"
                              ? "bg-[var(--accent-muted)] text-[var(--accent-primary)]"
                              : estimate.confidence === "low"
                                ? "bg-[var(--warning)]/15 text-[var(--warning)]"
                                : "bg-[var(--surface-secondary)] text-[var(--text-secondary)]"
                          )}
                        >
                          {estimate.confidence} confidence
                        </span>
                        {estimate.note && (
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {estimate.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <input
                      value={phTitle}
                      onChange={(e) => setPhTitle(e.target.value)}
                      placeholder="Meal name"
                      className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-active)] focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      {(
                        [
                          ["Calories", phKcal, setPhKcal],
                          ["Protein (g)", phP, setPhP],
                          ["Carbs (g)", phC, setPhC],
                          ["Fat (g)", phF, setPhF],
                        ] as const
                      ).map(([label, val, setter]) => (
                        <label
                          key={label}
                          className="flex flex-col gap-1 text-xs text-[var(--text-muted)]"
                        >
                          {label}
                          <input
                            type="number"
                            value={val}
                            onChange={(e) => setter(e.target.value)}
                            className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={addPhotoMeal} disabled={pending} size="lg" className="flex-1">
                        {pending ? "Adding…" : "Add to " + meal}
                      </Button>
                      <Button onClick={resetPhoto} variant="secondary" size="lg">
                        Retake
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : tab === "link" ? (
              <div className="space-y-4 overflow-y-auto p-4">
                {!parsed ? (
                  <>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Paste a link to any recipe and we&apos;ll pull in the photo,
                      ingredients, method and macros.
                    </p>
                    <div className="flex gap-2">
                      <input
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") fetchLink();
                        }}
                        inputMode="url"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="https://…"
                        className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-active)] focus:outline-none"
                      />
                      <Button
                        onClick={fetchLink}
                        disabled={importBusy || url.trim().length < 4}
                        size="lg"
                      >
                        {importBusy ? "Reading…" : "Fetch"}
                      </Button>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Works with most recipe sites and blogs. Some pages don&apos;t
                      publish macros — you can still add it and fill those in.
                    </p>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      {parsed.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={parsed.imageUrl}
                          alt=""
                          className="h-20 w-20 shrink-0 rounded-xl bg-[var(--surface-secondary)] object-cover"
                        />
                      ) : (
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                          <ChefHat className="h-7 w-7" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold leading-snug">{parsed.title}</p>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          {parsed.calories > 0
                            ? `${parsed.calories} kcal · ${parsed.protein_g}p / ${parsed.carbs_g}c / ${parsed.fat_g}f`
                            : "No macros found on the page"}
                          {parsed.servings > 1 ? ` · makes ${parsed.servings}` : ""}
                        </p>
                        {parsed.calories > 0 && parsed.servings > 1 && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            ≈ {Math.round(parsed.calories / parsed.servings)} kcal per
                            serving
                          </p>
                        )}
                      </div>
                    </div>

                    {parsed.ingredients.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          Ingredients ({parsed.ingredients.length})
                        </p>
                        <ul className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-secondary)]">
                          {parsed.ingredients.map((ing, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="text-[var(--accent-primary)]">•</span>
                              <span>{ing}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {parsed.steps.length > 0 && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {parsed.steps.length} step
                        {parsed.steps.length === 1 ? "" : "s"} saved with the recipe.
                      </p>
                    )}

                    <label className="flex items-center gap-3 text-sm">
                      Servings
                      <input
                        type="number"
                        min={0.25}
                        step={0.25}
                        value={importServings}
                        onChange={(e) => setImportServings(Number(e.target.value))}
                        className="h-11 w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
                      />
                    </label>

                    <div className="flex gap-2">
                      <Button
                        onClick={addImported}
                        disabled={pending}
                        size="lg"
                        className="flex-1"
                      >
                        {pending ? "Adding…" : "Add to " + meal}
                      </Button>
                      <Button
                        onClick={() => setParsed(null)}
                        variant="secondary"
                        size="lg"
                      >
                        Back
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : tab === "custom" ? (
              <div className="space-y-3 overflow-y-auto p-4">
                <input
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  placeholder="Food name"
                  className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-active)] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ["Calories", cKcal, setCKcal],
                    ["Protein (g)", cP, setCP],
                    ["Carbs (g)", cC, setCC],
                    ["Fat (g)", cF, setCF],
                  ].map(([label, val, setter]) => (
                    <label
                      key={label as string}
                      className="flex flex-col gap-1 text-xs text-[var(--text-muted)]"
                    >
                      {label as string}
                      <input
                        type="number"
                        value={val as string}
                        onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                        className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
                      />
                    </label>
                  ))}
                </div>
                <Button
                  onClick={addCustom}
                  disabled={pending || cTitle.trim().length < 1}
                  size="lg"
                  className="w-full"
                >
                  {pending ? "Adding…" : "Add food"}
                </Button>
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto p-4">
                {!scanned ? (
                  <BarcodeScanner onDetected={handleBarcode} busy={scanBusy} />
                ) : (
                  (() => {
                    const g = Math.max(0, Number(grams) || 0);
                    const f = g / 100;
                    const m = (v: number) => Math.round(v * f);
                    return (
                      <div className="space-y-4">
                        <div>
                          <p className="font-semibold">{scanned.name}</p>
                          {scanned.brand && (
                            <p className="text-xs text-[var(--text-muted)]">{scanned.brand}</p>
                          )}
                        </div>
                        {scanned.hasMacros ? (
                          <>
                            <label className="flex items-center gap-3 text-sm">
                              Amount
                              <input
                                type="number"
                                min={0}
                                step={10}
                                value={grams}
                                onChange={(e) => setGrams(e.target.value)}
                                className="h-11 w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)]"
                              />
                              <span className="text-[var(--text-muted)]">g</span>
                              {scanned.servingG && (
                                <button
                                  onClick={() => setGrams(String(scanned.servingG))}
                                  className="text-xs text-[var(--accent-primary)]"
                                >
                                  1 serving ({scanned.servingG}g)
                                </button>
                              )}
                            </label>
                            <div className="grid grid-cols-4 gap-2 text-center">
                              {[
                                ["kcal", m(scanned.per100.kcal)],
                                ["P", m(scanned.per100.protein)],
                                ["C", m(scanned.per100.carbs)],
                                ["F", m(scanned.per100.fat)],
                              ].map(([lbl, v]) => (
                                <div
                                  key={lbl as string}
                                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-2"
                                >
                                  <p className="text-sm font-bold">{v as number}</p>
                                  <p className="text-[10px] text-[var(--text-muted)]">{lbl as string}</p>
                                </div>
                              ))}
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-[var(--warning)]">
                            No nutrition data for this product. Try Quick add to enter macros
                            manually.
                          </p>
                        )}
                        <div className="flex gap-2">
                          <Button
                            onClick={addScanned}
                            disabled={pending || !scanned.hasMacros}
                            size="lg"
                            className="flex-1"
                          >
                            {pending ? "Adding…" : "Add to " + meal}
                          </Button>
                          <Button
                            onClick={() => setScanned(null)}
                            variant="secondary"
                            size="lg"
                          >
                            Rescan
                          </Button>
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-xs",
        active
          ? "border-[var(--border-active)] bg-[var(--accent-muted)] text-[var(--accent-primary)]"
          : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
      )}
    >
      {label}
    </button>
  );
}
