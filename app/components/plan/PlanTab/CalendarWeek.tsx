"use client";

import { weekDates } from "@/lib/dates";
import { formatWeekRange } from "@/lib/format";
import type { WeekSummary } from "@/lib/types";
import DayCell from "../../DayCell";
import AddPriorWeeksPrompt from "../AddPriorWeeksPrompt";
import { usePlan } from "../plan-context";
import BlockAbove from "./BlockAbove";
import { CALENDAR_COLUMNS } from "./calendarColumns";
import RowSummary from "./RowSummary";
import type { BlockDragging } from "./useBlockDragging";

export type CalendarWeekProps = {
  index: number;
  summary: WeekSummary;
  shown: boolean; // in the panel beside the calendar
  drag: BlockDragging;
};

// A week's row: the block bar above it, its summary, then its days. Clicking the row opens the week in the panel
const CalendarWeek = ({ index, summary, shown, drag }: CalendarWeekProps) => {
  const {
    byWeek,
    runChecks,
    today,
    currentWeek,
    openWeek,
    editDay,
    setStatus,
    moveActivity,
    missingPriorWeeks,
    editPriorWeeks,
    canEdit,
  } = usePlan();
  const current = currentWeek === index;
  const activities = byWeek.get(summary.startDate) ?? [];
  const open = () => openWeek(index);
  return (
    <div className="relative px-0" {...drag.dropProps(summary.startDate)}>
      {drag.target === summary.startDate && (
        <div className="pointer-events-none absolute top-0 inset-x-0 h-6 z-20 border-2 border-dashed border-ink" />
      )}
      <div className="px-3">
        <BlockAbove index={index} summary={summary} drag={drag} />
      </div>
      <div
        data-week-start={summary.startDate}
        data-current-week={current || undefined}
        data-selected={shown || undefined}
        onClick={open}
        className={`grid border-b border-line cursor-pointer ${
          shown ? "bg-surface shadow-[inset_3px_0_0_var(--color-ink)]" : "hover:bg-surface-soft"
        }`}
        style={{ gridTemplateColumns: CALENDAR_COLUMNS }}
      >
        <div className="min-w-0">
          <button
            type="button"
            onClick={(e) => {
              // The row opens the week too
              e.stopPropagation();
              open();
            }}
            aria-label={`Week ${index + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}. Open week`}
            aria-pressed={shown}
            className="block w-full text-left"
          >
            <RowSummary summary={summary} current={current} />
          </button>
          {index === 0 && missingPriorWeeks && canEdit && (
            <div className="px-3 pb-2 -mt-1">
              <AddPriorWeeksPrompt onClick={editPriorWeeks} />
            </div>
          )}
        </div>
        {weekDates(summary.startDate).map((date) => (
          <DayCell
            key={date}
            date={date}
            isToday={date === today}
            activities={activities.filter((a) => a.date === date)}
            runChecks={runChecks}
            onEdit={editDay}
            onStatusChange={canEdit ? setStatus : undefined}
            onActivityMove={canEdit ? moveActivity : undefined}
          />
        ))}
      </div>
    </div>
  );
};

export default CalendarWeek;
