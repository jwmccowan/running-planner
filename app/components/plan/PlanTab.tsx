"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { stepWords } from "@/lib/big-steps";
import { WEEKDAYS, weekdayIndex } from "@/lib/dates";
import { formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import { addBlock, canPlaceBlock, moveBlock, removeBlock } from "@/lib/plan-edits";
import type { Activity, WeekSummary } from "@/lib/types";
import { AddBlockGap, BlockBar, BLOCK_MIME } from "../BlockBar";
import DayCell from "../DayCell";
import PlanLoadChart from "./LoadChart";
import { usePlan } from "./plan-context";
import { AddPriorWeeksPrompt, HereTag, RunChip, StepMark, WeekTotal } from "./bits";
import { WeekSheet } from "./WeekSheet";

const SHOWN_STEPS = 3;

// One line per big step above the chart, each linking to the chart in Insights that explains it.
// When there are none, the line isn't there
function BigStepLines() {
  const { steps, tabHref } = usePlan();
  if (steps.length === 0) return null;
  return (
    <ul data-big-steps className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
      {steps.slice(0, SHOWN_STEPS).map((step) => (
        <li key={`${step.kind}${step.week}`}>
          <StepMark level={step.level} /> Week {step.week} ·{" "}
          {step.kind === "week"
            ? `${formatDistance(step.summary.acuteDistance)}, ${stepWords(step.level)}`
            : `long run ${formatDistance(step.summary.longestRun)}, ${stepWords(step.level)}`}{" "}
          <Link
            href={tabHref("insights", step.week - 1, step.kind === "week" ? "#against" : "#long-run")}
            className="link font-semibold whitespace-nowrap"
          >
            See in Insights
          </Link>
        </li>
      ))}
      {steps.length > SHOWN_STEPS && (
        <li className="text-muted">
          and {steps.length - SHOWN_STEPS} more in{" "}
          <Link href={tabHref("insights", null, "#big-steps")} className="link">
            Insights
          </Link>
        </li>
      )}
    </ul>
  );
}

// A week's summary on its row: this week's tag, dates, total, and a ▲ for a long run that's a big step
function RowSummary({ summary, current }: { summary: WeekSummary; current: boolean }) {
  const long = summary.longestRunCheck?.level;
  return (
    <div className="px-3 py-2 text-[13px] leading-snug min-w-0">
      {current && <HereTag className="mb-0.5">This week</HereTag>}
      <div className="font-semibold text-ink whitespace-nowrap">{formatWeekRange(summary.startDate, summary.endDate)}</div>
      <div className="text-ink-soft">
        <WeekTotal summary={summary}>
          {current && summary.loggedRuns > 0
            ? `${formatNumber(summary.ranDistance)} of ${formatDistance(summary.acuteDistance)}`
            : undefined}
        </WeekTotal>
        {(long === "warning" || long === "alert") && (
          <>
            {" "}
            <StepMark level={long} label={`Long run ${formatDistance(summary.longestRun)}, ${stepWords(long)}`} />
          </>
        )}
      </div>
    </div>
  );
}

function useBlockDragging() {
  const { edits, update } = usePlan();
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const canDrop = (weekStart: string) => dragging !== null && canPlaceBlock(edits, weekStart);
  return {
    target,
    start: setDragging,
    end: () => {
      setDragging(null);
      setTarget(null);
    },
    dropProps: (weekStart: string) => ({
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes(BLOCK_MIME) || !canDrop(weekStart)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setTarget(weekStart);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setTarget(null);
      },
      onDrop: (e: React.DragEvent) => {
        if (!dragging || !canDrop(weekStart)) return;
        e.preventDefault();
        const from = dragging;
        update((prev) => moveBlock(prev, from, weekStart));
        setDragging(null);
        setTarget(null);
      },
    }),
  };
}

