"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, Ellipsis, Eye, Redo2, TriangleAlert, Undo2 } from "lucide-react";
import type { Activity, ActivityStatus, Plan } from "@/lib/types";
import {
  applyGeneratedWeek,
  applySettings,
  canMoveActivity,
  loggedInWeek,
  logActivity,
  moveActivity,
  replaceDay,
  setActivityStatus,
  setPriorWeeks,
  type ActivityLog,
  type PlanEdits,
  type PriorWeeks,
} from "@/lib/plan-edits";
import type { PlanSettingsFields } from "@/lib/plan-settings";
import { computeWeekSummaries, groupActivitiesByWeek, longRunChecks } from "@/lib/calculations";
import { bigSteps, missedRunEffects } from "@/lib/big-steps";
import { blockInfos } from "@/lib/blocks";
import { suggestedTargetForWeek } from "@/lib/generate-week";
import { isIsoDate } from "@/lib/dates";
import { formatPlanRange } from "@/lib/format";
import { currentWeekStart, planEndDate } from "@/lib/plan-settings";
import { can, type PlanRole } from "@/lib/roles";
import { useUndoHistory } from "@/app/hooks/useUndoHistory";
import { deletePlanAction, loadNewerPlanAction, savePlanAction } from "@/app/actions";
import DayEditorModal from "../DayEditorModal";
import GenerateWeekModal from "../GenerateWeekModal";
import LogActivityDialog from "../LogActivityDialog";
import PriorWeeksModal from "../PriorWeeksModal";
import PlanSettingsModal from "../PlanSettingsModal";
import SiteHeader from "../SiteHeader";
import { useAutosave } from "../use-autosave";
import { useToday } from "@/app/hooks/useToday";
import { PlanContext, tabPath, type PlanContextValue, type PlanTabName } from "./plan-context";
import { DESKTOP_QUERY, useMediaQuery } from "@/app/hooks/useMediaQuery";
import { PhoneWeekSheet } from "./WeekSheet";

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

const TABS: { tab: PlanTabName; label: string }[] = [
  { tab: "today", label: "Today" },
  { tab: "plan", label: "Plan" },
  { tab: "insights", label: "Insights" },
];

function tabOf(pathname: string, planId: string): PlanTabName {
  if (pathname.startsWith(`/plans/${planId}/today`)) return "today";
  if (pathname.startsWith(`/plans/${planId}/insights`)) return "insights";
  return "plan";
}

// The week sheet and day editor live in the address, so a link or a reload opens the same view, and Back
// closes them. Next.js follows history.pushState/replaceState without asking the server again, and keeps
// whatever state is passed alongside its own
function replaceAddress(url: string) {
  window.history.replaceState(keptOpened(url), "", url);
}

// What the app opened in the current history entry by pushing it, so closing that can go Back to the entry
// before instead of adding another. It's kept in the entry itself rather than in the component, so it's still
// right after Back, Forward, a link to another tab or a reload
type Opened = "week" | "day";
const OPENED_KEY = "buildweeksOpened";

function openAddress(url: string, opened: Opened) {
  window.history.pushState({ [OPENED_KEY]: opened }, "", url);
}

function openedInEntry(): Opened | null {
  const state: unknown = window.history.state;
  if (typeof state !== "object" || state === null || !(OPENED_KEY in state)) return null;
  const opened = (state as Record<typeof OPENED_KEY, unknown>)[OPENED_KEY];
  return opened === "week" || opened === "day" ? opened : null;
}

function openedHere(opened: Opened): boolean {
  return openedInEntry() === opened;
}

// Moving to another week or day in the same entry keeps it Back-closable; closing everything doesn't
function keptOpened(url: string): Record<typeof OPENED_KEY, Opened> | null {
  const opened = openedInEntry();
  const stillOpen = /[?&](week|day)=/.test(url);
  return opened && stillOpen ? { [OPENED_KEY]: opened } : null;
}

