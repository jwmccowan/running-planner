"use client";

import { WEEKDAYS } from "@/lib/dates";
import { usePlan } from "../plan-context";
import { CALENDAR_COLUMNS } from "./calendarColumns";
import CalendarWeek from "./CalendarWeek";
import { useBlockDragging } from "./useBlockDragging";


export type CalendarProps = {
  shown: number; // the week in the panel beside it
};

// On a laptop: one row per week, its summary then its days, under a weekday row that sticks under the header
const Calendar = ({ shown }: CalendarProps) => {
  const { summaries } = usePlan();
  const drag = useBlockDragging();
  return (
    <div data-calendar>
      <div
        data-weekdays
        className="sticky z-20 grid border-y border-line bg-paper text-xs font-semibold text-muted"
        style={{ top: "var(--plan-header)", gridTemplateColumns: CALENDAR_COLUMNS }}
      >
        <div />
        {WEEKDAYS.map((day) => (
          <div key={day} className="px-1.5 py-1.5">
            {day}
          </div>
        ))}
      </div>
      {summaries.map((summary, i) => (
        <CalendarWeek key={summary.startDate} index={i} summary={summary} shown={shown === i} drag={drag} />
      ))}
    </div>
  );
};

export default Calendar;
