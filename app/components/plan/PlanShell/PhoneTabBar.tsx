import Link from "next/link";
import type { PlanTabName } from "../plan-context";
import { PLAN_TABS, type TabHref } from "./planTabs";

export type PhoneTabBarProps = {
  activeTab: PlanTabName;
  tabHref: TabHref;
};

const TAB_STYLES = {
  active: { tab: "text-ink", mark: "bg-volt" },
  inactive: { tab: "text-muted", mark: "bg-transparent" },
};

// A phone's tabs sit at the bottom, in reach of a thumb, with a volt mark on the current one. The open week
// stays behind, since on a phone it's a sheet over the tab
const PhoneTabBar = ({ activeTab, tabHref }: PhoneTabBarProps) => (
  <nav
    aria-label="Plan tabs"
    className="md:hidden fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]"
  >
    {PLAN_TABS.map(({ tab, label }) => {
      const active = tab === activeTab;
      const styles = TAB_STYLES[active ? "active" : "inactive"];
      return (
        <Link
          key={tab}
          href={tabHref(tab, null)}
          aria-current={active ? "page" : undefined}
          className={`flex-1 flex flex-col items-center gap-1 pt-2 pb-2.5 text-[13px] font-semibold ${styles.tab}`}
        >
          <span aria-hidden className={`block h-1 w-6 rounded-full ${styles.mark}`} />
          {label}
        </Link>
      );
    })}
  </nav>
);

export default PhoneTabBar;
