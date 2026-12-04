"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, Ellipsis, Redo2, TriangleAlert, Undo2 } from "lucide-react";
import type { Activity, ActivityStatus, Plan } from "@/lib/types";
import {
  addBlock,
  applySettings,
  canMoveActivity,
  canPlaceBlock,
  moveActivity,
  moveBlock,
  removeBlock,
  replaceDay,
  replaceWeek,
  setActivityStatus,
  setPriorWeeks,
  type PlanEdits,
  type PriorWeeks,
} from "@/lib/plan-edits";
import type { PlanSettingsFields } from "@/lib/plan-settings";
import { computeWeekSummaries, groupActivitiesByWeek, longRunChecks } from "@/lib/calculations";
import { WEEKDAYS } from "@/lib/dates";
import { formatPlanRange } from "@/lib/format";
import { loadChart } from "@/lib/load-chart";
import { currentWeekStart, planEndDate } from "@/lib/plan-settings";
import { useUndoHistory } from "@/lib/use-undo-history";
import { deletePlanAction, loadNewerPlanAction, savePlanAction } from "@/app/actions";
import WeekRow from "./WeekRow";
import LoadChart from "./LoadChart";
import MobileWeekCard from "./MobileWeekCard";
import DayEditorModal from "./DayEditorModal";
import GenerateWeekModal from "./GenerateWeekModal";
import PriorWeeksModal from "./PriorWeeksModal";
import PlanSettingsModal from "./PlanSettingsModal";
import { AddBlockGap, BlockBar, BLOCK_MIME } from "./BlockBar";
import { blockInfos } from "@/lib/blocks";
import type { WeekActions } from "./week-actions";
import SiteHeader from "./SiteHeader";
import { useAutosave } from "./use-autosave";
import { useToday } from "./use-today";

function toEdits(plan: Plan): PlanEdits {
  return {
    name: plan.name,
    startDate: plan.startDate,
    weekCount: plan.weekCount,
    activities: plan.activities,
    priorWeeklyDistances: plan.priorWeeklyDistances ?? [],
    priorLongestRun: plan.priorLongestRun ?? null,
    blockStarts: plan.blockStarts ?? [],
  };
}

