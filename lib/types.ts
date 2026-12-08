export const RUN_TYPES = ["easy", "workout", "long", "race"] as const;
export type RunType = (typeof RUN_TYPES)[number];
export const ACTIVITY_STATUSES = ["completed", "missed"] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

// What was actually run, as opposed to planned
export type ActualDistances = {
  distance: number; // km
  intenseDistance: number; // km
};

type BaseActivity = {
  id: string;
  name: string;
  date: string; // ISO date YYYY-MM-DD
  status?: ActivityStatus;
  notes?: string; // free text: the session's details, or how it went. Omitted when empty
};

export type Run = BaseActivity & {
  type: "run";
  runType: RunType;
  distance: number; // km, as planned
  intenseDistance: number; // km, portion of distance that is intense, as planned
  actual?: ActualDistances; // set on runs marked completed, and only on those (see syncActual)
};

// Gym sessions have no distance and don't count toward load
export type GymSession = BaseActivity & { type: "gym" };

export type Activity = Run | GymSession;

export function isRun(activity: Activity): activity is Run {
  return activity.type === "run";
}

// What the app shows as an activity's type: a run's type, or gym
export type ActivityKind = RunType | "gym";

export function activityKind(activity: Activity): ActivityKind {
  return activity.type === "gym" ? "gym" : activity.runType;
}

export type ActivityType = Activity["type"];

export type Plan = {
  id: string;
  name: string;
  startDate: string; // ISO date, must be a Monday
  weekCount: number;
  activities: Activity[];
  priorWeeklyDistances: number[]; // up to 4 weekly totals before startDate, oldest first
  priorLongestRun: number | null; // km, longest run in the weeks before startDate (config.longRunLookbackWeeks)
  blockStarts: string[]; // ISO Mondays where a new block begins
  version: number; // increments on every save; a save from an older version is rejected
};

export type WeekStats = {
  startDate: string;
  endDate: string;
  acuteDistance: number;
  distanceByType: Record<RunType, number>; // acute distance by run type
  intenseDistance: number;
  easyDistance: number;
  percentEasy: number;
  longestRun: number;
  plannedDistance: number; // every run in the week as planned, missed and done ones included
  ranDistance: number; // what was run on runs marked done
  loggedRuns: number; // runs marked done or missed
};

export type LongRunLevel = "ok" | "warning" | "alert";

// How a run compares with the longest run in the weeks before it
export type LongRunCheck = {
  previousLongest: number; // km
  increasePercent: number; // (distance - previousLongest) / previousLongest × 100
  level: LongRunLevel;
};

export type WeekSummary = WeekStats & {
  chronicDistance: number | null; // null when there are no earlier weeks (plan or prior) to average
  chronicWeeks: number; // how many earlier weeks the chronic average uses (0 to config.chronicWeeks)
  // Chronic distance as if every earlier run had gone to plan (planned distances, missed runs included), to show
  // how missed or shorter runs change later weeks. Equal to chronicDistance when everything went to plan
  plannedChronicDistance: number | null;
  idealAcuteRange: [low: number, high: number] | null;
  acuteVsChronicChange: number | null; // (acute - chronic) / chronic × 100
  weekOverWeekChange: number | null; // null for first week
  longestRunVsPrevWeek: number | null;
  longestRunVs4WeekAvg: number | null;
  longestRunCheck: LongRunCheck | null; // the week's longest run vs the weeks before it; null without history
};
