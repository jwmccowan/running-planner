import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import GoogleSignInButton from "@/app/components/GoogleSignInButton";
import SiteHeader from "@/app/components/SiteHeader";

// A made-up 12-week build: three weeks up, one down
const SAMPLE_WEEKS = [20, 22, 24, 18, 24, 27, 30, 22, 29, 32, 35, 26];
const SAMPLE_THIS_WEEK = 9;

// What the app does, at a glance: weekly load against the ideal range, with this week in volt
function SampleChart() {
  const height = 120;
  const column = 22;
  const max = 50;
  const y = (km: number) => height - (km / max) * height;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${SAMPLE_WEEKS.length * column} ${height}`} className="w-full h-auto">
      {SAMPLE_WEEKS.map((km, i) => {
        const prior = SAMPLE_WEEKS.slice(Math.max(0, i - 4), i);
        const chronic = prior.length > 0 ? prior.reduce((a, b) => a + b, 0) / prior.length : km;
        return (
          <g key={i}>
            <rect x={i * column} y={y(chronic * 1.3)} width={column} height={y(chronic * 0.8) - y(chronic * 1.3)} className="fill-surface" />
            <rect
              x={i * column + 5}
              y={y(km)}
              width={column - 10}
              height={height - y(km)}
              rx="2"
              className={i === SAMPLE_THIS_WEEK ? "fill-volt" : i < SAMPLE_THIS_WEEK ? "fill-muted" : "fill-line-strong"}
            />
          </g>
        );
      })}
    </svg>
  );
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  if (await getCurrentUser()) redirect("/");
  const { deleted } = await searchParams;

  return (
    <>
      <SiteHeader />
      <div className="p-6 max-w-3xl mx-auto w-full">
        {deleted && (
          <p className="mb-4 text-sm border border-line bg-surface-soft rounded p-3 text-ink-soft">
            Your account and plans have been deleted.
          </p>
        )}
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight mb-2">Sign in</h1>
            <p className="text-sm text-muted mb-6">
              Plan your training and see how each change affects weekly load.
            </p>
            <GoogleSignInButton />
            <p className="mt-6 text-sm flex gap-4">
              <Link href="/privacy" className="link">
                Privacy
              </Link>
            </p>
          </div>
          <SampleChart />
        </div>
      </div>
    </>
  );
}
