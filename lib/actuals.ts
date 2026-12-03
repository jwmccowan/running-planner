import type { Activity, ActualDistances } from "./types";

// Planned vs what was run. A run marked done records what was run, starting from the plan; the plan stays
// as it was, so editing one doesn't change the other.

// Gives a done run its actual distances (the plan, if it has none yet) and removes them from anything else
export function syncActual(activity: Activity): Activity {
  const done = activity.type === "run" && activity.status === "completed";
  if (done) {
    return activity.actual
      ? activity
      : { ...activity, actual: { distance: activity.distance, intenseDistance: activity.intenseDistance } };
  }
  if (!activity.actual) return activity;
  const withoutActual = { ...activity };
  delete withoutActual.actual;
  return withoutActual;
}

// The distances that count: what was run for a done run, the plan otherwise
export function countedDistances(activity: Activity): ActualDistances {
  return activity.actual ?? { distance: activity.distance, intenseDistance: activity.intenseDistance };
}

// Whether a done run's distance differs from the plan, to show both
export function ranDifferently(activity: Activity): boolean {
  return activity.actual !== undefined && activity.actual.distance !== activity.distance;
}
