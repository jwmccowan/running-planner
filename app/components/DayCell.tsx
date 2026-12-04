"use client";

import { useState } from "react";
import { Check, Circle, X } from "lucide-react";
import { countedDistances, ranDifferently } from "@/lib/actuals";
import { parseDate, WEEKDAYS } from "@/lib/dates";
import { formatDistance, formatNumber } from "@/lib/format";
import { limits } from "@/lib/limits";
import { DEFAULT_NAMES } from "@/lib/plan-edits";
import type { Activity, ActivityStatus, LongRunCheck } from "@/lib/types";
import LongRunMarker from "./LongRunMarker";
import { HereTag } from "./WeekSummary";

const ACTIVITY_MIME = "application/x-activity-id";

export function nextStatus(current: ActivityStatus | undefined): ActivityStatus | undefined {
  if (current === undefined) return "completed";
  if (current === "completed") return "missed";
  return undefined;
}

// Colour is for risk (DESIGN.md), so run types are neutral: intense sessions get indigo, long runs an ink edge,
// and gym sessions, which don't count toward load, recede behind a dashed outline.
// Planned runs are open and done runs filled, like the chart's light and solid bars
export function chipColor(activity: Activity): string {
  if (activity.type === "gym") return "border border-dashed border-line-strong text-muted";
  if (activity.status === "missed") return "border border-transparent bg-surface-soft text-faint";
  const done = activity.status === "completed";
  switch (activity.runType) {
    case "easy":
      return done ? "border border-transparent bg-surface text-ink" : "border border-line-strong bg-paper text-ink";
    case "long":
      return `border border-l-[3px] border-l-ink font-semibold text-ink ${done ? "border-transparent bg-surface" : "border-line-strong bg-paper"}`;
    case "workout":
    case "race":
      return done
        ? "border border-transparent bg-intense-soft text-intense-ink"
        : "border border-l-[3px] border-intense-soft border-l-intense bg-paper text-intense-ink";
  }
}

const SHORT_NAMES: Record<keyof typeof DEFAULT_NAMES, string> = {
  easy: "Easy",
  workout: "Workout",
  long: "Long",
  race: "Race",
  gym: "Gym",
};

// The name to show: a short type word while the name is still the type's default, so chips don't repeat "run"
export function chipName(activity: Activity): string {
  const kind = activity.type === "gym" ? "gym" : activity.runType;
  return activity.name === DEFAULT_NAMES[kind] ? SHORT_NAMES[kind] : activity.name;
}

// "7 km", or "7 km, 8 km planned" for a done run whose distance differs from the plan
export function distanceLabel(activity: Activity): string {
  const { distance } = countedDistances(activity);
  return ranDifferently(activity)
    ? `${formatDistance(distance)}, ${formatDistance(activity.distance)} planned`
    : formatDistance(distance);
}

// Whether a chip shows a distance: runs with one, and done runs whose plan differs (e.g. none run)
export function showsDistance(activity: Activity): boolean {
  return countedDistances(activity).distance > 0 || ranDifferently(activity);
}

// The distance counted, then the plan when a done run differs from it: "7 / 8 km".
// Screen readers hear "7 km, 8 km planned" instead
export function ChipDistance({ activity }: { activity: Activity }) {
  if (!ranDifferently(activity)) return formatDistance(countedDistances(activity).distance);
  return (
    <>
      <span aria-hidden="true" className="whitespace-nowrap">
        {formatNumber(countedDistances(activity).distance)}
        <span className="opacity-60"> / {formatNumber(activity.distance)}</span> km
      </span>
      <span className="sr-only">{distanceLabel(activity)}</span>
    </>
  );
}

const STATUS_NAMES = { planned: "Planned", completed: "Done", missed: "Missed" } as const;
const NEXT_ACTIONS = { planned: "mark done", completed: "mark missed", missed: "mark planned" } as const;

// What the status button says it will do, e.g. "Planned: mark done"
export function statusLabel(status: ActivityStatus | undefined): string {
  const current = status ?? "planned";
  return `${STATUS_NAMES[current]}: ${NEXT_ACTIONS[current]}`;
}

// ○ planned, a filled ✓ done, ✗ missed
export function StatusIcon({ status }: { status: ActivityStatus | undefined }) {
  if (status === "completed") {
    return (
      <span className="inline-flex size-4 items-center justify-center rounded-full bg-ink text-paper">
        <Check size={11} strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (status === "missed") return <X size={14} strokeWidth={2.5} aria-hidden className="text-muted" />;
  return <Circle size={13} aria-hidden className="text-faint" />;
}

// "Tue 8"
function dayHeading(date: string): string {
  const d = parseDate(date);
  return `${WEEKDAYS[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()}`;
}

function ActivityChip({
  activity,
  onStatusChange,
  children,
}: {
  activity: Activity;
  onStatusChange: (id: string, status: ActivityStatus | undefined) => void;
  children: React.ReactNode;
}) {
  function handleStatusClick(e: React.MouseEvent) {
    e.stopPropagation();
    onStatusChange(activity.id, nextStatus(activity.status));
  }

  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.setData(ACTIVITY_MIME, activity.id);
    e.dataTransfer.effectAllowed = "move";
  }

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={`group flex rounded overflow-hidden text-xs cursor-grab ${chipColor(activity)}`}
    >
      <div className={`flex-1 px-1.5 py-0.5 min-w-0 ${activity.status === "missed" ? "line-through" : ""}`}>
        {children}
      </div>
      {/* Planned runs are the norm, so their status shows on hover and focus where there's a mouse */}
      <button
        onClick={handleStatusClick}
        data-status={activity.status ?? "planned"}
        aria-label={statusLabel(activity.status)}
        title={statusLabel(activity.status)}
        className={`px-1.5 py-0.5 shrink-0 flex items-start pt-1 rounded hover:bg-ink/10 ${
          activity.status === undefined
            ? "[@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            : ""
        }`}
      >
        <StatusIcon status={activity.status} />
      </button>
    </div>
  );
}

