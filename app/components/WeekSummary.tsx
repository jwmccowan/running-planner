import Link from "next/link";
import { config } from "@/lib/config";
import { changeOnAverage, changeOnLastWeek, formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import { ACUTE_LEVEL_TEXT, acuteLevel, belowEasyTarget, easyLevel } from "@/lib/levels";
import type { WeekSummary as WeekSummaryType } from "@/lib/types";
import { formatIncrease, longRunColor } from "./LongRunMarker";

// Neutral unless the week is a risk: amber above the range, red well above it
export function acuteColor(summary: WeekSummaryType): string {
  const level = acuteLevel(summary);
  if (level === "alert") return "text-alert";
  if (level === "warning") return "text-warning";
  return "text-ink";
}

// The level in words, when there's something to say
export function acuteLevelText(summary: WeekSummaryType): string | null {
  const level = acuteLevel(summary);
  return level && level !== "ok" ? ACUTE_LEVEL_TEXT[level] : null;
}

// A week's total where space is tight: a ▲ when it's a risk, and the level in words for hover and screen readers
export function AcuteTotal({ summary }: { summary: WeekSummaryType }) {
  const text = acuteLevelText(summary);
  const level = acuteLevel(summary);
  return (
    <span data-acute-level={level ?? undefined} className={acuteColor(summary)} title={text ?? undefined}>
      {(level === "warning" || level === "alert") && (
        <span aria-hidden="true" className="font-bold mr-0.5">
          ▲
        </span>
      )}
      {formatDistance(summary.acuteDistance)}
      {text && <span className="sr-only">, {text}</span>}
    </span>
  );
}

// The week's date range turns blue instead of showing a visible badge, so the summary line doesn't wrap
export function weekRangeColor(current: boolean) {
  return current ? "text-here" : "text-ink";
}

export function ThisWeekLabel() {
  return <span className="sr-only">, This week</span>;
}

function ThisWeekDot() {
  return <span aria-hidden="true" className="ml-1.5 inline-block size-1.5 rounded-full bg-here align-middle" />;
}

export function AddPriorWeeksPrompt({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="Your running before the plan starts, so early weeks have something to compare against"
      className="text-xs link"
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
      <span className="ml-2">
        <AcuteTotal summary={summary} />
      </span>
      {onAddPriorWeeks && (
        <div>
          <AddPriorWeeksPrompt onClick={onAddPriorWeeks} />
        </div>
      )}
    </div>
  );
}

// The expanded week's numbers (shared by the desktop summary column and the phone week card)
// One help link for the panel. It opens in a new tab, so unsaved plan edits aren't lost
function HelpLink() {
  return (
    <Link
      href="/help#acute"
      target="_blank"
      rel="noopener"
      onClick={(e) => e.stopPropagation()}
      className="text-xs link"
    >
      What these mean
    </Link>
  );
}

// Acute distance on its ideal range: the band is the range, the tick is this week
function RangeBar({ summary }: { summary: WeekSummaryType }) {
  if (!summary.idealAcuteRange) return null;
  const [low, high] = summary.idealAcuteRange;
  const max = Math.max(high * 1.25, summary.acuteDistance * 1.05, 1);
  const at = (km: number) => `${(Math.min(km, max) / max) * 100}%`;
  return (
    <div aria-hidden className="relative h-2 my-1.5 rounded-full bg-surface">
      <span className="absolute inset-y-0 rounded-full bg-line-strong" style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }} />
      <span
        className={`absolute -top-1 h-4 w-[3px] -translate-x-1/2 rounded-full bg-current ${acuteColor(summary)}`}
        style={{ left: at(summary.acuteDistance) }}
      />
    </div>
  );
}

// The week's easy and intense shares, grey and indigo, with a tick at the easy target
function EasyBar({ summary }: { summary: WeekSummaryType }) {
  if (summary.acuteDistance === 0) return null;
  return (
    <div data-easy-bar aria-hidden className="relative h-1.5 my-1 rounded-full overflow-hidden bg-intense">
      <span className="absolute inset-y-0 left-0 bg-faint" style={{ width: `${summary.percentEasy}%` }} />
      <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${config.easyTargetPercent}%` }} />
    </div>
  );
}

function Stat({
  name,
  value,
  label,
  className = "",
  children,
}: {
  name: string;
  value: React.ReactNode;
  label: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div data-stat={name}>
      <div className={`text-base font-semibold leading-tight tabular-nums ${className}`}>{value}</div>
      {children}
      <div className="text-xs text-muted leading-snug">{label}</div>
    </div>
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
  const levelText = acuteLevelText(summary);
  const check = summary.longestRunCheck;
  const flagged = check?.level === "warning" || check?.level === "alert";
  const changes = [
    summary.weekOverWeekChange === null ? null : changeOnLastWeek(summary.weekOverWeekChange),
    summary.acuteVsChronicChange === null ? null : changeOnAverage(summary.acuteVsChronicChange, summary.chronicWeeks),
  ].filter((c) => c !== null);

  return (
    <div className="flex flex-col gap-3 mt-1">
      <div data-stat="acute">
        <div className={`text-2xl font-bold leading-none tabular-nums ${acuteColor(summary)}`}>
          {formatNumber(summary.acuteDistance)} <span className="text-sm font-semibold">km</span>
        </div>
        <RangeBar summary={summary} />
        <div className="text-xs text-muted leading-snug">
          <div>
            {summary.idealAcuteRange
              ? `Ideal ${formatNumber(summary.idealAcuteRange[0])}–${formatDistance(summary.idealAcuteRange[1])}`
              : "No earlier weeks to compare with"}
          </div>
          {changes.map((c) => (
            <div key={c}>{c}</div>
          ))}
          {levelText && <div className={`font-medium ${acuteColor(summary)}`}>{levelText}</div>}
        </div>
        {onAddPriorWeeks && <AddPriorWeeksPrompt onClick={onAddPriorWeeks} />}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {summary.loggedRuns > 0 && (
          <Stat
            name="ran"
            value={`${formatNumber(summary.ranDistance)} of ${formatNumber(summary.plannedDistance)}`}
            label="km ran of planned"
          />
        )}
        <Stat
          name="easy"
          value={`${Math.round(summary.percentEasy)}%`}
          label={belowEasyTarget(summary) ? `easy · target ${config.easyTargetPercent}%` : "easy"}
          className={easyLevel(summary) === "warning" ? "text-warning" : ""}
        >
          <EasyBar summary={summary} />
        </Stat>
        <Stat
          name="chronic"
          value={summary.chronicDistance === null ? "—" : formatNumber(summary.chronicDistance)}
          label={`${summary.chronicDistance === null ? config.chronicWeeks : summary.chronicWeeks}-week average`}
        />
        <Stat
          name="longest"
          value={
            <>
              {flagged && <span aria-hidden="true">▲ </span>}
              {formatDistance(summary.longestRun)}
            </>
          }
          label={check ? `longest, ${formatIncrease(check)} on ${config.longRunLookbackWeeks} wks` : "longest run"}
          className={longRunColor(check)}
        />
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onGenerate();
          }}
          className="text-xs link"
        >
          Generate week…
        </button>
        <HelpLink />
      </div>
    </div>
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
    <div className="text-sm py-2 pr-4">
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
