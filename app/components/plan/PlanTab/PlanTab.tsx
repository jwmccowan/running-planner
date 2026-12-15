"use client";

import LoadChart from "../LoadChart";
import { usePlan } from "../plan-context";
import BigStepLines from "./BigStepLines";
import Calendar from "./Calendar";
import { useFollowWeek } from "./useFollowWeek";
import { useOpenAtWeek } from "./useOpenAtWeek";
import WeekCards from "./WeekCards";

// The Plan tab: big steps, the load chart, then the weeks. On a laptop the week sheet is a panel beside the
// calendar, so the weeks stay in view; on a phone it slides up over the tab
const PlanTab = () => {
  const { summaries, selectedWeek, shownWeek, currentWeek, openWeek, isDesktop, today } = usePlan();
  useFollowWeek(isDesktop ? summaries[shownWeek]?.startDate : undefined);

  // A plan under way opens at this week (or the week in the address, e.g. from Today's Next), once the browser
  // knows the date and the width. The first week is already in view
  const openingWeek = selectedWeek ?? currentWeek;
  const openAt = openingWeek ? summaries[openingWeek]?.startDate : undefined;
  useOpenAtWeek(today !== null && isDesktop !== null, openAt);

  return (
    <>
      <div className="px-4 md:px-6 pt-4 pb-4 flex flex-col gap-4">
        <BigStepLines />
        <LoadChart onSelect={openWeek} />
      </div>
      <div className="hidden md:block">
        <Calendar shown={shownWeek} />
      </div>
      <div className="md:hidden px-4">
        <WeekCards />
      </div>
    </>
  );
};

export default PlanTab;