function CompactDayCell({
  activities,
  runChecks,
  onStatusChange,
}: {
  activities: Activity[];
  runChecks: Map<string, LongRunCheck>;
  onStatusChange: (id: string, status: ActivityStatus | undefined) => void;
}) {
  if (activities.length === 0) return <div className="p-1 min-h-8" />;

  return (
    <div className="p-1 min-h-8 flex flex-col gap-0.5">
      {activities.map((a) => {
        const { distance } = countedDistances(a);
        const label = showsDistance(a) ? `${a.name}, ${distanceLabel(a)}` : a.name;
        return (
          <ActivityChip key={a.id} activity={a} onStatusChange={onStatusChange}>
            <span className="truncate block" title={a.notes ? `${label}\n${a.notes}` : label}>
              <LongRunMarker distance={distance} check={runChecks.get(a.id)} />
              <span className="font-medium">{chipName(a)}</span>
              {showsDistance(a) && (
                <>
                  {" "}
                  <ChipDistance activity={a} />
                </>
              )}
            </span>
          </ActivityChip>
        );
      })}
    </div>
  );
}

function ExpandedDayCell({
  date,
  isToday,
  activities,
  runChecks,
  onStatusChange,
}: {
  date: string;
  isToday: boolean;
  activities: Activity[];
  runChecks: Map<string, LongRunCheck>;
  onStatusChange: (id: string, status: ActivityStatus | undefined) => void;
}) {
  return (
    <div className={`h-full border border-line min-h-20 p-2 text-sm ${isToday ? "border-t-2 border-t-ink" : ""}`}>
      <div className={`text-xs mb-1 ${isToday ? "text-ink font-semibold" : "text-muted"}`}>
        {dayHeading(date)}
        {isToday && <HereTag>Today</HereTag>}
      </div>
      <div className="flex flex-col gap-1">
        {activities.map((a) => {
          const { distance, intenseDistance } = countedDistances(a);
          return (
            <ActivityChip key={a.id} activity={a} onStatusChange={onStatusChange}>
              <div title={ranDifferently(a) ? `${a.name}, ${distanceLabel(a)}` : undefined}>
                <LongRunMarker distance={distance} check={runChecks.get(a.id)} />
                <span className="font-medium">{chipName(a)}</span>
                {showsDistance(a) && (
                  <>
                    {" "}
                    <ChipDistance activity={a} />
                  </>
                )}
              </div>
              {intenseDistance > 0 && intenseDistance < distance && <div className="text-xs opacity-70">{formatDistance(intenseDistance)} intense</div>}
              {a.notes && (
                <div data-activity-notes className="text-xs opacity-70 line-clamp-2 break-words whitespace-pre-line" title={a.notes}>
                  {a.notes}
                </div>
              )}
            </ActivityChip>
          );
        })}
      </div>
    </div>
  );
}

export default function DayCell({
  date,
  isToday,
  activities,
  runChecks,
  expanded,
  onEdit,
  onStatusChange,
  onActivityMove,
}: {
  date: string;
  isToday: boolean;
  activities: Activity[];
  runChecks: Map<string, LongRunCheck>;
  expanded: boolean;
  onEdit: (date: string) => void;
  onStatusChange: (activityId: string, status: ActivityStatus | undefined) => void;
  onActivityMove: (activityId: string, date: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    onEdit(date);
  }

  function handleDragOver(e: React.DragEvent) {
    if (!e.dataTransfer.types.includes(ACTIVITY_MIME)) return;
    if (activities.length >= limits.maxActivitiesPerDay) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOver(true);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const activityId = e.dataTransfer.getData(ACTIVITY_MIME);
    if (activityId) onActivityMove(activityId, date);
  }

  const dropProps = {
    onDragOver: handleDragOver,
    onDragLeave: () => setDragOver(false),
    onDrop: handleDrop,
  };
  const dropRing = dragOver ? "ring-2 ring-ink" : "";

  if (expanded) {
    return (
      <div
        data-date={date}
        aria-current={isToday ? "date" : undefined}
        onClick={handleClick}
        {...dropProps}
        className={`h-full cursor-pointer hover:ring-1 hover:ring-line-strong rounded ${dropRing}`}
      >
        <ExpandedDayCell
          date={date}
          isToday={isToday}
          activities={activities}
          runChecks={runChecks}
          onStatusChange={onStatusChange}
        />
      </div>
    );
  }
  return (
    <div
      data-date={date}
      aria-current={isToday ? "date" : undefined}
      title={isToday ? "Today" : undefined}
      onClick={handleClick}
      {...dropProps}
      className={`cursor-pointer rounded ${isToday ? "shadow-[inset_0_2px_0_var(--color-ink)] hover:bg-surface" : "hover:bg-surface"} ${dropRing}`}
    >
      <CompactDayCell activities={activities} runChecks={runChecks} onStatusChange={onStatusChange} />
    </div>
  );
}