export default function PlanView({ plan, user }: { plan: Plan; user: { email: string; name: string } }) {
  const {
    value: edits,
    set: setEdits,
    reset: resetEdits,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useUndoHistory<PlanEdits>(toEdits(plan));
  const { name, startDate, weekCount, activities, priorWeeklyDistances, priorLongestRun, blockStarts } = edits;
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [generatingWeek, setGeneratingWeek] = useState<string | null>(null);
  const [editingPriorWeeks, setEditingPriorWeeks] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    function closeOnOutsideClick(e: PointerEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);
  const [deleting, startDeleting] = useTransition();
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(new Set());
  const [editingBlocks, setEditingBlocks] = useState(false);
  const [draggingBlock, setDraggingBlock] = useState<string | null>(null);
  const [blockDropTarget, setBlockDropTarget] = useState<string | null>(null);
  const stickyHeader = useRef<HTMLDivElement>(null);
  const weekdays = useRef<HTMLDivElement>(null);
  // The weekday row sticks just below the header, whose height changes as its buttons wrap
  const [headerHeight, setHeaderHeight] = useState(0);
  useEffect(() => {
    const header = stickyHeader.current;
    if (!header) return;
    const observer = new ResizeObserver(() => setHeaderHeight(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const savePlanEdits = useCallback(
    (toSave: PlanEdits, version: number) => savePlanAction({ id: plan.id, ...toSave, version }),
    [plan.id]
  );
  const loadNewerEdits = useCallback(
    async (version: number) => {
      const newer = await loadNewerPlanAction(plan.id, version);
      return newer && { value: toEdits(newer), version: newer.version };
    },
    [plan.id]
  );
  // Shown after the plan was reloaded with changes from elsewhere, until dismissed
  const [reloaded, setReloaded] = useState(false);
  const { status: saveStatus, saveNow } = useAutosave({
    value: edits,
    version: plan.version,
    save: savePlanEdits,
    loadNewer: loadNewerEdits,
    onNewer: (newer) => {
      resetEdits(newer);
      setReloaded(true);
    },
    // A dialog's changes are based on the plan it opened with, so don't swap the plan under it
    paused: editingDate !== null || generatingWeek !== null || editingPriorWeeks || editingSettings || draggingBlock !== null,
  });
  // Edits not saved yet, or still saving. After a conflict they can't be saved, and the banner says so
  const hasUnsavedEdits = saveStatus === "unsaved" || saveStatus === "saving" || saveStatus === "failed";

  useEffect(() => {
    if (!hasUnsavedEdits) return;
    function warnBeforeLeaving(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [hasUnsavedEdits]);

  // Leaving inside the app saves straight away; only edits whose save failed need asking about
  function handleLeave(e: React.MouseEvent): Promise<void> | void {
    if (saveStatus === "failed") {
      if (!window.confirm("Your latest changes couldn't be saved. Leave without them?")) e.preventDefault();
      return;
    }
    return saveNow();
  }

  const summaries = computeWeekSummaries(activities, startDate, weekCount, priorWeeklyDistances, priorLongestRun);
  const blocks = blockInfos(summaries, blockStarts);
  const runChecks = longRunChecks(activities, startDate, priorLongestRun);
  // Week 1 nudges toward prior weeks until both the weekly distances and the longest run are filled in
  const missingPriorWeeks = priorWeeklyDistances.length === 0 || priorLongestRun === null;
  const byWeek = groupActivitiesByWeek(activities);

  function toggleWeek(startDate: string) {
    setExpandedWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(startDate)) {
        next.delete(startDate);
      } else {
        next.add(startDate);
      }
      return next;
    });
  }

  // Expands a week and scrolls to it (from the load chart, or the current week on opening), clear of the
  // sticky header. Expanding a week doesn't move its top, so the scroll can be worked out before the re-render.
  function showWeek(weekStart: string, { instant = false } = {}) {
    setExpandedWeeks((prev) => new Set(prev).add(weekStart));
    const target = [
      ...document.querySelectorAll(`[data-week-start="${weekStart}"], [data-mobile-week="${weekStart}"]`),
    ].find((el) => el.getClientRects().length > 0);
    if (!target) return;
    // On desktop the header and weekday row stay at the top of the screen; on a phone nothing does
    const covered = [stickyHeader.current, weekdays.current]
      .filter((el) => el && el.getClientRects().length > 0 && getComputedStyle(el).position === "sticky")
      .reduce((sum, el) => sum + el!.offsetHeight, 0);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: target.getBoundingClientRect().top + window.scrollY - covered - 8,
      behavior: instant || reduceMotion ? "auto" : "smooth",
    });
  }

  // A plan that's under way opens at the current week, once the browser knows the date. The first week is
  // already in view under the chart, so it's only expanded
  const today = useToday(null);
  const openedAtToday = useRef(false);
  useEffect(() => {
    if (!today || openedAtToday.current) return;
    openedAtToday.current = true;
    const week = currentWeekStart(today, startDate, weekCount);
    if (week === startDate) setExpandedWeeks((prev) => new Set(prev).add(week));
    else if (week) showWeek(week, { instant: true });
    // Only when the date first becomes known, not after later edits to the plan's dates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  function handleDayEdit(date: string, updated: Activity[]) {
    setEdits((prev) => replaceDay(prev, date, updated));
    setEditingDate(null);
  }

  function handleWeekGenerate(weekStart: string, generated: Activity[]) {
    setEdits((prev) => replaceWeek(prev, weekStart, generated));
    setGeneratingWeek(null);
  }

  function handlePriorWeeksEdit(updated: PriorWeeks) {
    setEdits((prev) => setPriorWeeks(prev, updated));
    setEditingPriorWeeks(false);
  }

  function handleSettingsEdit(updated: PlanSettingsFields & Pick<Plan, "name">) {
    setEdits((prev) => applySettings(prev, updated));
    setEditingSettings(false);
  }

  function handleStatusChange(activityId: string, status: ActivityStatus | undefined) {
    setEdits((prev) => setActivityStatus(prev, activityId, status));
  }

  function handleActivityMove(activityId: string, date: string) {
    if (!canMoveActivity(edits, activityId, date)) return;
    setEdits((prev) => moveActivity(prev, activityId, date));
  }

  function handleBlockAdd(weekStart: string) {
    setEdits((prev) => addBlock(prev, weekStart));
  }

  function handleBlockRemove(weekStart: string) {
    setEdits((prev) => removeBlock(prev, weekStart));
  }

  function canDropBlock(weekStart: string): boolean {
    return draggingBlock !== null && canPlaceBlock(edits, weekStart);
  }

  function handleBlockDragOver(e: React.DragEvent, weekStart: string) {
    if (!e.dataTransfer.types.includes(BLOCK_MIME) || !canDropBlock(weekStart)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setBlockDropTarget(weekStart);
  }

  function handleBlockDragLeave(e: React.DragEvent) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setBlockDropTarget(null);
  }

  function handleBlockDrop(e: React.DragEvent, weekStart: string) {
    if (!draggingBlock || !canDropBlock(weekStart)) return;
    e.preventDefault();
    const from = draggingBlock;
    setEdits((prev) => moveBlock(prev, from, weekStart));
    setDraggingBlock(null);
    setBlockDropTarget(null);
  }

  function handleBlockDragEnd() {
    setDraggingBlock(null);
    setBlockDropTarget(null);
  }


  return (
    <>
      <div ref={stickyHeader} className="md:sticky top-0 z-30 bg-white">
        <SiteHeader user={user} onLeave={handleLeave} />
        <div data-plan-header className="flex flex-wrap items-end gap-x-4 gap-y-3 px-4 md:px-6 pt-4 pb-3 border-b md:border-b-0 border-zinc-200">
          <div className="w-full md:w-auto">
            <h1 className="text-2xl font-bold tracking-tight">{name}</h1>
            <p className="text-sm text-zinc-500">
              {formatPlanRange(startDate, planEndDate(startDate, weekCount))} · {weekCount}{" "}
              {weekCount === 1 ? "week" : "weeks"}
            </p>
          </div>
          <div className="flex items-center gap-1 md:ml-auto">
            <button
              onClick={undo}
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Cmd+Z)"
              className="p-1.5 rounded text-zinc-700 hover:bg-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Undo2 size={18} aria-hidden />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Cmd+Shift+Z)"
              className="p-1.5 rounded text-zinc-700 hover:bg-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Redo2 size={18} aria-hidden />
            </button>
          </div>
          {editingBlocks && (
            <button
              onClick={() => setEditingBlocks(false)}
              className="px-2.5 py-1 text-sm rounded-full bg-ink text-white hover:bg-zinc-700"
            >
              Done editing blocks
            </button>
          )}
          <div ref={menuRef} className="relative">
            <button
              ref={menuButton}
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="More actions"
              title="More actions"
              aria-expanded={menuOpen}
              className="p-1.5 rounded text-zinc-700 hover:bg-zinc-100"
            >
              <Ellipsis size={18} aria-hidden />
            </button>
            {menuOpen && (
              <div className="absolute left-0 md:left-auto md:right-0 top-full mt-1 z-40 w-44 rounded border border-zinc-200 bg-white shadow-lg py-1">
                {[
                  { label: "Plan settings", action: () => setEditingSettings(true) },
                  { label: "Prior weeks", action: () => setEditingPriorWeeks(true) },
                  {
                    label: editingBlocks ? "Done editing blocks" : "Edit blocks",
                    action: () => setEditingBlocks((prev) => !prev),
                  },
                ].map(({ label, action }) => (
                  <button
                    key={label}
                    onClick={() => {
                      // Focus goes back to the menu button, so a dialog returns it there when it closes
                      menuButton.current?.focus();
                      setMenuOpen(false);
                      action();
                    }}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-zinc-100 active:bg-zinc-100"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span
            role="status"
            data-save-status={saveStatus}
            className={`ml-auto md:ml-0 px-1 py-1 text-sm whitespace-nowrap flex items-center gap-1 ${
              saveStatus === "failed" || saveStatus === "conflict" ? "text-alert font-medium" : "text-zinc-400"
            }`}
          >
            {saveStatus === "saved" && <Check size={14} aria-hidden />}
            {(saveStatus === "failed" || saveStatus === "conflict") && <TriangleAlert size={14} aria-hidden />}
            {saveStatus === "saved" ? "Saved" : saveStatus === "failed" || saveStatus === "conflict" ? "Not saved" : "Saving…"}
          </span>
        </div>
      </div>
      <div className="px-4 md:px-6 py-4">
        {saveStatus === "failed" && (
          <div className="mb-4 text-sm border border-red-200 bg-red-50 rounded p-3 flex items-center gap-3">
            <p className="text-red-700">
              Your changes couldn&apos;t be saved. They&apos;re still here, so check your connection and
              try again.
            </p>
            <button
              onClick={() => void saveNow()}
              className="ml-auto px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700 whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}
        {reloaded && (
          <div role="status" className="mb-4 text-sm border border-blue-200 bg-blue-50 rounded p-3 flex items-center gap-3">
            <p className="text-blue-800">
              This plan was changed somewhere else, e.g. by Claude, so it&apos;s been updated here. Undo starts
              again from now.
            </p>
            <button
              onClick={() => setReloaded(false)}
              className="ml-auto px-3 py-1 rounded border border-blue-300 text-blue-800 hover:bg-blue-100 whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}
        {saveStatus === "conflict" && (
          <div className="mb-4 text-sm border border-red-200 bg-red-50 rounded p-3 flex items-center gap-3">
            <p className="text-red-700">
              This plan was changed somewhere else since you opened it, so your changes weren&apos;t
              saved. Reload to get the latest version. Unsaved changes here will be lost.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="ml-auto px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700 whitespace-nowrap"
            >
              Reload
            </button>
          </div>
        )}
        <LoadChart
          chart={loadChart(summaries, blockStarts)}
          currentWeek={today ? currentWeekStart(today, startDate, weekCount) : null}
          onShowWeek={showWeek}
        />
      </div>
      <div
        ref={weekdays}
        data-weekdays
        className="hidden md:grid md:sticky z-20 gap-px px-6 py-1.5 bg-zinc-50 border-y border-zinc-200"
        style={{ top: headerHeight, gridTemplateColumns: "minmax(0, 1.5fr) repeat(7, minmax(0, 1fr))" }}
      >
        <div />
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-xs font-semibold text-zinc-500 px-1"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="px-4 pb-4 md:px-6 md:pb-6 md:pt-3">
        {summaries.map((summary, i) => {
          const weekActivities = byWeek.get(summary.startDate) ?? [];
          // Block 1 is only labelled once there's a second block to tell it apart from
          const block = blocks.length > 1 ? blocks.find((b) => b.startDate === summary.startDate) : undefined;
          const weekActions: WeekActions = {
            onToggle: () => toggleWeek(summary.startDate),
            onAddPriorWeeks:
              i === 0 && missingPriorWeeks ? () => setEditingPriorWeeks(true) : undefined,
            onGenerate: () => setGeneratingWeek(summary.startDate),
            onDayEdit: setEditingDate,
            onStatusChange: handleStatusChange,
            onActivityMove: handleActivityMove,
          };
          return (
            <div
              key={summary.startDate}
              className="relative"
              onDragOver={(e) => handleBlockDragOver(e, summary.startDate)}
              onDragLeave={handleBlockDragLeave}
              onDrop={(e) => handleBlockDrop(e, summary.startDate)}
            >
              {blockDropTarget === summary.startDate && (
                <div className="pointer-events-none absolute top-0 inset-x-0 h-6 z-20 border-2 border-dashed border-blue-400" />
              )}
              {block ? (
                <BlockBar
                  block={block}
                  editable={editingBlocks}
                  onDragStart={() => setDraggingBlock(summary.startDate)}
                  onDragEnd={handleBlockDragEnd}
                  onRemove={i > 0 ? () => handleBlockRemove(summary.startDate) : undefined}
                />
              ) : (
                i > 0 && editingBlocks && (
                  <AddBlockGap onAdd={() => handleBlockAdd(summary.startDate)} />
                )
              )}
              <WeekRow
                summary={summary}
                activities={weekActivities}
                runChecks={runChecks}
                expanded={expandedWeeks.has(summary.startDate)}
                today={today}
                actions={weekActions}
              />
              <MobileWeekCard
                summary={summary}
                activities={weekActivities}
                runChecks={runChecks}
                expanded={expandedWeeks.has(summary.startDate)}
                today={today}
                actions={weekActions}
              />
            </div>
          );
        })}

        {editingDate && (
          <DayEditorModal
            date={editingDate}
            activities={activities.filter((a) => a.date === editingDate)}
            onSave={(updated) => handleDayEdit(editingDate, updated)}
            onClose={() => setEditingDate(null)}
          />
        )}

        {generatingWeek && (
          <GenerateWeekModal
            weekStart={generatingWeek}
            lastTwoWeeks={[...priorWeeklyDistances, ...summaries.map((s) => s.acuteDistance)]
              .slice(0, priorWeeklyDistances.length + summaries.findIndex((s) => s.startDate === generatingWeek))
              .slice(-2)}
            chronicDistance={summaries.find((s) => s.startDate === generatingWeek)?.chronicDistance ?? null}
            existingCount={byWeek.get(generatingWeek)?.length ?? 0}
            doneOrMissedCount={byWeek.get(generatingWeek)?.filter((a) => a.status !== undefined).length ?? 0}
            onSave={(generated) => handleWeekGenerate(generatingWeek, generated)}
            onClose={() => setGeneratingWeek(null)}
          />
        )}

        {editingSettings && (
          <PlanSettingsModal
            current={{ name, startDate, weekCount, activities, blockStarts }}
            onSave={handleSettingsEdit}
            onClose={() => setEditingSettings(false)}
            onDelete={() => startDeleting(() => deletePlanAction(plan.id))}
            deleting={deleting}
          />
        )}

        {editingPriorWeeks && (
          <PriorWeeksModal
            planStartDate={startDate}
            priorWeeklyDistances={priorWeeklyDistances}
            priorLongestRun={priorLongestRun}
            onSave={handlePriorWeeksEdit}
            onClose={() => setEditingPriorWeeks(false)}
          />
        )}
      </div>
    </>
  );
}
