"use client";

import { formatShortDate, plural } from "@/lib/format";
import { notLoggedBefore, todayLog } from "@/lib/logging";
import { planEndDate } from "@/lib/plan-settings";
import { usePlan } from "../plan-context";
import NextRun from "./NextRun";
import NotLoggedCard from "./NotLoggedCard";
import TodayActivitiesCard from "./TodayActivitiesCard";
import TodayCard from "./TodayCard";
import TodayHeading from "./TodayHeading";
import TodayWeekCard from "./TodayWeekCard";
import { useSeenOnToday } from "./useSeenOnToday";

const DAY_MS = 86400000;

// The Today tab: for logging, then a glance at the week. Today's activities and the days before today not logged
// yet, each with Log… (one dialog for done or missed, what was run and notes), this week, and what's next. On a
// laptop this week's sheet sits beside it, so there's no extra tap
const TodayTab = () => {
  const { edits, today, currentWeek } = usePlan();
  const { startDate, weekCount, activities } = edits;
  const seen = useSeenOnToday(today ? notLoggedBefore(activities, today) : []);

  if (!today) return <div className="min-h-[60vh]" />;
  const endDate = planEndDate(startDate, weekCount);
  const upcoming = today < startDate;
  const finished = today > endDate;
  const underWay = !upcoming && !finished;
  const log = todayLog(activities, today, seen);

  const daysToStart = Math.round((Date.parse(startDate) - Date.parse(today)) / DAY_MS);
  const whereThePlanIs = upcoming
    ? `The plan starts ${formatShortDate(startDate, { withWeekday: true })}, in ${plural(daysToStart, "day")}`
    : finished
      ? `The plan finished ${formatShortDate(endDate, { withWeekday: true })}`
      : `Week ${(currentWeek ?? 0) + 1} of ${weekCount}`;

  return (
    <div className="flex flex-col gap-3 p-4 md:mx-auto md:max-w-xl">
      <TodayHeading today={today}>{whereThePlanIs}</TodayHeading>

      {underWay && <TodayActivitiesCard today={today} activities={log.today} primaryId={log.primaryId} />}

      {!upcoming && <NotLoggedCard log={log} />}

      {currentWeek !== null && (
        <div className="md:hidden">
          <TodayWeekCard index={currentWeek} />
        </div>
      )}

      {log.next && !finished && (
        <TodayCard title="Next" name="next">
          <NextRun run={log.next} />
        </TodayCard>
      )}

      {finished && (
        <p className="text-sm text-muted">
          Insights shows how the plan went: what you ran against the plan, and how it built.
        </p>
      )}
    </div>
  );
};

export default TodayTab;
