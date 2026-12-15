import { formatWeekRange } from "@/lib/format";
import type { WeekSummary } from "@/lib/types";

// "Week 3, Dec 21 – 27", the start of each chart week's name for screen readers
export const weekTitle = (summary: WeekSummary, index: number): string =>
  `Week ${index + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}`;
