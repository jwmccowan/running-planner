import { formatDistance, formatWeekRange } from "@/lib/format";
import { acuteLevelWords } from "@/lib/levels";
import type { WeekSummary } from "@/lib/types";

// A week's name for screen readers: "Week 3, Dec 21 – 27: 34 km, inside your range. Open week"
export const loadWeekLabel = (summary: WeekSummary, index: number): string => {
  const words = acuteLevelWords(summary);
  const range = formatWeekRange(summary.startDate, summary.endDate);
  return `Week ${index + 1}, ${range}: ${formatDistance(summary.acuteDistance)}${words ? `, ${words}` : ""}. Open week`;
};
