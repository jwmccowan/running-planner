"use client";

import { countedDistances, ranDifferently } from "@/lib/actuals";
import { WEEKDAY_LETTERS, WEEKDAYS, weekDates } from "@/lib/dates";
import { formatWeekRange } from "@/lib/format";
import type { Activity, LongRunCheck, WeekSummary as WeekSummaryType } from "@/lib/types";
import { ChipDistance, chipColor, chipName, distanceLabel, nextStatus, showsDistance, StatusIcon, statusLabel } from "./DayCell";
import LongRunMarker from "./LongRunMarker";
import { AcuteTotal, AddPriorWeeksPrompt, HereTag, WeekStats } from "./WeekSummary";
import type { WeekActions } from "./week-actions";

// Phone layout for one week: activities as rows, plus a strip for opening any day
export default function MobileWeekCard({
  summary,
  activities,
  runChecks,
  expanded,
  today,
  actions: { onToggle, onAddPriorWeeks, onGenerate, onDayEdit, onStatusChange },
}: {
  summary: WeekSummaryType;
  activities: Activity[];
  runChecks: Map<string, LongRunCheck>;
  expanded: boolean;
  today: string | null; // the user's local date, once the browser knows it
  actions: WeekActions;
}) {
  const dates = weekDates(summary.startDate);
  const current = today !== null && dates.includes(today);
  const sorted = [...activities].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div
      data-mobile-week={summary.startDate}
      data-current-week={current || undefined}
      className={`md:hidden border-b border-line py-3 ${current ? "-mx-4 px-4 bg-volt/10" : ""}`}
    >
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full flex items-baseline gap-2 text-left text-sm"
      >
        <span className="font-semibold text-ink">
          {formatWeekRange(summary.startDate, summary.endDate)}
          {current && <HereTag>This week</HereTag>}
        </span>
        {/* Open, the stats below show the total large, so the header doesn't repeat it */}
        <span className={`ml-auto ${expanded ? "invisible" : ""}`}>
          <AcuteTotal summary={summary} />
        </span>
        <span className="text-faint w-3">{expanded ? "▾" : "▸"}</span>
      </button>

      {expanded ? (
        <div className="text-sm leading-relaxed mt-1">
          <WeekStats summary={summary} onAddPriorWeeks={onAddPriorWeeks} onGenerate={onGenerate} />
        </div>
      ) : (
        onAddPriorWeeks && <AddPriorWeeksPrompt onClick={onAddPriorWeeks} />
      )}

      {sorted.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {sorted.map((a) => (
            <li key={a.id} className={`flex items-stretch rounded text-sm ${chipColor(a)}`}>
              <button
                onClick={() => onDayEdit(a.date)}
                className={`flex-1 min-w-0 flex items-baseline gap-2 px-2 py-2 text-left ${
                  a.status === "missed" ? "line-through" : ""
                }`}
              >
                <span className="w-8 shrink-0 opacity-70">{WEEKDAYS[dates.indexOf(a.date)]}</span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate">
                    <LongRunMarker distance={countedDistances(a).distance} check={runChecks.get(a.id)} />
                    <span className="font-medium">{chipName(a)}</span>
                  </span>
                  {a.notes && (
                    <span data-activity-notes className="block truncate text-xs opacity-70">
                      {a.notes}
                    </span>
                  )}
                </span>
                {showsDistance(a) && (
                  <span className="shrink-0" title={ranDifferently(a) ? distanceLabel(a) : undefined}>
                    <ChipDistance activity={a} />
                  </span>
                )}
              </button>
              <button
                onClick={() => onStatusChange(a.id, nextStatus(a.status))}
                data-status={a.status ?? "planned"}
                aria-label={statusLabel(a.status)}
                title={statusLabel(a.status)}
                className="w-11 shrink-0 flex items-center justify-center active:bg-ink/10"
              >
                <StatusIcon status={a.status} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex items-center gap-1">
        <span className="text-xs text-faint mr-1">Edit day</span>
        {dates.map((date, i) => {
          const hasActivities = activities.some((a) => a.date === date);
          return (
            <button
              key={date}
              data-mobile-date={date}
              aria-current={date === today ? "date" : undefined}
              onClick={() => onDayEdit(date)}
              aria-label={`Edit ${WEEKDAYS[i]} ${date}${date === today ? " (today)" : ""}`}
              className={`relative flex-1 h-9 rounded border text-xs active:bg-surface ${
                date === today ? "border-volt bg-volt text-on-volt font-semibold" : "border-line text-muted"
              }`}
            >
              {WEEKDAY_LETTERS[i]}
              {hasActivities && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-faint" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
