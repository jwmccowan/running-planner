import Link from "next/link";
import { config } from "@/lib/config";
import { formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import type { WeekSummary as WeekSummaryType } from "@/lib/types";
import { formatIncrease, longRunColor } from "./LongRunMarker";

// Green inside the ideal range, red outside, neutral when there's no history to compare against
export function acuteColor(summary: WeekSummaryType): string {
  if (!summary.idealAcuteRange) return "text-zinc-700";
  const [low, high] = summary.idealAcuteRange;
  return summary.acuteDistance >= low && summary.acuteDistance <= high ? "text-green-700" : "text-red-600";
}

// The week's date range turns blue instead of showing a visible badge, so the summary line doesn't wrap
export function weekRangeColor(current: boolean) {
  return current ? "text-blue-700" : "text-zinc-900";
}

export function ThisWeekLabel() {
  return <span className="sr-only">, This week</span>;
}

function ThisWeekDot() {
  return <span aria-hidden="true" className="ml-1.5 inline-block size-1.5 rounded-full bg-blue-600 align-middle" />;
}

export function AddPriorWeeksPrompt({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="Your running before the plan starts, so early weeks have something to compare against"
      className="text-xs text-blue-600 hover:text-blue-800"
    >
      Add prior weeks
    </button>
  );
}

function CompactWeekSummary({
  summary,
  current,
  onAddPriorWeeks,
}: {
  summary: WeekSummaryType;
  current: boolean;
  onAddPriorWeeks?: () => void;
}) {
  return (
    <div className="text-sm py-1 pr-4">
      <span className={`font-semibold ${weekRangeColor(current)}`}>
        {formatWeekRange(summary.startDate, summary.endDate)}
      </span>
      {current && <ThisWeekDot />}
      {current && <ThisWeekLabel />}
      <span className={`ml-2 ${acuteColor(summary)}`}>
        {formatDistance(summary.acuteDistance)}
      </span>
      {onAddPriorWeeks && (
        <div>
          <AddPriorWeeksPrompt onClick={onAddPriorWeeks} />
        </div>
      )}
    </div>
  );
}

// The stat lines of an expanded week (shared by the desktop summary column and the phone week card)
// Opens the matching section of the help page in a new tab, so unsaved plan edits aren't lost
function HelpLink({ section, label }: { section: string; label: string }) {
  return (
    <Link
      href={`/help#${section}`}
      target="_blank"
      rel="noopener"
      onClick={(e) => e.stopPropagation()}
      aria-label={`What is ${label}?`}
      title={`What is ${label}?`}
      className="inline-block ml-1 text-zinc-400 hover:text-zinc-700"
    >
      ⓘ
    </Link>
  );
}

export function WeekStats({
  summary,
  onAddPriorWeeks,
  onGenerate,
}: {
  summary: WeekSummaryType;
  onAddPriorWeeks?: () => void;
  onGenerate: () => void;
}) {
  const easyEnough = summary.percentEasy >= config.easyTargetPercent;

  const change = summary.acuteVsChronicChange;
  const chronicChangeStr = change === null ? "" : `(${change >= 0 ? "+" : ""}${Math.round(change)}%)`;
  const partialHistory =
    summary.chronicDistance !== null && summary.chronicWeeks < config.chronicWeeks
      ? ` (${summary.chronicWeeks} ${summary.chronicWeeks === 1 ? "wk" : "wks"})`
      : "";

  return (
    <>
      <div className="text-zinc-800">
        Chronic distance:{" "}
        {summary.chronicDistance === null ? "—" : formatNumber(summary.chronicDistance)}
        {partialHistory && <span className="text-zinc-500">{partialHistory}</span>}
        <HelpLink section="chronic" label="chronic distance" />
      </div>
      {onAddPriorWeeks && <AddPriorWeeksPrompt onClick={onAddPriorWeeks} />}
      <div className="text-zinc-800">
        Ideal acute range:{" "}
        {summary.idealAcuteRange === null
          ? "—"
          : `(${formatNumber(summary.idealAcuteRange[0])} – ${formatNumber(summary.idealAcuteRange[1])})`}
        <HelpLink section="range" label="the ideal acute range" />
      </div>
      <div className={acuteColor(summary)}>
        Acute distance: {formatNumber(summary.acuteDistance)} {chronicChangeStr}
        <HelpLink section="acute" label="acute distance" />
      </div>
      {summary.loggedRuns > 0 && (
        <div className="text-zinc-800">
          Ran: {formatNumber(summary.ranDistance)} of {formatNumber(summary.plannedDistance)} planned
          <HelpLink section="status" label="planned vs ran" />
        </div>
      )}
      <div className={easyEnough ? "text-green-700" : "text-red-600"}>
        Percent easy: {Math.round(summary.percentEasy)}%
        <HelpLink section="easy" label="percent easy" />
      </div>
      <div className={longRunColor(summary.longestRunCheck)}>
        Longest run: {formatNumber(summary.longestRun)}
        {summary.longestRunCheck && ` (${formatIncrease(summary.longestRunCheck)})`}
        <HelpLink section="long-run" label="the longest run check" />
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onGenerate();
        }}
        className="text-xs text-blue-600 hover:text-blue-800"
      >
        Generate week…
      </button>
    </>
  );
}

function ExpandedWeekSummary({
  summary,
  current,
  onAddPriorWeeks,
  onGenerate,
}: {
  summary: WeekSummaryType;
  current: boolean;
  onAddPriorWeeks?: () => void;
  onGenerate: () => void;
}) {
  return (
    <div className="text-sm leading-relaxed py-2 pr-4">
      <div className={`font-semibold ${weekRangeColor(current)}`}>
        {formatWeekRange(summary.startDate, summary.endDate)}
        {current && <ThisWeekDot />}
        {current && <ThisWeekLabel />}
      </div>
      <WeekStats summary={summary} onAddPriorWeeks={onAddPriorWeeks} onGenerate={onGenerate} />
    </div>
  );
}

export default function WeekSummary({
  summary,
  expanded,
  current,
  onAddPriorWeeks,
  onGenerate,
}: {
  summary: WeekSummaryType;
  expanded: boolean;
  current: boolean;
  onAddPriorWeeks?: () => void;
  onGenerate: () => void;
}) {
  if (expanded) {
    return (
      <ExpandedWeekSummary
        summary={summary}
        current={current}
        onAddPriorWeeks={onAddPriorWeeks}
        onGenerate={onGenerate}
      />
    );
  }
  return <CompactWeekSummary summary={summary} current={current} onAddPriorWeeks={onAddPriorWeeks} />;
}
