import Link from "next/link";
import { requireUser, getAuthContext } from "@/lib/auth";
import { getWrappedData } from "@/lib/wrapped";
import { WrappedStory } from "@/components/wrapped/wrapped-story";

export const metadata = { title: "Ares Wrapped" };

export default async function WrappedPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  const { user } = await requireUser();
  const { profile } = await getAuthContext();

  const now = new Date().getUTCFullYear();
  const parsed = parseInt((await params).year, 10);
  const year = Number.isFinite(parsed) && parsed >= 2000 && parsed <= now ? parsed : now;

  const firstName = (profile?.full_name || "Athlete").split(" ")[0];
  const data = await getWrappedData(user.id, year, {
    name: firstName,
    timezone: profile?.timezone,
  });

  if (!data) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[linear-gradient(160deg,#dd2476,#7b2ff7)] px-6 text-center text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
          Ares Wrapped {year}
        </p>
        <h1 className="mt-3 text-3xl font-black">Not enough to recap yet</h1>
        <p className="mt-3 max-w-sm text-white/85">
          Log a handful more workouts this year and your Wrapped will unlock —
          with every rep, tonne and PR turned into a story.
        </p>
        <Link
          href="/dashboard"
          className="mt-7 flex h-12 items-center justify-center rounded-2xl bg-white px-6 font-bold text-[#7b2ff7]"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return <WrappedStory data={data} />;
}
