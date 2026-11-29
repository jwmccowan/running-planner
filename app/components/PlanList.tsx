"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { todayIso } from "@/lib/dates";
import { formatDistance, formatPlanRange } from "@/lib/format";
import { planStatus, sortPlanSummaries, type PlanStatus, type PlanSummary } from "@/lib/plan-summary";

const STATUS_LABEL: Record<PlanStatus, string> = {
  current: "Now",
  upcoming: "Upcoming",
  past: "Past",
};

const STATUS_STYLE: Record<PlanStatus, string> = {
  current: "bg-green-100 text-green-800",
  upcoming: "bg-blue-100 text-blue-800",
  past: "bg-zinc-100 text-zinc-600",
};

const subscribeNever = () => () => {};

// The server only knows its own (UTC) date, so it renders with that and the browser re-renders with the user's local date
export default function PlanList({ summaries, serverToday }: { summaries: PlanSummary[]; serverToday: string }) {
  const today = useSyncExternalStore(subscribeNever, todayIso, () => serverToday);

  return (
    <ul className="flex flex-col gap-2">
      {sortPlanSummaries(summaries, today).map((s) => {
        const status = planStatus(s, today);
        return (
          <li key={s.id}>
            <Link
              href={`/plans/${s.id}`}
              className="block border border-zinc-200 rounded p-3 hover:bg-zinc-50"
            >
              <div className="flex items-center gap-2">
                <span className="font-semibold text-zinc-900">{s.name}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[status]}`}>
                  {STATUS_LABEL[status]}
                </span>
              </div>
              <div className="text-sm text-zinc-500 mt-0.5">
                {formatPlanRange(s.startDate, s.endDate)} · {s.weekCount}{" "}
                {s.weekCount === 1 ? "week" : "weeks"} · {formatDistance(s.totalDistance)}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
