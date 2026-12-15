"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { distanceLabel, runName } from "@/lib/activity-labels";
import { formatDay } from "@/lib/format";
import type { Run } from "@/lib/types";
import RunChip from "../../run/RunChip";
import { usePlan } from "../plan-context";

export type NextRunProps = {
  run: Run;
};

// The next run, linking to its week in the plan, where the calendar (or a phone's week sheet) shows it in context
const NextRun = ({ run }: NextRunProps) => {
  const { summaries, tabHref } = usePlan();
  const week = summaries.findIndex((s) => run.date >= s.startDate && run.date <= s.endDate);
  return (
    <Link
      href={tabHref("plan", week)}
      data-next-run={run.id}
      aria-label={`${runName(run)}, ${distanceLabel(run)}, ${formatDay(run.date)}: week ${week + 1} in the plan`}
      title={`Week ${week + 1} in the plan`}
      className="group -mx-2 flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-surface"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-ink whitespace-nowrap">{formatDay(run.date)}</span>
          <RunChip activity={run} className="max-w-[13rem]" />
        </div>
      </div>
      <ChevronRight size={16} aria-hidden className="shrink-0 text-muted group-hover:text-ink" />
    </Link>
  );
};

export default NextRun;
