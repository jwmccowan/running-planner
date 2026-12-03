import { weekDates } from "@/lib/dates";
import type { Activity, LongRunCheck } from "@/lib/types";
import type { WeekSummary as WeekSummaryType } from "@/lib/types";
import WeekSummary from "./WeekSummary";
import DayCell from "./DayCell";
import type { WeekActions } from "./week-actions";

export default function WeekRow({
  summary,
  activities,
  dayOffset,
  runChecks,
  expanded,
  today,
  actions: { onToggle, onAddPriorWeeks, onGenerate, onDayEdit, onStatusChange, onActivityMove },
}: {
  summary: WeekSummaryType;
  activities: Activity[];
  dayOffset: number;
  runChecks: Map<string, LongRunCheck>;
  expanded: boolean;
  today: string | null; // the user's local date, once the browser knows it
  actions: WeekActions;
}) {
  const current = today !== null && today >= summary.startDate && today <= summary.endDate;
  const actsByDate = new Map<string, Activity[]>();
  for (const a of activities) {
    const existing = actsByDate.get(a.date);
    if (existing) existing.push(a);
    else actsByDate.set(a.date, [a]);
  }

  return (
    <div
      data-week-start={summary.startDate}
      data-current-week={current || undefined}
      className="hidden md:grid gap-px"
      style={{ gridTemplateColumns: 'minmax(0, 1.3fr) repeat(7, minmax(0, 1fr))' }}
    >
      <div
        className="cursor-pointer hover:bg-zinc-50 rounded"
        onClick={onToggle}
      >
        <WeekSummary
          summary={summary}
          expanded={expanded}
          current={current}
          onAddPriorWeeks={onAddPriorWeeks}
          onGenerate={onGenerate}
        />
      </div>
      {weekDates(summary.startDate).map((date, i) => {
        const dayActivities = actsByDate.get(date) ?? [];
        return (
          <DayCell
            key={date}
            date={date}
            dayNumber={dayOffset + i + 1}
            isToday={date === today}
            activities={dayActivities}
            weekTotal={summary.acuteDistance}
            runChecks={runChecks}
            expanded={expanded}
            onEdit={onDayEdit}
            onStatusChange={onStatusChange}
            onActivityMove={onActivityMove}
          />
        );
      })}
    </div>
  );
}
