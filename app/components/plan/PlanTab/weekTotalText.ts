import { formatDistance, formatNumber } from "@/lib/format";
import type { WeekSummary } from "@/lib/types";

// This week's total once runs are logged, "13 of 35 km"; otherwise the week's total as usual
export const weekTotalText = (summary: WeekSummary, current: boolean): string | undefined =>
  current && summary.loggedRuns > 0
    ? `${formatNumber(summary.ranDistance)} of ${formatDistance(summary.acuteDistance)}`
    : undefined;
