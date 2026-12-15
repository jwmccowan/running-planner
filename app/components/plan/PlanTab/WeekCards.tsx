"use client";

import { WEEKDAYS, weekdayIndex } from "@/lib/dates";
import { formatWeekRange } from "@/lib/format";
import RunChip from "../../run/RunChip";
import HereTag from "../HereTag";
import { usePlan } from "../plan-context";
import StepMark from "../StepMark";
import WeekTotal from "../WeekTotal";
import BlockAbove from "./BlockAbove";
import { useBlockDragging } from "./useBlockDragging";
import { weekTotalText } from "./weekTotalText";

// On a phone: one card per week with its runs; tapping it opens the week sheet
const WeekCards = () => {
  const { summaries, byWeek, runChecks, currentWeek, openWeek, today } = usePlan();
  const drag = useBlockDragging();
  return (
    <div data-week-cards>
      {summaries.map((summary, i) => {
        const current = currentWeek === i;
        const activities = [...(byWeek.get(summary.startDate) ?? [])].sort((a, b) => a.date.localeCompare(b.date));
        return (
          <div key={summary.startDate}>
            <BlockAbove index={i} summary={summary} drag={drag} />
            <button
              type="button"
              data-mobile-week={summary.startDate}
              data-current-week={current || undefined}
              onClick={() => openWeek(i)}
              aria-label={`Week ${i + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}. Open week`}
              className="block w-full text-left border-b border-line py-3 active:bg-surface-soft"
            >
              <span className="flex items-baseline gap-2 text-sm">
                {current && <HereTag>This week</HereTag>}
                <span className="font-semibold text-ink">{formatWeekRange(summary.startDate, summary.endDate)}</span>
                <span className="ml-auto text-ink-soft">
                  <WeekTotal summary={summary}>{weekTotalText(summary, current)}</WeekTotal>
                </span>
              </span>
              {activities.length > 0 && (
                <span className="mt-2 flex flex-col gap-1">
                  {activities.map((a) => {
                    const check = runChecks.get(a.id);
                    const isToday = a.date === today;
                    return (
                      <span key={a.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2 text-xs">
                        <span className={isToday ? "font-bold text-ink" : "text-muted"}>
                          {isToday ? "Today" : WEEKDAYS[weekdayIndex(a.date)]}
                        </span>
                        <span className="flex items-center gap-1 min-w-0">
                          {check && check.level !== "ok" && <StepMark level={check.level} />}
                          <RunChip activity={a} className="py-1" showNotes />
                        </span>
                      </span>
                    );
                  })}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default WeekCards;
