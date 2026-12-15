import { isRun, type Activity, type Run } from "./types";

// Days before today shown in Not logged yet; the rest are counted
export const NOT_LOGGED_DAYS = 3;

export type LogDay = { date: string; activities: Activity[] };

export type TodayLog = {
  today: Activity[];
  // Days before today with something to log, oldest first, and any day logged since you came to Today
  notLogged: LogDay[];
  // Days with something to log beyond those shown
  moreDays: number;
  allLogged: boolean;
  // The one Log… in volt: today's first activity to log, or else the oldest before today
  primaryId: string | undefined;
  next: Run | undefined;
};

// By date, keeping the plan's order within a day
const byDate = (activities: Activity[]) => [...activities].sort((a, b) => a.date.localeCompare(b.date));

const isLogged = (activity: Activity) => activity.status !== undefined;

// Activities before today still to log, oldest first
export const notLoggedBefore = (activities: Activity[], today: string): Activity[] =>
  byDate(activities).filter((a) => a.date < today && !isLogged(a));

const groupByDate = (activities: Activity[]): LogDay[] => {
  const days = new Map<string, Activity[]>();
  for (const a of activities) days.set(a.date, [...(days.get(a.date) ?? []), a]);
  return [...days].map(([date, dayActivities]) => ({ date, activities: dayActivities }));
};

// What the Today tab lists. `seen` holds the activities before today that were shown not logged since you came
// to Today: one logged since stays where it is, with its ✓, so nothing moves while you work through the days
export const todayLog = (activities: Activity[], today: string, seen: ReadonlySet<string>): TodayLog => {
  const sorted = byDate(activities);
  const todays = sorted.filter((a) => a.date === today);
  const unlogged = notLoggedBefore(activities, today);
  const kept = sorted.filter((a) => a.date < today && (!isLogged(a) || seen.has(a.id)));

  const unloggedDays = [...new Set(unlogged.map((a) => a.date))];
  const shownUnloggedDays = new Set(unloggedDays.slice(0, NOT_LOGGED_DAYS));
  const notLogged = groupByDate(kept).filter(
    (day) => shownUnloggedDays.has(day.date) || !unloggedDays.includes(day.date)
  );

  return {
    today: todays,
    notLogged,
    moreDays: unloggedDays.length - shownUnloggedDays.size,
    allLogged: unloggedDays.length === 0,
    primaryId: (todays.find((a) => !isLogged(a)) ?? unlogged[0])?.id,
    next: sorted.filter(isRun).find((a) => a.date > today && !isLogged(a)),
  };
};
