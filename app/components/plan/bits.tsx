"use client";

import { Check, Minus } from "lucide-react";
import { acuteLevel, acuteLevelWords } from "@/lib/levels";
import { formatDistance } from "@/lib/format";
import { hasDefaultName } from "@/lib/plan-edits";
import { activityKind, type Activity, type ActivityStatus, type WeekSummary } from "@/lib/types";
import { ChipDistance, chipColor, distanceLabel, nextStatus, showsDistance, STATUS_NAMES, statusLabel } from "../DayCell";

// Where you are, in volt with ink on it (DESIGN.md)
export function HereTag({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`${className} inline-block rounded-full bg-volt px-1.5 text-xs font-semibold leading-5 text-on-volt whitespace-nowrap`}
    >
      {children}
    </span>
  );
}

// A big step's ▲: amber, or red for a much bigger one. Never colour alone, so the level is also in words
export function StepMark({ level, label }: { level: "warning" | "alert"; label?: string }) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
      data-step={level}
      className={`font-bold ${level === "alert" ? "text-alert" : "text-warning"}`}
    >
      ▲
    </span>
  );
}

// A week's total where space is tight: a ▲ when it's a big step, and the level in words for hover and screen readers
export function WeekTotal({ summary, children }: { summary: WeekSummary; children?: React.ReactNode }) {
  const level = acuteLevel(summary);
  const words = level === "ok" ? null : acuteLevelWords(summary);
  return (
    <span data-acute-level={level ?? undefined} title={words ?? undefined} className="whitespace-nowrap">
      {(level === "warning" || level === "alert") && (
        <>
          <StepMark level={level} />{" "}
        </>
      )}
      {children ?? formatDistance(summary.acuteDistance)}
      {words && <span className="sr-only">, {words}</span>}
    </span>
  );
}

export function AddPriorWeeksPrompt({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="Your running before the plan starts, so early weeks have something to compare against"
      className="text-xs link"
    >
      Add prior weeks
    </button>
  );
}

const TYPE_NAMES = { easy: "Easy", long: "Long run", workout: "Workout", race: "Race", gym: "Gym" } as const;

// The name for a row with room: the type, or the runner's own name for it
export function runName(activity: Activity): string {
  return hasDefaultName(activity) ? TYPE_NAMES[activityKind(activity)] : activity.name;
}

// A run as a row in the week sheet or on Today: coloured by type, name on the left and distance on the right.
// Planned is outlined, done filled, missed and gym dashed (DESIGN.md)
export function RunChip({
  activity,
  onClick,
  action = "Edit day",
  showNotes = false,
  className = "",
}: {
  activity: Activity;
  onClick?: () => void;
  action?: string; // what clicking it does, for screen readers
  showNotes?: boolean;
  className?: string;
}) {
  const missed = activity.status === "missed";
  const run = activity.type === "run" && showsDistance(activity) ? activity : null;
  const label = `${runName(activity)}${run ? `, ${distanceLabel(run)}` : ""}${missed ? ", missed" : activity.status === "completed" ? ", done" : ""}`;
  const content = (
    <>
      <span className="flex items-baseline gap-2 min-w-0">
        <span className={`truncate ${missed ? "line-through" : ""}`}>{runName(activity)}</span>
        {missed && <span className="text-xs text-muted shrink-0">missed</span>}
        {run && (
          <span className={`ml-auto shrink-0 font-semibold tabular-nums ${missed ? "line-through font-normal" : ""}`}>
            <ChipDistance activity={run} />
          </span>
        )}
      </span>
      {showNotes && activity.notes && (
        <span data-activity-notes className="block truncate text-xs text-ink-soft opacity-80">
          {activity.notes}
        </span>
      )}
    </>
  );
  const classes = `block w-full min-w-0 rounded-md px-2.5 py-1.5 text-left text-sm ${chipColor(activity)} ${className}`;
  return onClick ? (
    <button type="button" onClick={onClick} title={label} aria-label={`${label}. ${action}`} className={`${classes} hover:shadow-sm`}>
      {content}
    </button>
  ) : (
    <span title={label} className={classes}>
      {content}
    </span>
  );
}

const statusClasses = (status: ActivityStatus | undefined) =>
  `shrink-0 inline-grid place-items-center size-8 rounded-full border-[1.5px] ${
    status === "completed"
      ? "bg-ink border-ink text-paper"
      : status === "missed"
        ? "border-dashed border-faint text-muted bg-paper"
        : "border-faint bg-paper"
  }`;

function StatusGlyph({ status }: { status: ActivityStatus | undefined }) {
  if (status === "completed") return <Check size={15} strokeWidth={3} aria-hidden />;
  if (status === "missed") return <Minus size={15} strokeWidth={2.5} aria-hidden />;
  return null;
}

// The round button that cycles planned → done → missed, saying what it will do. Without onChange (a viewer's
// plan) it's the same circle, saying only what the status is
export function StatusButton({
  activity,
  onChange,
  className = "",
}: {
  activity: Activity;
  onChange?: (id: string, status: ActivityStatus | undefined) => void;
  className?: string;
}) {
  const status = activity.status;
  if (!onChange) {
    const name = STATUS_NAMES[status ?? "planned"];
    return (
      <span role="img" data-status={status ?? "planned"} aria-label={name} title={name} className={`${statusClasses(status)} ${className}`}>
        <StatusGlyph status={status} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onChange(activity.id, nextStatus(status))}
      data-status={status ?? "planned"}
      aria-label={statusLabel(status)}
      title={statusLabel(status)}
      className={`${statusClasses(status)} ${status === undefined ? "hover:border-ink-soft" : ""} ${className}`}
    >
      <StatusGlyph status={status} />
    </button>
  );
}

// Label small, value large (DESIGN.md: numbers are figures, not prose)
export function Figure({
  name,
  label,
  value,
  sub,
  className = "",
  children,
}: {
  name: string;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div data-stat={name} className="min-w-0">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-xl font-bold leading-tight tracking-tight tabular-nums ${className}`}>{value}</div>
      {sub && <div className="text-xs text-ink-soft leading-snug">{sub}</div>}
      {children}
    </div>
  );
}
