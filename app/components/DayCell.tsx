"use client";

import { useState } from "react";
import { Check, Circle, X } from "lucide-react";
import { countedDistances, ranDifferently } from "@/lib/actuals";
import { formatDistance, formatNumber } from "@/lib/format";
import { limits } from "@/lib/limits";
import { hasDefaultName } from "@/lib/plan-edits";
import { activityKind, type Activity, type ActivityKind, type ActivityStatus, type LongRunCheck, type Run } from "@/lib/types";
import LongRunMarker from "./LongRunMarker";

const ACTIVITY_MIME = "application/x-activity-id";

export function nextStatus(current: ActivityStatus | undefined): ActivityStatus | undefined {
  if (current === undefined) return "completed";
  if (current === "completed") return "missed";
  return undefined;
}

// Each run type has its hue (DESIGN.md): a planned run is an outline with a coloured left edge, a done run is filled
// with its tint. Missed runs and gym sessions (which don't count toward load) lose their colour behind a dashed outline.
// The name and distance stay ink, since easy and long are too light to carry text
const RUN_COLORS = {
  easy: { planned: "border-line border-l-easy bg-paper", done: "border-easy-soft border-l-easy bg-easy-soft" },
  long: { planned: "border-line border-l-long bg-paper", done: "border-long-soft border-l-long bg-long-soft" },
  workout: { planned: "border-line border-l-workout bg-paper", done: "border-workout-soft border-l-workout bg-workout-soft" },
  race: { planned: "border-line border-l-race bg-paper", done: "border-race-soft border-l-race bg-race-soft" },
} as const;

export function chipColor(activity: Activity): string {
  if (activity.type === "gym") return "border border-dashed border-faint bg-paper text-muted";
  if (activity.status === "missed") return "border border-dashed border-faint bg-paper text-muted";
  const colors = RUN_COLORS[activity.runType];
  return `border border-l-[3px] text-ink ${activity.status === "completed" ? colors.done : colors.planned}`;
}

// The run type's own colour, for swatches and marks
export const RUN_TYPE_BG = { easy: "bg-easy", long: "bg-long", workout: "bg-workout", race: "bg-race" } as const;

const SHORT_NAMES: Record<ActivityKind, string> = {
  easy: "Easy",
  workout: "Workout",
  long: "Long",
  race: "Race",
  gym: "Gym",
};

// The name to show: a short type word while the name is still the type's default, so chips don't repeat "run"
export function chipName(activity: Activity): string {
  return hasDefaultName(activity) ? SHORT_NAMES[activityKind(activity)] : activity.name;
}

// "7 km", or "7 km, 8 km planned" for a done run whose distance differs from the plan
export function distanceLabel(activity: Run): string {
  const { distance } = countedDistances(activity);
  return ranDifferently(activity)
    ? `${formatDistance(distance)}, ${formatDistance(activity.distance)} planned`
    : formatDistance(distance);
}

// Whether a chip shows a distance: runs with one, and done runs whose plan differs (e.g. none run)
export function showsDistance(run: Run): boolean {
  return countedDistances(run).distance > 0 || ranDifferently(run);
}

// The distance counted, then the plan when a done run differs from it: "7 / 8 km".
// Screen readers hear "7 km, 8 km planned" instead
export function ChipDistance({ activity }: { activity: Run }) {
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

export const STATUS_NAMES = { planned: "Planned", completed: "Done", missed: "Missed" } as const;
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
            <ChipDistance activity={run} />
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
