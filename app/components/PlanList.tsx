"use client";

import Link from "next/link";
import { formatDistance, formatPlanRange } from "@/lib/format";
import { planStatus, sortPlanSummaries, thisWeek, type PlanStatus, type PlanSummary } from "@/lib/plan-summary";
import ThisWeekCard from "./ThisWeekCard";
import { useToday } from "@/app/hooks/useToday";

const STATUS_LABEL: Record<PlanStatus, string> = {
  current: "Now",
  upcoming: "Upcoming",
  past: "Past",
};

const STATUS_STYLE: Record<PlanStatus, string> = {
  current: "bg-surface text-ink font-semibold",
  upcoming: "bg-surface text-ink-soft",
  past: "bg-surface-soft text-muted",
};

// The server only knows its own (UTC) date, so it renders with that and the browser re-renders with the user's local date
export default function PlanList({ summaries, serverToday }: { summaries: PlanSummary[]; serverToday: string }) {
  const today = useToday(serverToday);
  const sorted = sortPlanSummaries(summaries, today);
  const featured = sorted.map((s) => ({ summary: s, current: thisWeek(s, today) })).find((p) => p.current !== null);

  return (
    <>
      {featured?.current && <ThisWeekCard summary={featured.summary} current={featured.current} />}
      <ul className="flex flex-col gap-2">
        {sorted.map((s) => {
          const status = planStatus(s, today);
          return (
            <li key={s.id}>
              <Link
                // A plan under way opens at Today, for logging; others at the plan
                href={status === "current" ? `/plans/${s.id}/today` : `/plans/${s.id}`}
                className="block border border-line rounded p-3 hover:bg-surface-soft"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink">{s.name}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[status]}`}>
                    {STATUS_LABEL[status]}
                  </span>
                </div>
                <div className="text-sm text-muted mt-0.5">
                  {formatPlanRange(s.startDate, s.endDate)} · {s.weekCount}{" "}
                  {s.weekCount === 1 ? "week" : "weeks"} · {s.totalDistance > 0 ? formatDistance(s.totalDistance) : "No runs yet"}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
