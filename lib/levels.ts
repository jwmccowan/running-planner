import { config } from "./config";
import type { WeekSummary } from "./types";

// How a week's numbers read against the thresholds. Colour and words in the UI come from these levels,
// so components don't repeat the comparisons

// "below" is a down week or a taper, not a risk; null when there's no history to compare against
export type AcuteLevel = "below" | "ok" | "warning" | "alert";

// Rounding first means exactly 1.28× isn't "more than 1.28×" because of floating point
function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function acuteLevel(summary: WeekSummary): AcuteLevel | null {
  const chronic = summary.chronicDistance;
  if (chronic === null) return null;
  if (chronic === 0) return summary.acuteDistance > 0 ? "alert" : "ok";
  const ratio = round(summary.acuteDistance / chronic);
  if (ratio > config.acuteRangeAlert) return "alert";
  if (ratio > config.acuteRangeWarning) return "warning";
  if (ratio < config.acuteRangeLow) return "below";
  return "ok";
}

export const ACUTE_LEVEL_TEXT: Record<AcuteLevel, string> = {
  below: "below range",
  ok: "in range",
  warning: "near the top of the range",
  alert: "well above the range",
};

// Weeks with no running have nothing to judge
export function easyLevel(summary: WeekSummary): "ok" | "warning" {
  if (summary.acuteDistance === 0) return "ok";
  return round(summary.percentEasy) < config.easyWarningPercent ? "warning" : "ok";
}

export function belowEasyTarget(summary: WeekSummary): boolean {
  return summary.acuteDistance > 0 && round(summary.percentEasy) < config.easyTargetPercent;
}
