"use client";

import { useState } from "react";
import { Check, Circle, X } from "lucide-react";
import { countedDistances } from "@/lib/actuals";
import { chipName, distanceLabel, nextStatus, showsDistance, STATUS_NAMES, statusLabel } from "@/lib/activity-labels";
import { limits } from "@/lib/limits";
import type { Activity, ActivityStatus, LongRunCheck } from "@/lib/types";
import LongRunMarker from "./LongRunMarker";
import ChipDistance from "./run/ChipDistance";
import { chipColor } from "./run/runColors";

const ACTIVITY_MIME = "application/x-activity-id";

// ○ planned, a filled ✓ done, ✗ missed
function StatusIcon({ status }: { status: ActivityStatus | undefined }) {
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

// Without onStatusChange the chip is read-only (a viewer's plan): it can't be dragged, and its status is
// shown, not a button
function ActivityChip({
  activity,
  check,
  onStatusChange,
}: {
  activity: Activity;
  check: LongRunCheck | undefined;
  onStatusChange?: (id: string, status: ActivityStatus | undefined) => void;
}) {
  function handleStatusClick(e: React.MouseEvent) {
    e.stopPropagation();
    onStatusChange?.(activity.id, nextStatus(activity.status));
  }

  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.setData(ACTIVITY_MIME, activity.id);
    e.dataTransfer.effectAllowed = "move";
  }

  const distance = activity.type === "run" ? countedDistances(activity).distance : 0;
  const run = activity.type === "run" && showsDistance(activity) ? activity : null;
  const label = run ? `${activity.name}, ${distanceLabel(run)}` : activity.name;
  const missed = activity.status === "missed";
  return (
    <div
      draggable={onStatusChange !== undefined}
      onDragStart={onStatusChange && handleDragStart}
      data-activity={activity.id}
      className={`group relative rounded-md text-xs leading-tight ${onStatusChange ? "cursor-grab" : ""} ${chipColor(activity)}`}
    >
      <div className="px-1.5 py-1 pr-5 min-w-0" title={activity.notes ? `${label}\n${activity.notes}` : label}>
        <span className={`block truncate text-[11px] ${missed ? "" : "text-ink-soft"}`}>
          <LongRunMarker distance={distance} check={check} />
          {missed ? "Missed" : chipName(activity)}
        </span>{" "}
        {run && (
          <span className={`block font-semibold ${missed ? "line-through font-normal" : ""}`}>
            <ChipDistance run={run} />
          </span>
        )}
      </div>
      {/* Planned runs are the norm, so their status shows on hover and focus where there's a mouse */}
      {!onStatusChange ? (
        activity.status && (
          <span data-status={activity.status} className="absolute top-0.5 right-0.5 p-0.5">
            <StatusIcon status={activity.status} />
            <span className="sr-only">{STATUS_NAMES[activity.status]}</span>
          </span>
        )
      ) : (
        <button
          onClick={handleStatusClick}
          data-status={activity.status ?? "planned"}
          aria-label={statusLabel(activity.status)}
          title={statusLabel(activity.status)}
          className={`absolute top-0.5 right-0.5 p-0.5 rounded hover:bg-ink/10 ${
            activity.status === undefined
              ? "[@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              : ""
          }`}
        >
          <StatusIcon status={activity.status} />
        </button>
      )}
    </div>
  );
}

// A day in the plan's calendar: its runs as small chips, coloured by type. Clicking the day opens its editor;
// runs can be dragged to another day. Without onStatusChange and onActivityMove (a viewer's plan) it's read-only
export default function DayCell({
  date,
  isToday,
  activities,
  runChecks,
  onEdit,
  onStatusChange,
  onActivityMove,
}: {
  date: string;
  isToday: boolean;
  activities: Activity[];
  runChecks: Map<string, LongRunCheck>;
  onEdit: (date: string) => void;
  onStatusChange?: (activityId: string, status: ActivityStatus | undefined) => void;
  onActivityMove?: (activityId: string, date: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);

  function handleDragOver(e: React.DragEvent) {
    if (!onActivityMove || !e.dataTransfer.types.includes(ACTIVITY_MIME)) return;
    if (activities.length >= limits.maxActivitiesPerDay) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOver(true);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const activityId = e.dataTransfer.getData(ACTIVITY_MIME);
    if (activityId) onActivityMove?.(activityId, date);
  }

  return (
    <div
      data-date={date}
      aria-current={isToday ? "date" : undefined}
      title={isToday ? "Today" : undefined}
      onClick={(e) => {
        e.stopPropagation();
        onEdit(date);
      }}
      onDragOver={handleDragOver}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`min-w-0 min-h-14 p-1 flex flex-col gap-1 border-l border-surface cursor-pointer hover:bg-surface-soft ${
        isToday ? "shadow-[inset_0_2px_0_var(--color-ink)]" : ""
      } ${dragOver ? "ring-2 ring-inset ring-ink" : ""}`}
    >
      {activities.map((a) => (
        <ActivityChip key={a.id} activity={a} check={runChecks.get(a.id)} onStatusChange={onStatusChange} />
      ))}
    </div>
  );
}
