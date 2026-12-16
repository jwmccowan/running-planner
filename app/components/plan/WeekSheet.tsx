"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { config } from "@/lib/config";
import { asPlannedPercent, bigStepText, formatPercentOf, missedRunEffectText, plannedAcuteLevel, stepWords, type BigStep } from "@/lib/big-steps";
import { WEEKDAY_LETTERS, WEEKDAYS, weekDates, weekdayIndex } from "@/lib/dates";
import { changeOnLastWeek, formatDistance, formatWeekRange } from "@/lib/format";
import { acuteLevel, acuteLevelWords, belowEasyTarget, easyLevel } from "@/lib/levels";
import type { WeekSummary } from "@/lib/types";
import { formatIncrease } from "../LongRunMarker";
import { usePlan } from "./plan-context";
import AddPriorWeeksPrompt from "./AddPriorWeeksPrompt";
import Figure from "./Figure";
import HereTag from "./HereTag";
import StepMark from "./StepMark";
import RunChip, { RunChipButton } from "../run/RunChip";
import StatusButton, { StatusMark } from "../run/StatusButton";
import { useBackdropClose } from "@/app/hooks/useBackdropClose";

// "Against the last four", or fewer early in a plan
function againstLabel(weeks: number): string {
  if (weeks === 1) return "Against last week";
  if (weeks === config.chronicWeeks) return "Against the last four";
  return `Against the last ${weeks} weeks`;
}

function WeekFigures({ summary, current }: { summary: WeekSummary; current: boolean }) {
  const { missingPriorWeeks, editPriorWeeks, summaries, canEdit } = usePlan();
  const level = acuteLevel(summary);
  const isFirst = summaries[0]?.startDate === summary.startDate;
  const ratio = summary.chronicDistance ? (summary.acuteDistance / summary.chronicDistance) * 100 : null;
  const asPlanned = asPlannedPercent(summary);
  const check = summary.longestRunCheck;
  const longLevel = check && check.level !== "ok" ? check.level : null;
  const longShare =
    summary.acuteDistance > 0 ? `${Math.round((summary.longestRun / summary.acuteDistance) * 100)}% of the week` : null;
  const longIncrease = check ? `${formatIncrease(check)} on your last ${config.longRunLookbackWeeks} weeks` : null;
  const longSub = [longShare, longIncrease].filter((part) => part !== null).join(" · ") || undefined;
  const stillToRun = summary.acuteDistance - summary.ranDistance;

  const ranFigure =
    current || summary.loggedRuns > 0
      ? {
          label: "Ran",
          value: formatDistance(summary.ranDistance),
          sub: `of ${formatDistance(summary.plannedDistance)} planned${
            current && stillToRun > 0.4 ? ` · ${formatDistance(summary.acuteDistance)} if the rest goes to plan` : ""
          }`,
        }
      : {
          label: "Planned",
          value: formatDistance(summary.acuteDistance),
          sub: summary.weekOverWeekChange === null ? undefined : changeOnLastWeek(summary.weekOverWeekChange),
        };

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
      <Figure name="ran" {...ranFigure} />
      <Figure
        name="acute"
        label={againstLabel(summary.chronicWeeks || config.chronicWeeks)}
        className={level === "alert" ? "text-alert" : level === "warning" ? "text-warning" : ""}
        value={
          ratio === null ? (
            "—"
          ) : (
            <>
              {(level === "warning" || level === "alert") && (
                <>
                  <StepMark level={level} />{" "}
                </>
              )}
              {formatPercentOf(ratio)}
            </>
          )
        }
        sub={
          summary.chronicDistance === null
            ? "no earlier weeks to compare with"
            : `of ${formatDistance(summary.chronicDistance)}, ${acuteLevelWords(summary)}${
                asPlanned !== null ? ` · ${formatPercentOf(asPlanned)} as planned` : ""
              }`
        }
      >
        {isFirst && missingPriorWeeks && canEdit && <AddPriorWeeksPrompt onClick={editPriorWeeks} />}
      </Figure>
      <Figure
        name="longest"
        label="Long run"
        className={longLevel === "alert" ? "text-alert" : longLevel === "warning" ? "text-warning" : ""}
        value={
          <>
            {longLevel && (
              <>
                <StepMark level={longLevel} />{" "}
              </>
            )}
            {formatDistance(summary.longestRun)}
          </>
        }
        sub={longSub}
      />
      <Figure
        name="easy"
        label="Easy"
        className={easyLevel(summary) === "warning" ? "text-warning" : ""}
        value={summary.acuteDistance > 0 ? `${Math.round(summary.percentEasy)}%` : "—"}
        sub={
          summary.acuteDistance === 0
            ? undefined
            : belowEasyTarget(summary)
              ? `under the ${config.easyTargetPercent}% target`
              : `target ${config.easyTargetPercent}%, met`
        }
      />
    </div>
  );
}

