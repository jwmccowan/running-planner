import { countedDistances, ranDifferently } from "./actuals";
import { formatDistance } from "./format";
import { hasDefaultName } from "./plan-edits";
import { activityKind, type Activity, type ActivityKind, type ActivityStatus, type Run } from "./types";

export type StatusName = ActivityStatus | "planned";

export const STATUS_NAMES = { planned: "Planned", completed: "Done", missed: "Missed" } as const satisfies Record<
  StatusName,
  string
>;

const NEXT_ACTIONS = { planned: "mark done", completed: "mark missed", missed: "mark planned" } as const satisfies Record<
  StatusName,
  string
>;

// The status button cycles planned → done → missed → planned
export const nextStatus = (current: ActivityStatus | undefined): ActivityStatus | undefined => {
  if (current === undefined) return "completed";
  if (current === "completed") return "missed";
  return undefined;
};

// What the status button says it will do, e.g. "Planned: mark done"
export const statusLabel = (status: ActivityStatus | undefined): string => {
  const current = status ?? "planned";
  return `${STATUS_NAMES[current]}: ${NEXT_ACTIONS[current]}`;
};

// "7 km", or "7 km, 8 km planned" for a done run whose distance differs from the plan
export const distanceLabel = (run: Run): string => {
  const { distance } = countedDistances(run);
  return ranDifferently(run) ? `${formatDistance(distance)}, ${formatDistance(run.distance)} planned` : formatDistance(distance);
};

// Whether a run shows a distance: runs with one, and done runs whose plan differs (e.g. none run)
export const showsDistance = (run: Run): boolean => countedDistances(run).distance > 0 || ranDifferently(run);

const SHORT_NAMES = { easy: "Easy", workout: "Workout", long: "Long", race: "Race", gym: "Gym" } as const satisfies Record<
  ActivityKind,
  string
>;

const TYPE_NAMES = { easy: "Easy", long: "Long run", workout: "Workout", race: "Race", gym: "Gym" } as const satisfies Record<
  ActivityKind,
  string
>;

// The name for a calendar chip: a short type word while the name is still the type's default, so chips don't repeat "run"
export const chipName = (activity: Activity): string =>
  hasDefaultName(activity) ? SHORT_NAMES[activityKind(activity)] : activity.name;

// The name for a row with room: the type, or the runner's own name for it
export const runName = (activity: Activity): string =>
  hasDefaultName(activity) ? TYPE_NAMES[activityKind(activity)] : activity.name;

const STATUS_WORDS = { planned: "", completed: ", done", missed: ", missed" } as const satisfies Record<StatusName, string>;

// A run in full for hover and screen readers, e.g. "Long run, 7 km, 8 km planned, done"
export const activityLabel = (activity: Activity): string => {
  const distance = activity.type === "run" && showsDistance(activity) ? `, ${distanceLabel(activity)}` : "";
  return `${runName(activity)}${distance}${STATUS_WORDS[activity.status ?? "planned"]}`;
};

// How what was run compares with the plan: "As planned", "2 km under plan", "1 km over plan"
export const comparedWithPlan = (ran: number, planned: number): string => {
  const difference = Math.round((ran - planned) * 10) / 10;
  if (difference === 0) return "As planned";
  return `${formatDistance(Math.abs(difference))} ${difference < 0 ? "under" : "over"} plan`;
};
