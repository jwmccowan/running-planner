import Link from "next/link";
import type { PlanTabName } from "../plan-context";
import { PLAN_TABS, type TabHref } from "./planTabs";

export type HeaderTabsProps = {
  activeTab: PlanTabName;
  tabHref: TabHref;
};

const TAB_STYLES = {
  active: "bg-paper text-ink shadow-sm",
  inactive: "text-ink-soft hover:text-ink",
};

// On a laptop the tabs are a segmented control in the plan's header
const HeaderTabs = ({ activeTab, tabHref }: HeaderTabsProps) => (
  <nav aria-label="Plan tabs" className="hidden md:inline-flex gap-1 rounded-lg bg-surface p-1">
    {PLAN_TABS.map(({ tab, label }) => {
      const active = tab === activeTab;
      return (
        <Link
          key={tab}
          href={tabHref(tab)}
          aria-current={active ? "page" : undefined}
          className={`rounded-md px-3.5 py-1 text-sm font-semibold ${TAB_STYLES[active ? "active" : "inactive"]}`}
        >
          {label}
        </Link>
      );
    })}
  </nav>
);

export default HeaderTabs;