// The block bar (or, in Edit blocks mode, the gap to add one) above a week
function BlockAbove({ index, summary, drag }: { index: number; summary: WeekSummary; drag: ReturnType<typeof useBlockDragging> }) {
  const { blocks, editingBlocks, update } = usePlan();
  // Block 1 is only labelled once there's a second block to tell it apart from
  const block = blocks.length > 1 ? blocks.find((b) => b.startDate === summary.startDate) : undefined;
  if (block) {
    return (
      <BlockBar
        block={block}
        editable={editingBlocks}
        onDragStart={() => drag.start(summary.startDate)}
        onDragEnd={drag.end}
        onRemove={index > 0 ? () => update((prev) => removeBlock(prev, summary.startDate)) : undefined}
      />
    );
  }
  if (index > 0 && editingBlocks) return <AddBlockGap onAdd={() => update((prev) => addBlock(prev, summary.startDate))} />;
  return null;
}

// On a laptop: one row per week, its summary then its days. Clicking a row opens the week in the panel beside it
function Calendar({ shown }: { shown: number }) {
  const {
    summaries,
    byWeek,
    runChecks,
    today,
    currentWeek,
    openWeek,
    editDay,
    setStatus,
    moveActivity,
    missingPriorWeeks,
    editPriorWeeks,
    canEdit,
  } = usePlan();
  const drag = useBlockDragging();
  return (
    <div data-calendar>
      <div
        data-weekdays
        className="sticky z-20 grid border-y border-line bg-paper text-xs font-semibold text-muted"
        style={{ top: "var(--plan-header)", gridTemplateColumns: "9.5rem repeat(7, minmax(0, 1fr))" }}
      >
        <div />
        {WEEKDAYS.map((day) => (
          <div key={day} className="px-1.5 py-1.5">
            {day}
          </div>
        ))}
      </div>
      {summaries.map((summary, i) => {
        const current = currentWeek === i;
        const activities = byWeek.get(summary.startDate) ?? [];
        return (
          <div key={summary.startDate} className="relative px-0" {...drag.dropProps(summary.startDate)}>
            {drag.target === summary.startDate && (
              <div className="pointer-events-none absolute top-0 inset-x-0 h-6 z-20 border-2 border-dashed border-ink" />
            )}
            <div className="px-3">
              <BlockAbove index={i} summary={summary} drag={drag} />
            </div>
            <div
              data-week-start={summary.startDate}
              data-current-week={current || undefined}
              data-selected={shown === i || undefined}
              onClick={() => openWeek(i)}
              className={`grid border-b border-line cursor-pointer ${
                shown === i ? "bg-surface shadow-[inset_3px_0_0_var(--color-ink)]" : "hover:bg-surface-soft"
              }`}
              style={{ gridTemplateColumns: "9.5rem repeat(7, minmax(0, 1fr))" }}
            >
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openWeek(i);
                  }}
                  aria-label={`Week ${i + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}. Open week`}
                  aria-pressed={shown === i}
                  className="block w-full text-left"
                >
                  <RowSummary summary={summary} current={current} />
                </button>
                {i === 0 && missingPriorWeeks && canEdit && (
                  <div className="px-3 pb-2 -mt-1">
                    <AddPriorWeeksPrompt onClick={editPriorWeeks} />
                  </div>
                )}
              </div>
              {Array.from({ length: 7 }, (_, d) => {
                const date = new Date(Date.parse(summary.startDate) + d * 86400000).toISOString().slice(0, 10);
                return (
                  <DayCell
                    key={date}
                    date={date}
                    isToday={date === today}
                    activities={activities.filter((a) => a.date === date)}
                    runChecks={runChecks}
                    onEdit={editDay}
                    onStatusChange={canEdit ? setStatus : undefined}
                    onActivityMove={canEdit ? moveActivity : undefined}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// On a phone: one card per week with its runs; tapping it opens the week sheet
function WeekCards() {
  const { summaries, byWeek, runChecks, currentWeek, openWeek, today } = usePlan();
  const drag = useBlockDragging();
  return (
    <div data-week-cards>
      {summaries.map((summary, i) => {
        const current = currentWeek === i;
        const activities: Activity[] = [...(byWeek.get(summary.startDate) ?? [])].sort((a, b) => a.date.localeCompare(b.date));
        return (
          <div key={summary.startDate}>
            <BlockAbove index={i} summary={summary} drag={drag} />
            <button
              type="button"
              data-mobile-week={summary.startDate}
              data-current-week={current || undefined}
              onClick={() => openWeek(i)}
              aria-label={`Week ${i + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}. Open week`}
              className="block w-full text-left border-b border-line py-3 active:bg-surface-soft"
            >
              <span className="flex items-baseline gap-2 text-sm">
                {current && <HereTag>This week</HereTag>}
                <span className="font-semibold text-ink">{formatWeekRange(summary.startDate, summary.endDate)}</span>
                <span className="ml-auto text-ink-soft">
                  <WeekTotal summary={summary}>
                    {current && summary.loggedRuns > 0
                      ? `${formatNumber(summary.ranDistance)} of ${formatDistance(summary.acuteDistance)}`
                      : undefined}
                  </WeekTotal>
                </span>
              </span>
              {activities.length > 0 && (
                <span className="mt-2 flex flex-col gap-1">
                  {activities.map((a) => {
                    const check = runChecks.get(a.id);
                    return (
                      <span key={a.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2 text-xs">
                        <span className={a.date === today ? "font-bold text-ink" : "text-muted"}>
                          {a.date === today ? "Today" : WEEKDAYS[weekdayIndex(a.date)]}
                        </span>
                        <span className="flex items-center gap-1 min-w-0">
                          {check && check.level !== "ok" && <StepMark level={check.level} />}
                          <RunChip activity={a} className="py-1" showNotes />
                        </span>
                      </span>
                    );
                  })}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

// The Plan tab: big steps, the load chart, then the weeks. On a laptop the week sheet is a panel beside the
// calendar, so the weeks stay in view; on a phone it slides up over the tab
export default function PlanTab() {
  const { summaries, selectedWeek, currentWeek, openWeek, isDesktop, today } = usePlan();
  const shown = selectedWeek ?? currentWeek ?? 0;

  // A plan under way opens at this week (or the week in the address, e.g. from Today's Next), once the browser
  // knows the date
  const opened = useRef(false);
  // Next.js hides a tab you leave rather than unmounting it, so coming back to Plan opens at the week again
  useLayoutEffect(
    () => () => {
      opened.current = false;
    },
    []
  );
  useEffect(() => {
    if (opened.current || !today || isDesktop === null) return;
    opened.current = true;
    const week = selectedWeek ?? currentWeek;
    if (week === null || week === 0) return;
    scrollToWeek(summaries[week]?.startDate, false);
    // Only when the date and width first become known
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, isDesktop]);

  function selectFromChart(index: number) {
    openWeek(index);
    if (isDesktop) scrollToWeek(summaries[index]?.startDate, false);
  }

  return (
    <div className="md:grid md:grid-cols-[minmax(0,1fr)_22rem] lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 md:border-r border-line">
        <div className="px-4 md:px-6 pt-4 pb-4 flex flex-col gap-4">
          <BigStepLines />
          <PlanLoadChart onSelect={selectFromChart} />
        </div>
        <div className="hidden md:block">
          <Calendar shown={shown} />
        </div>
        <div className="md:hidden px-4">
          <WeekCards />
        </div>
      </div>
      <aside
        aria-label="Week"
        data-week-panel
        className="hidden md:block sticky self-start overflow-y-auto p-4 lg:p-5"
        style={{ top: "var(--plan-header)", maxHeight: "calc(100dvh - var(--plan-header))" }}
      >
        {summaries.length > 0 && <WeekSheet index={Math.min(shown, summaries.length - 1)} where="plan" />}
      </aside>
    </div>
  );
}

// Scrolls a week's row (or card) to just below the sticky header and weekday row
function scrollToWeek(weekStart: string | undefined, instant: boolean) {
  if (!weekStart) return;
  const target = [...document.querySelectorAll(`[data-week-start="${weekStart}"], [data-mobile-week="${weekStart}"]`)].find(
    (el) => el.getClientRects().length > 0
  );
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const header = document.querySelector("[data-plan-header]")?.parentElement;
  const weekdays = document.querySelector("[data-weekdays]");
  const covered = [header, weekdays]
    .filter((el): el is Element => !!el && el.getClientRects().length > 0 && getComputedStyle(el).position === "sticky")
    .reduce((sum, el) => sum + (el as HTMLElement).offsetHeight, 0);
  // Already in view (e.g. the first weeks, under the chart): leave the page where it is
  if (rect.top >= covered && rect.bottom <= window.innerHeight) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: rect.top + window.scrollY - covered - 8, behavior: instant || reduceMotion ? "auto" : "smooth" });
}
