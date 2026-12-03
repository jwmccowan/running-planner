"use client";

import { useState } from "react";
import { countedDistances, ranDifferently } from "@/lib/actuals";
import { formatDistance, formatNumber } from "@/lib/format";
import { limits } from "@/lib/limits";
import type { Activity, ActivityStatus, LongRunCheck } from "@/lib/types";
import LongRunMarker from "./LongRunMarker";

const ACTIVITY_MIME = "application/x-activity-id";

export function nextStatus(current: ActivityStatus | undefined): ActivityStatus | undefined {
  if (current === undefined) return "completed";
  if (current === "completed") return "missed";
  return undefined;
}

export function chipColor(activity: Activity): string {
  if (activity.status === "missed") return "bg-zinc-200 text-zinc-400";
  const done = activity.status === "completed";
  if (activity.type === "gym") return done ? "bg-purple-200 text-purple-800" : "bg-purple-100 text-purple-800";
  switch (activity.runType) {
    case "easy":    return done ? "bg-blue-200 text-blue-800"   : "bg-blue-100 text-blue-800";
    case "workout": return done ? "bg-amber-200 text-amber-800" : "bg-amber-100 text-amber-800";
    case "long":    return done ? "bg-green-200 text-green-800" : "bg-green-100 text-green-800";
    case "race":    return done ? "bg-red-200 text-red-800"     : "bg-red-100 text-red-800";
  }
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

// The distance counted, with the plan struck out before it when a done run differs from it:
// "~~8~~ 7 km". Screen readers hear "7 km, 8 km planned" instead
export function ChipDistance({ activity }: { activity: Activity }) {
  if (!ranDifferently(activity)) return formatDistance(countedDistances(activity).distance);
  return (
    <>
      <span aria-hidden="true" className="whitespace-nowrap">
        <s className="opacity-60">{formatNumber(activity.distance)}</s> {formatDistance(countedDistances(activity).distance)}
      </span>
      <span className="sr-only">{distanceLabel(activity)}</span>
    </>
  );
}

export function statusIcon(status: ActivityStatus | undefined): string {
  if (status === "completed") return "✓";
  if (status === "missed") return "✗";
  return "○";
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
      className={`flex rounded overflow-hidden text-xs cursor-grab ${chipColor(activity)}`}
    >
      <div className={`flex-1 px-1.5 py-0.5 min-w-0 ${activity.status === "missed" ? "line-through" : ""}`}>
        {children}
      </div>
      <button
        onClick={handleStatusClick}
        className="px-2 py-0.5 border-l border-black/10 bg-black/5 hover:bg-black/15 shrink-0 leading-none"
        title="Toggle status"
      >
        {statusIcon(activity.status)}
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
        const label = showsDistance(a) ? `${a.name} (${distanceLabel(a)})` : a.name;
        return (
          <ActivityChip key={a.id} activity={a} onStatusChange={onStatusChange}>
            <span className="truncate block" title={a.notes ? `${label}\n${a.notes}` : label}>
              <LongRunMarker distance={distance} check={runChecks.get(a.id)} />
              {a.name}
              {showsDistance(a) && (
                <>
                  {" ("}
                  <ChipDistance activity={a} />)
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
  dayNumber,
  isToday,
  activities,
  weekTotal,
  runChecks,
  onStatusChange,
}: {
  dayNumber: number;
  isToday: boolean;
  activities: Activity[];
  weekTotal: number;
  runChecks: Map<string, LongRunCheck>;
  onStatusChange: (id: string, status: ActivityStatus | undefined) => void;
}) {
  return (
    <div className={`h-full border min-h-20 p-2 text-sm ${isToday ? "border-blue-500 bg-blue-50/60" : "border-zinc-300"}`}>
      <div className={`text-xs mb-1 ${isToday ? "text-blue-700 font-semibold" : "text-zinc-500"}`}>
        Day #{dayNumber}
        {isToday && " · Today"}
      </div>
      <div className="flex flex-col gap-1">
        {activities.map((a) => {
          const { distance, intenseDistance } = countedDistances(a);
          const pct = weekTotal > 0 ? Math.round((distance / weekTotal) * 100) : 0;
          return (
            <ActivityChip key={a.id} activity={a} onStatusChange={onStatusChange}>
              <div title={ranDifferently(a) ? `${a.name} (${distanceLabel(a)})` : undefined}>
                <LongRunMarker distance={distance} check={runChecks.get(a.id)} />
                {a.name}
                {showsDistance(a) && (
                  <>
                    {" ("}
                    <ChipDistance activity={a} /> · {pct}%)
                  </>
                )}
              </div>
              {intenseDistance > 0 && <div className="text-xs opacity-70">{formatDistance(intenseDistance)} intense</div>}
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
  dayNumber,
  isToday,
  activities,
  weekTotal,
  runChecks,
  expanded,
  onEdit,
  onStatusChange,
  onActivityMove,
}: {
  date: string;
  dayNumber: number;
  isToday: boolean;
  activities: Activity[];
  weekTotal: number;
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
  const dropRing = dragOver ? "ring-2 ring-blue-400" : "";

  if (expanded) {
    return (
      <div
        data-date={date}
        aria-current={isToday ? "date" : undefined}
        onClick={handleClick}
        {...dropProps}
        className={`h-full cursor-pointer hover:ring-1 hover:ring-blue-300 rounded ${dropRing}`}
      >
        <ExpandedDayCell
          dayNumber={dayNumber}
          isToday={isToday}
          activities={activities}
          weekTotal={weekTotal}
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
      className={`cursor-pointer rounded ${isToday ? "bg-blue-50 ring-1 ring-inset ring-blue-400 hover:bg-blue-100" : "hover:bg-zinc-100"} ${dropRing}`}
    >
      <CompactDayCell activities={activities} runChecks={runChecks} onStatusChange={onStatusChange} />
    </div>
  );
}
