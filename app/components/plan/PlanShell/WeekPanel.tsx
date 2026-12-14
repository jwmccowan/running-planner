import Link from "next/link";
import { usePlan, type PlanTabName } from "../plan-context";
import { WeekSheet } from "../WeekSheet";

export type WeekPanelProps = {
  tab: PlanTabName;
};

// On a laptop the week sheet is a panel on the right of every tab, so it stays in place, on the same week, as
// you switch tabs. Hidden on a phone, where the week sheet slides up over the tab instead
const WeekPanel = ({ tab }: WeekPanelProps) => {
  const { summaries, shownWeek, tabHref } = usePlan();
  if (summaries.length === 0) return null;
  const index = Math.min(shownWeek, summaries.length - 1);

  return (
    <aside
      aria-label="Week"
      data-week-panel
      className="hidden md:block sticky self-start overflow-y-auto p-4 lg:p-5"
      style={{ top: "var(--plan-header)", maxHeight: "calc(100dvh - var(--plan-header))" }}
    >
      <WeekSheet index={index}>
        {tab === "insights" && (
          <Link href={tabHref("plan", index)} className="link" data-open-in-plan>
            Open in Plan
          </Link>
        )}
      </WeekSheet>
    </aside>
  );
};

export default WeekPanel;
