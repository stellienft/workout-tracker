import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/entitlements";
import { planAllows } from "@/lib/plan";
import { UpgradeWall } from "@/components/billing/upgrade-wall";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { ShoppingList } from "@/components/nutrition/shopping-list";
import { MEAL_PLAN_SHOPPING } from "@/lib/meal-plan-shopping";

export const metadata = { title: "Shopping list" };

export default async function ShoppingListPage() {
  await requireUser();
  const { plan } = await getUserPlan();
  if (!planAllows(plan, "nutrition")) return <UpgradeWall feature="nutrition" />;

  return (
    <PageShell>
      <PageHeader
        title="Weekly shopping list"
        subtitle="Everything for one week of your meal plan."
        action={
          <Link
            href="/nutrition"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-secondary)] hover:border-[var(--border-active)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-4 w-4" /> Nutrition
          </Link>
        }
      />
      <div className="mt-6">
        <ShoppingList categories={MEAL_PLAN_SHOPPING} />
      </div>
    </PageShell>
  );
}