// A plan's three tabs share this shell: the plan with its undo history and autosave, the header with the tabs,
// the dialogs, and on a phone the week sheet and the tab bar. It lives in the plan's layout, so switching tabs
// keeps unsaved edits and undo. A viewer (role) gets the same plan with no way to change it
export default function PlanShell({
  plan,
  role,
  user,
  children,
}: {
  plan: Plan;
  role: PlanRole;
  user: { email: string; name: string };
  children: React.ReactNode;
}) {
  const {
    value: edits,
    set: pushEdits,
    reset: resetEdits,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useUndoHistory<PlanEdits>(toEdits(plan));
  // The server refuses a viewer's save (lib/roles.ts); this keeps a viewer's plan from changing at all, so
  // there's never anything to save
  const canEdit = can(role, "edit");
  const setEdits = useCallback(
    (change: (prev: PlanEdits) => PlanEdits) => {
      if (canEdit) pushEdits(change);
    },
    [canEdit, pushEdits]
  );
  const { name, startDate, weekCount, activities, priorWeeklyDistances, priorLongestRun, blockStarts } = edits;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = tabOf(pathname, plan.id);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const today = useToday(null);

  const [generatingWeek, setGeneratingWeek] = useState<string | null>(null);
  const [loggingId, setLoggingId] = useState<string | null>(null);
  const [editingPriorWeeks, setEditingPriorWeeks] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);
  const [editingBlocks, setEditingBlocks] = useState(false);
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

  // The sticky header's height, for what sticks below it (the weekday row, the side panel)
  const stickyHeader = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  useEffect(() => {
    const header = stickyHeader.current;
    if (!header) return;
    const observer = new ResizeObserver(() => setHeaderHeight(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // The week and day in the address. A day names its week, so it wins if both are there. A viewer has no day
  // editor, so a day in the address just opens its week
  const weekParam = Number(searchParams.get("week"));
  const dayParam = searchParams.get("day");
  const dayInPlan =
    isIsoDate(dayParam) && dayParam >= startDate && dayParam <= planEndDate(startDate, weekCount)
      ? dayParam
      : null;
  const editingDate = canEdit ? dayInPlan : null;
  const selectedWeek = dayInPlan
    ? Math.floor((Date.parse(dayInPlan) - Date.parse(startDate)) / (7 * 24 * 3600 * 1000))
    : Number.isInteger(weekParam) && weekParam >= 1 && weekParam <= weekCount
      ? weekParam - 1
      : null;
  useEffect(() => {
    if (dayParam && searchParams.has("week")) {
      replaceAddress(`${pathname}?day=${dayParam}${window.location.hash}`);
    }
  }, [dayParam, searchParams, pathname]);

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
    paused:
      editingDate !== null || generatingWeek !== null || loggingId !== null || editingPriorWeeks || editingSettings,
  });
  const hasUnsavedEdits = saveStatus === "unsaved" || saveStatus === "saving" || saveStatus === "failed";
  // Saving has stopped: the plan changed elsewhere, or you can no longer edit it. Reloading is the way on
  const stopped = saveStatus === "conflict" || saveStatus === "forbidden";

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

  const summaries = useMemo(
    () => computeWeekSummaries(activities, startDate, weekCount, priorWeeklyDistances, priorLongestRun),
    [activities, startDate, weekCount, priorWeeklyDistances, priorLongestRun]
  );
  const runChecks = useMemo(() => longRunChecks(activities, startDate, priorLongestRun), [activities, startDate, priorLongestRun]);
  const byWeek = useMemo(() => groupActivitiesByWeek(activities), [activities]);
  const blocks = useMemo(() => blockInfos(summaries, blockStarts), [summaries, blockStarts]);
  const steps = useMemo(() => bigSteps(summaries), [summaries]);
  const effects = useMemo(() => missedRunEffects(summaries, activities), [summaries, activities]);
  const current = today ? currentWeekStart(today, startDate, weekCount) : null;
  const currentWeek = current ? summaries.findIndex((s) => s.startDate === current) : null;

  const openWeek = useCallback(
    (index: number) => {
      const url = `${pathname}?week=${index + 1}`;
      // On a laptop the panel just follows; on a phone a sheet opens, and Back should close it
      if (isDesktop || searchParams.has("week")) {
        replaceAddress(url);
      } else {
        openAddress(url, "week");
      }
    },
    [pathname, isDesktop, searchParams]
  );

  const closeWeek = useCallback(() => {
    if (openedHere("week")) {
      window.history.back();
    } else {
      replaceAddress(pathname);
    }
  }, [pathname]);

  const editDay = useCallback(
    (date: string) => {
      // On a laptop the panel moves to the day's week first, so it's there when the editor closes
      const index = summaries.findIndex((s) => date >= s.startDate && date <= s.endDate);
      if (!canEdit) {
        if (index >= 0 && selectedWeek !== index) openWeek(index);
        return;
      }
      if (isDesktop && index >= 0 && selectedWeek !== index) replaceAddress(`${pathname}?week=${index + 1}`);
      openAddress(`${pathname}?day=${date}`, "day");
    },
    [pathname, summaries, selectedWeek, isDesktop, canEdit, openWeek]
  );

  function closeDay() {
    if (openedHere("day")) {
      window.history.back();
    } else {
      replaceAddress(selectedWeek === null ? pathname : `${pathname}?week=${selectedWeek + 1}`);
    }
  }

  function handleDayEdit(date: string, updated: Activity[]) {
    setEdits((prev) => replaceDay(prev, date, updated));
    closeDay();
  }

  function handleWeekGenerate(weekStart: string, generated: Activity[]) {
    setEdits((prev) => applyGeneratedWeek(prev, weekStart, generated));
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

  const setStatus = useCallback(
    (activityId: string, status: ActivityStatus | undefined) => setEdits((prev) => setActivityStatus(prev, activityId, status)),
    [setEdits]
  );

  const logging = loggingId ? activities.find((a) => a.id === loggingId) : undefined;

  function handleLog(activityId: string, log: ActivityLog) {
    setEdits((prev) => logActivity(prev, activityId, log));
    setLoggingId(null);
  }

  function handleUndoLog(activityId: string) {
    setEdits((prev) => setActivityStatus(prev, activityId, undefined));
    setLoggingId(null);
  }

  function handleActivityMove(activityId: string, date: string) {
    if (!canMoveActivity(edits, activityId, date)) return;
    setEdits((prev) => moveActivity(prev, activityId, date));
  }

  const tabHref = (tab: PlanTabName, week?: number | null, hash = "") => {
    const w = week === undefined ? (isDesktop ? selectedWeek : null) : week;
    return `${tabPath(plan.id, tab)}${w !== null && w !== undefined ? `?week=${w + 1}` : ""}${hash}`;
  };

  const value: PlanContextValue = {
    planId: plan.id,
    edits,
    update: setEdits,
    summaries,
    runChecks,
    byWeek,
    blocks,
    steps,
    effects,
    today,
    currentWeek: currentWeek !== null && currentWeek >= 0 ? currentWeek : null,
    missingPriorWeeks: priorWeeklyDistances.length === 0 || priorLongestRun === null,
    isDesktop,
    canEdit,
    selectedWeek,
    openWeek,
    closeWeek,
    editDay,
    setStatus,
    logActivity: (activityId) => canEdit && setLoggingId(activityId),
    moveActivity: handleActivityMove,
    generateWeek: (weekStart) => canEdit && setGeneratingWeek(weekStart),
    editPriorWeeks: () => canEdit && setEditingPriorWeeks(true),
    editingBlocks,
    setEditingBlocks,
    tabHref,
  };

  return (
    <PlanContext.Provider value={value}>
      <div
        className="pb-16 md:pb-0"
        style={{ "--plan-header": `${headerHeight}px` } as React.CSSProperties}
      >
        <div ref={stickyHeader} className="md:sticky top-0 z-30 bg-paper">
          <SiteHeader user={user} onLeave={handleLeave} />
          <div
            data-plan-header
            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 md:px-6 pt-3 pb-3 border-b border-line"
          >
            <div className="w-full md:w-auto min-w-0">
              <h1 className="text-xl md:text-lg font-bold tracking-tight leading-tight">{name}</h1>
              <p className="text-sm text-muted md:hidden">
                {formatPlanRange(startDate, planEndDate(startDate, weekCount))} · {weekCount}{" "}
                {weekCount === 1 ? "week" : "weeks"}
              </p>
            </div>
            <nav aria-label="Plan tabs" className="hidden md:inline-flex gap-1 rounded-lg bg-surface p-1">
              {TABS.map(({ tab, label }) => (
                <Link
                  key={tab}
                  href={tabHref(tab)}
                  aria-current={activeTab === tab ? "page" : undefined}
                  className={`rounded-md px-3.5 py-1 text-sm font-semibold ${
                    activeTab === tab ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <span className="hidden lg:inline text-sm text-muted">
              {formatPlanRange(startDate, planEndDate(startDate, weekCount))} · {weekCount}{" "}
              {weekCount === 1 ? "week" : "weeks"}
            </span>
            {canEdit && (
              <>
                <div className="flex items-center gap-1 md:ml-auto">
                  <button
                    onClick={undo}
                    disabled={!canUndo}
                    aria-label="Undo"
                    title="Undo (Cmd+Z)"
                    className="p-1.5 rounded text-ink-soft hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Undo2 size={18} aria-hidden />
                  </button>
                  <button
                    onClick={redo}
                    disabled={!canRedo}
                    aria-label="Redo"
                    title="Redo (Cmd+Shift+Z)"
                    className="p-1.5 rounded text-ink-soft hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Redo2 size={18} aria-hidden />
                  </button>
                </div>
                {editingBlocks && (
                  <button
                    onClick={() => setEditingBlocks(false)}
                    className="px-2.5 py-1 text-sm rounded-full bg-ink text-paper hover:bg-ink-soft"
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
                    className="p-1.5 rounded text-ink-soft hover:bg-surface"
                  >
                    <Ellipsis size={18} aria-hidden />
                  </button>
                  {menuOpen && (
                    <div className="absolute left-0 md:left-auto md:right-0 top-full mt-1 z-40 w-44 rounded border border-line bg-raised shadow-lg py-1">
                      {[
                        ...(can(role, "settings") ? [{ label: "Plan settings", action: () => setEditingSettings(true) }] : []),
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
                          className="block w-full text-left px-3 py-2 text-sm hover:bg-surface active:bg-surface"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
            {canEdit ? (
              <span
                role="status"
                data-save-status={saveStatus}
                className={`ml-auto md:ml-0 px-1 py-1 text-sm whitespace-nowrap flex items-center gap-1 ${
                  stopped || saveStatus === "failed" ? "text-alert font-medium" : "text-faint"
                }`}
              >
                {saveStatus === "saved" && <Check size={14} aria-hidden />}
                {(stopped || saveStatus === "failed") && <TriangleAlert size={14} aria-hidden />}
                {saveStatus === "saved" ? "Saved" : stopped || saveStatus === "failed" ? "Not saved" : "Saving…"}
              </span>
            ) : (
              <span
                data-view-only
                title="You can see this plan but not change it."
                className="ml-auto px-1 py-1 text-sm whitespace-nowrap flex items-center gap-1 text-muted"
              >
                <Eye size={14} aria-hidden />
                View only
              </span>
            )}
          </div>
        </div>

        {(saveStatus === "failed" || reloaded || stopped) && (
          <div className="px-4 md:px-6 pt-4 flex flex-col gap-3">
            {saveStatus === "failed" && (
              <div className="text-sm border border-alert-line bg-alert-soft rounded p-3 flex items-center gap-3">
                <p className="text-alert">
                  Your changes couldn&apos;t be saved. They&apos;re still here, so check your connection and try again.
                </p>
                <button
                  onClick={() => void saveNow()}
                  className="ml-auto px-3 py-1 rounded bg-alert text-paper hover:bg-alert-strong whitespace-nowrap"
                >
                  Retry
                </button>
              </div>
            )}
            {reloaded && (
              <div role="status" className="text-sm border border-line bg-surface rounded p-3 flex items-center gap-3">
                <p className="text-ink">
                  This plan was changed somewhere else, e.g. by Claude, so it&apos;s been updated here. Undo starts again
                  from now.
                </p>
                <button
                  onClick={() => setReloaded(false)}
                  className="ml-auto px-3 py-1 rounded border border-line-strong text-ink hover:bg-paper whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            )}
            {saveStatus === "forbidden" && (
              <div className="text-sm border border-alert-line bg-alert-soft rounded p-3 flex items-center gap-3">
                <p className="text-alert">
                  You can no longer change this plan, so your latest changes weren&apos;t saved. Reload to see the plan
                  as it is.
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="ml-auto px-3 py-1 rounded bg-alert text-paper hover:bg-alert-strong whitespace-nowrap"
                >
                  Reload
                </button>
              </div>
            )}
            {saveStatus === "conflict" && (
              <div className="text-sm border border-alert-line bg-alert-soft rounded p-3 flex items-center gap-3">
                <p className="text-alert">
                  This plan was changed somewhere else since you opened it, so your changes weren&apos;t saved. Reload to
                  get the latest version. Unsaved changes here will be lost.
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="ml-auto px-3 py-1 rounded bg-alert text-paper hover:bg-alert-strong whitespace-nowrap"
                >
                  Reload
                </button>
              </div>
            )}
          </div>
        )}

        {children}

        {/* A phone's tabs sit at the bottom, in reach of a thumb */}
        <nav
          aria-label="Plan tabs"
          className="md:hidden fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]"
        >
          {TABS.map(({ tab, label }) => (
            <Link
              key={tab}
              href={tabHref(tab, null)}
              aria-current={activeTab === tab ? "page" : undefined}
              className={`flex-1 flex flex-col items-center gap-1 pt-2 pb-2.5 text-[13px] font-semibold ${
                activeTab === tab ? "text-ink" : "text-muted"
              }`}
            >
              <span aria-hidden className={`block h-1 w-6 rounded-full ${activeTab === tab ? "bg-volt" : "bg-transparent"}`} />
              {label}
            </Link>
          ))}
        </nav>

        {isDesktop === false && selectedWeek !== null && (
          <PhoneWeekSheet index={selectedWeek} onClose={closeWeek} />
        )}

        {/* After the width is known, so on a phone the editor opens on top of the week sheet behind it */}
        {editingDate && isDesktop !== null && (
          <DayEditorModal
            key={editingDate}
            date={editingDate}
            activities={activities.filter((a) => a.date === editingDate)}
            onSave={(updated) => handleDayEdit(editingDate, updated)}
            onClose={closeDay}
          />
        )}

        {logging && (
          <LogActivityDialog
            key={logging.id}
            activity={logging}
            onSave={(log) => handleLog(logging.id, log)}
            onUndoLog={() => handleUndoLog(logging.id)}
            onClose={() => setLoggingId(null)}
          />
        )}

        {generatingWeek && (
          <GenerateWeekModal
            weekStart={generatingWeek}
            suggestedTarget={suggestedTargetForWeek(priorWeeklyDistances, summaries, generatingWeek)}
            chronicDistance={summaries.find((s) => s.startDate === generatingWeek)?.chronicDistance ?? null}
            existingCount={byWeek.get(generatingWeek)?.length ?? 0}
            doneOrMissedCount={loggedInWeek(edits, generatingWeek).length}
            onSave={(generated) => handleWeekGenerate(generatingWeek, generated)}
            onClose={() => setGeneratingWeek(null)}
          />
        )}

        {editingSettings && (
          <PlanSettingsModal
            current={{ name, startDate, weekCount, activities, blockStarts }}
            onSave={handleSettingsEdit}
            onClose={() => setEditingSettings(false)}
            onDelete={can(role, "delete") ? () => startDeleting(() => deletePlanAction(plan.id)) : undefined}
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
    </PlanContext.Provider>
  );
}
