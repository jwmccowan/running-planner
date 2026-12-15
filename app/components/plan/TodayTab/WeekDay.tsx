import { countedDistances } from "@/lib/actuals";
import { runName } from "@/lib/activity-labels";
import { formatDistance, formatNumber } from "@/lib/format";
import type { Activity, Run, RunType } from "@/lib/types";

export type WeekDayProps = {
  weekday: string; // "Monday"
  letter: string; // "M"
  isToday: boolean;
  activities: Activity[]; // the day's
};

const SOFT = {
  easy: "bg-easy-soft",
  long: "bg-long-soft",
  workout: "bg-workout-soft",
  race: "bg-race-soft",
} as const satisfies Record<RunType, string>;

const EDGE = {
  easy: "shadow-[inset_0_-3px_0_var(--color-easy)]",
  long: "shadow-[inset_0_-3px_0_var(--color-long)]",
  workout: "shadow-[inset_0_-3px_0_var(--color-workout)]",
  race: "shadow-[inset_0_-3px_0_var(--color-race)]",
} as const satisfies Record<RunType, string>;

const STATUS_WORDS = { planned: "", completed: ", done", missed: ", missed" } as const;

// The day's first run as the type's colour (filled once done, an edge while planned), missed and gym dashed
const runMark = (run: Run) => {
  if (run.status === "missed") return "border-dashed border-faint text-muted";
  if (run.status === "completed") return `border-transparent ${SOFT[run.runType]}`;
  return `border-line bg-paper ${EDGE[run.runType]}`;
};

// One day of the week at a glance: its letter, then its first run's distance, "gym" or a dash
const WeekDay = ({ weekday, letter, isToday, activities }: WeekDayProps) => {
  const run = activities.find((a) => a.type === "run");
  const gym = activities.some((a) => a.type === "gym");
  const restMark = gym ? "border-dashed border-faint text-muted" : "border-surface text-faint";
  const mark = run ? runMark(run) : restMark;
  const distance = run ? countedDistances(run).distance : 0;
  const label = run
    ? `${weekday}: ${runName(run)}, ${formatDistance(distance)}${STATUS_WORDS[run.status ?? "planned"]}`
    : `${weekday}: ${gym ? "gym" : "rest"}`;
  const restText = gym ? "gym" : "–";
  return (
    <li className="flex flex-col items-center gap-0.5" aria-label={label}>
      <span className={`text-[11px] ${isToday ? "rounded-full bg-volt px-1.5 font-bold text-on-volt" : "text-muted"}`}>
        {letter}
      </span>
      <span
        aria-hidden
        className={`grid h-7 w-full place-items-center rounded-md border text-[11px] tabular-nums ${mark}`}
      >
        {run ? formatNumber(distance) : restText}
      </span>
    </li>
  );
};

export default WeekDay;
