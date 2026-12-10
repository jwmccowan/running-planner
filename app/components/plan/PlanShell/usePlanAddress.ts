import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { dayAddress, readPlanAddress, weekAddress, weekIndexOf } from "@/lib/plan-address";
import { tabPath, type PlanTabName } from "../plan-context";
import { openedHere, pushOpened, replaceAddress } from "./addressHistory";

export type PlanAddressOptions = {
  planId: string;
  startDate: string;
  weekCount: number;
  // null until the browser knows its width
  isDesktop: boolean | null;
  // A viewer has no day editor, so choosing a day opens its week instead
  canEdit: boolean;
};

const tabOf = (pathname: string, planId: string): PlanTabName => {
  if (pathname.startsWith(tabPath(planId, "today"))) return "today";
  if (pathname.startsWith(tabPath(planId, "insights"))) return "insights";
  return "plan";
};

// A plan's tab, the week whose sheet is open and the day being edited, all read from the address, with the
// ways to change them. On a laptop the week shows in a panel and its address is replaced as you move between
// weeks; on a phone a sheet opens over the tab, in a history entry of its own that Back closes. The day editor
// always gets an entry of its own
export const usePlanAddress = ({ planId, startDate, weekCount, isDesktop, canEdit }: PlanAddressOptions) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = tabOf(pathname, planId);
  const { week: selectedWeek, day } = readPlanAddress(searchParams, startDate, weekCount);
  const editingDate = canEdit ? day : null;
  const weekInAddress = searchParams.has("week");

  useOneOfWeekOrDay(pathname, day, weekInAddress);

  const openWeek = (index: number) => {
    const url = weekAddress(pathname, index);
    if (isDesktop || weekInAddress) replaceAddress(url);
    else pushOpened(url, "week");
  };

  const closeWeek = () => {
    if (openedHere("week")) window.history.back();
    else replaceAddress(pathname);
  };

  const editDay = (date: string) => {
    const index = weekIndexOf(date, startDate, weekCount);
    if (!canEdit) {
      if (index !== null && selectedWeek !== index) openWeek(index);
      return;
    }
    // On a laptop the panel moves to the day's week first, so it's there when the editor closes
    if (isDesktop && index !== null && selectedWeek !== index) replaceAddress(weekAddress(pathname, index));
    pushOpened(dayAddress(pathname, date), "day");
  };

  const closeDay = () => {
    if (openedHere("day")) window.history.back();
    else replaceAddress(selectedWeek === null ? pathname : weekAddress(pathname, selectedWeek));
  };

  // Another tab's address. On a laptop the open week comes along, since its panel is on every tab
  const tabHref = (to: PlanTabName, week?: number | null, hash = "") => {
    const keptWeek = week === undefined ? (isDesktop ? selectedWeek : null) : week;
    const path = tabPath(planId, to);
    return `${keptWeek === null ? path : weekAddress(path, keptWeek)}${hash}`;
  };

  return { tab, selectedWeek, editingDate, openWeek, closeWeek, editDay, closeDay, tabHref };
};

// A day names its week, so an address with both drops the week
const useOneOfWeekOrDay = (pathname: string, day: string | null, weekInAddress: boolean) => {
  useEffect(() => {
    if (day && weekInAddress) replaceAddress(`${dayAddress(pathname, day)}${window.location.hash}`);
  }, [pathname, day, weekInAddress]);
};
