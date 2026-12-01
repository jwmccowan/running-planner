import { config } from "@/lib/config";
import { formatDistance, formatNumber } from "@/lib/format";
import type { LongRunCheck } from "@/lib/types";

// "+12.5%"
export function formatIncrease(check: LongRunCheck): string {
  return `${check.increasePercent >= 0 ? "+" : ""}${formatNumber(check.increasePercent)}%`;
}

export function longRunDescription(distance: number, check: LongRunCheck): string {
  return `${formatDistance(distance)} is ${formatIncrease(check)} on your longest run in the previous ${config.longRunLookbackWeeks} weeks (${formatDistance(check.previousLongest)})`;
}

// Green within the limit, amber over the warning threshold, red over the alert threshold, neutral without history
export function longRunColor(check: LongRunCheck | null): string {
  if (!check) return "text-zinc-800";
  if (check.level === "alert") return "text-red-600";
  if (check.level === "warning") return "text-amber-600";
  return "text-green-700";
}

// A ▲ before a run that's a big jump on the longest run in the previous weeks
export default function LongRunMarker({ distance, check }: { distance: number; check: LongRunCheck | undefined }) {
  if (!check || check.level === "ok") return null;
  const label = longRunDescription(distance, check);
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-long-run={check.level}
      className={`font-bold mr-0.5 ${longRunColor(check)}`}
    >
      ▲
    </span>
  );
}