// One line per big step in the week, with the number that fits and a link to the chart that explains it
function StepLines({ steps, week }: { steps: BigStep[]; week: number }) {
  const { tabHref } = usePlan();
  if (steps.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5 text-[13px] leading-snug">
      {steps.map((step) => {
        const text = bigStepText(step);
        const lighter = step.kind === "week" && acuteLevel(step.summary) !== plannedAcuteLevel(step.summary);
        return (
          <li key={step.kind} data-big-step={step.kind}>
            <StepMark level={step.level} />{" "}
            {step.kind === "week" ? (
              <>
                {step.percentOfAverage === null
                  ? "A step up from nothing"
                  : `${formatPercentOf(step.percentOfAverage)} of its ${step.summary.chronicWeeks}-week average`}
                , {stepWords(step.level)}.{lighter && " Recent weeks were lighter than planned."}
              </>
            ) : (
              <>
                Long run {Math.round(step.check.increasePercent)}% longer than your last {config.longRunLookbackWeeks}{" "}
                weeks, {stepWords(step.level)}.
              </>
            )}{" "}
            <span className="text-ink-soft">{text.fit}</span>{" "}
            <Link href={tabHref("insights", week, step.kind === "week" ? "#against" : "#long-run")} className="link text-xs font-semibold">
              Why?
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// A thumb-sized target on a phone, compact beside the calendar on a laptop
const STEP_BUTTON =
  "grid size-11 md:size-8 place-items-center rounded text-ink-soft hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed";
const TEXT_BUTTON = "link inline-flex min-h-11 md:min-h-0 items-center text-sm font-semibold";

type WeekNavProps = {
  index: number;
};

// The weeks either side, and a way back to this week from any other
const WeekNav = ({ index }: WeekNavProps) => {
  const { summaries, currentWeek, openWeek } = usePlan();
  return (
    <div className="flex items-center gap-1">
      {currentWeek !== null && currentWeek !== index && (
        <button onClick={() => openWeek(currentWeek)} className={`${TEXT_BUTTON} mr-1.5`}>
          This week
        </button>
      )}
      <button
        onClick={() => openWeek(index - 1)}
        disabled={index === 0}
        aria-label="Previous week"
        title="Previous week"
        className={STEP_BUTTON}
      >
        <ChevronLeft size={18} aria-hidden />
      </button>
      <button
        onClick={() => openWeek(index + 1)}
        disabled={index === summaries.length - 1}
        aria-label="Next week"
        title="Next week"
        className={STEP_BUTTON}
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </div>
  );
};

export type WeekSheetProps = {
  index: number;
  // On a phone, the sheet closes back to the tab that opened it
  onClose?: () => void;
  // More links beside "What these mean"
  children?: React.ReactNode;
};

// The week sheet: four figures, the effect of missed runs, big steps, then every run with its status.
// One component for a phone's bottom sheet and a laptop's side panel, so the figures can't drift apart
export const WeekSheet = ({ index, onClose, children }: WeekSheetProps) => {
  const { summaries, byWeek, steps, effects, today, currentWeek, editDay, setStatus, generateWeek, canEdit } = usePlan();
  const summary = summaries[index];
  if (!summary) return null;
  const current = currentWeek === index;
  const activities = [...(byWeek.get(summary.startDate) ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const weekSteps = steps.filter((s) => s.week === index + 1);
  const effect = effects.find((e) => e.week === index + 1);
  const logged = activities.filter((a) => a.status !== undefined).length;
  const dates = weekDates(summary.startDate);

  return (
    <div data-week-sheet={summary.startDate} className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold flex items-center gap-2">
            {current && <HereTag>This week</HereTag>}
            Week {index + 1}
          </h2>
          <p className="text-sm text-muted">{formatWeekRange(summary.startDate, summary.endDate)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <WeekNav index={index} />
          {onClose && (
            <button onClick={onClose} className={TEXT_BUTTON}>
              Close
            </button>
          )}
        </div>
      </div>

      <WeekFigures summary={summary} current={current} />

      {effect && (
        <p data-missed-effect className="rounded-lg bg-surface px-3 py-2 text-[13px] leading-snug">
          {missedRunEffectText(effect)}
        </p>
      )}

      <StepLines steps={weekSteps} week={index} />

      {activities.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {activities.map((a) => {
            const isToday = a.date === today;
            return (
              <li key={a.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-2">
                <span className={`text-xs ${isToday ? "font-bold text-ink" : "text-muted"}`}>
                  {isToday ? "Today" : WEEKDAYS[weekdayIndex(a.date)]}
                </span>
                {canEdit ? (
                  <>
                    <RunChipButton activity={a} onClick={() => editDay(a.date)} action="Edit day" showNotes />
                    <StatusButton activity={a} onChange={setStatus} />
                  </>
                ) : (
                  <>
                    <RunChip activity={a} showNotes />
                    <StatusMark activity={a} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nothing planned this week yet.</p>
      )}

      {canEdit && (
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted mr-1">Edit a day</span>
          {dates.map((date, i) => {
            const has = activities.some((a) => a.date === date);
            return (
              <button
                key={date}
                data-sheet-date={date}
                aria-current={date === today ? "date" : undefined}
                onClick={() => editDay(date)}
                aria-label={`Edit ${WEEKDAYS[i]} ${date}${date === today ? " (today)" : ""}`}
                className={`relative flex-1 h-8 rounded border text-xs hover:bg-surface ${
                  date === today ? "border-volt bg-volt text-on-volt font-semibold" : "border-line text-muted"
                }`}
              >
                {WEEKDAY_LETTERS[i]}
                {has && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-faint" />}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        {canEdit && (
          <button
            onClick={() => generateWeek(summary.startDate)}
            disabled={logged > 0}
            aria-describedby={logged > 0 ? `no-generate-${index}` : undefined}
            className="rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-sm font-semibold text-ink hover:bg-surface disabled:border-line disabled:bg-surface-soft disabled:text-faint disabled:cursor-not-allowed"
          >
            Generate week…
          </button>
        )}
        {canEdit && logged > 0 && (
          <span id={`no-generate-${index}`}>Runs are marked done or missed, so this week can&apos;t be generated.</span>
        )}
        <Link href="/help#acute" target="_blank" rel="noopener" className="link">
          What these mean
        </Link>
        {children}
      </div>
    </div>
  );
};

// On a phone the week slides up over the tab that opened it. It's a modal dialog, so Escape and the scrim close it.
// Its height is fixed, so ‹ and › stay under your thumb as weeks with more or fewer runs come and go
export function PhoneWeekSheet({ index, onClose }: { index: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { summaries } = usePlan();
  const closeOnBackdrop = useBackdropClose(onClose);
  // Focus goes back to whatever opened the sheet (a week card, a chart's week) when it closes
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const summary = summaries[index];
  return (
    <dialog
      ref={ref}
      data-phone-sheet
      aria-label={summary ? `Week ${index + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}` : "Week"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={closeOnBackdrop.onPointerDown}
      onClick={closeOnBackdrop.onClick}
      className="m-0 mt-auto w-full max-w-none h-[88dvh] max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-2xl border-0 bg-raised text-ink p-0 shadow-2xl backdrop:bg-scrim/75"
    >
      <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" />
      <div className="px-4 pt-3 pb-6">
        <WeekSheet index={index} onClose={onClose} />
      </div>
    </dialog>
  );
}

