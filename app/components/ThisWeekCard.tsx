"use client";

import Link from "next/link";
import { countedDistances } from "@/lib/actuals";
import { parseDate, WEEKDAYS } from "@/lib/dates";
import { formatDistance, formatNumber } from "@/lib/format";
import { acuteLevel } from "@/lib/levels";
import type { PlanSummary, ThisWeek } from "@/lib/plan-summary";
import type { Activity, WeekSummary } from "@/lib/types";
import { chipName } from "./DayCell";

// "Easy 8 km", or "Gym"
function activityText(activity: Activity): string {
  const { distance } = countedDistances(activity);
  return distance > 0 ? `${chipName(activity)} ${formatDistance(distance)}` : chipName(activity);
}

// "Sat 12"
function dayText(date: string): string {
  const d = parseDate(date);
  return `${WEEKDAYS[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()}`;
}

function barColor(week: WeekSummary, current: boolean): string {
  const level = acuteLevel(week);
  if (level === "alert") return "fill-alert";
  if (level === "warning") return "fill-warning";
  return current ? "fill-here" : "fill-zinc-300";
}

// The plan's weekly load at a glance, with this week picked out
function Sparkline({ weeks, current }: { weeks: WeekSummary[]; current: number }) {
  const max = Math.max(1, ...weeks.map((w) => w.acuteDistance));
  return (
    <svg aria-hidden viewBox={`0 0 ${weeks.length * 4} 32`} preserveAspectRatio="none" className="h-8 w-full max-w-48">
      {weeks.map((w, i) => {
        const height = Math.max((w.acuteDistance / max) * 32, w.acuteDistance > 0 ? 1.5 : 0.5);
        return (
          <rect key={w.startDate} x={i * 4 + 0.5} y={32 - height} width={3} height={height} className={barColor(w, i === current)} />
        );
      })}
    </svg>
  );
}

// The plan under way, leading home: how this week is going and what's on today
export default function ThisWeekCard({ summary, current }: { summary: PlanSummary; current: ThisWeek }) {
  const { week, number, today, next } = current;
  return (
    <section aria-labelledby="this-week-heading" className="mb-6">
      <Link
        href={`/plans/${summary.id}`}
        data-this-week
        className="block rounded-lg border border-zinc-200 p-4 hover:border-zinc-300 hover:bg-zinc-50"
      >
        <div className="flex items-baseline gap-2 text-sm">
          <h2 id="this-week-heading" className="font-semibold text-here">
            This week
          </h2>
          <span className="text-zinc-500">
            Week {number} of {summary.weekCount} · {summary.name}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
          <div>
            <div className="text-2xl font-bold leading-none">
              {formatNumber(week.ranDistance)}{" "}
              <span className="text-base font-semibold text-zinc-500">of {formatDistance(week.plannedDistance)}</span>
            </div>
            <div className="text-xs text-zinc-500 mt-1">run so far this week</div>
          </div>
          <div className="flex-1 min-w-32">
            <Sparkline weeks={summary.weeks} current={number - 1} />
            <div className="text-xs text-zinc-500 mt-1">Weekly load</div>
          </div>
        </div>
        <p className="mt-3 text-sm">
          {today.length > 0 ? (
            <>
              <span className="font-semibold">Today:</span> {today.map(activityText).join(", ")}
            </>
          ) : next ? (
            <>
              <span className="font-semibold">Next:</span> {dayText(next.date)} · {activityText(next)}
            </>
          ) : (
            <span className="text-zinc-500">Nothing else planned.</span>
          )}
        </p>
      </Link>
    </section>
  );
}
