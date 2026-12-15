import { config } from "./config";
import { formatDistance } from "./format";
import type { WeekSummary } from "./types";

// How a week's numbers read against the thresholds. Colour and words in the UI come from these levels,
// so components don't repeat the comparisons

// "below" is a down week or a taper, not a risk; null when there's no history to compare against
export type AcuteLevel = "below" | "ok" | "warning" | "alert";

// Rounding first means exactly 1.3× isn't "more than 1.3×" because of floating point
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

// Above the range: amber or red
export function isBigStep(summary: WeekSummary): boolean {
  const level = acuteLevel(summary);
  return level === "warning" || level === "alert";
}

// The level in words. Above the range it says by how much, so the runner knows what to trim
// and a week just over reads as the near-miss it is: "above your range by 0.4 km". Amber and red are a big step
// and a much bigger step (DESIGN.md), so the words describe the change, not a danger
export function acuteLevelWords(summary: WeekSummary): string | null {
  const level = acuteLevel(summary);
  if (level === null) return null;
  if (level === "below") return "below your range";
  if (level === "ok") return "inside your range";
  const over = formatDistance(summary.acuteDistance - (summary.idealAcuteRange?.[1] ?? 0));
  return level === "warning" ? `above your range by ${over}` : `well above your range by ${over}`;
}

// Weeks with no running have nothing to judge
export function easyLevel(summary: WeekSummary): "ok" | "warning" {
  if (summary.acuteDistance === 0) return "ok";
  return round(summary.percentEasy) < config.easyWarningPercent ? "warning" : "ok";
}

export function belowEasyTarget(summary: WeekSummary): boolean {
  return summary.acuteDistance > 0 && round(summary.percentEasy) < config.easyTargetPercent;
}
