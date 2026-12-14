"use client";

import { useRef, useState, useTransition } from "react";
import type { Activity, ActivityStatus, Plan } from "@/lib/types";
import { canMoveActivity, moveActivity, replaceDay, setActivityStatus, type PlanEdits } from "@/lib/plan-edits";
import { computeWeekSummaries, groupActivitiesByWeek, longRunChecks } from "@/lib/calculations";
import { bigSteps, missedRunEffects } from "@/lib/big-steps";
import { blockInfos } from "@/lib/blocks";
import { currentWeekStart } from "@/lib/plan-settings";
import { can, type PlanRole } from "@/lib/roles";
import { useUndoHistory } from "@/app/hooks/useUndoHistory";
import { useToday } from "@/app/hooks/useToday";
import { DESKTOP_QUERY, useMediaQuery } from "@/app/hooks/useMediaQuery";
import { useElementHeight } from "@/app/hooks/useElementHeight";
import { useWarnBeforeUnload } from "@/app/hooks/useWarnBeforeUnload";
import { deletePlanAction, loadNewerPlanAction, savePlanAction } from "@/app/actions";
import DayEditorModal from "../../DayEditorModal";
import SiteHeader from "../../SiteHeader";
import { useAutosave } from "../../use-autosave";
import { PlanContext, type PlanContextValue } from "../plan-context";
import { PhoneWeekSheet } from "../WeekSheet";
import DoneEditingBlocksButton from "./DoneEditingBlocksButton";
import HeaderTabs from "./HeaderTabs";
import PhoneTabBar from "./PhoneTabBar";
import PlanDates from "./PlanDates";
import PlanDialog from "./PlanDialog";
import PlanHeader from "./PlanHeader";
import PlanMenu from "./PlanMenu";
import PlanTitle from "./PlanTitle";
import SaveBanners from "./SaveBanners";
import SaveStatus from "./SaveStatus";
import UndoRedo from "./UndoRedo";
import ViewOnlyTag from "./ViewOnlyTag";
import WeekPanel from "./WeekPanel";
import type { OpenDialog } from "./openDialog";
import { toEdits } from "./toEdits";
import { usePlanAddress } from "./usePlanAddress";

export type PlanShellProps = {
  plan: Plan;
  role: PlanRole;
  user: { email: string; name: string };
  children: React.ReactNode;
};

// A plan's three tabs share this shell: the plan with its undo history and autosave, the header with the tabs,
// the dialogs, the week panel on a laptop, and on a phone the week sheet and the tab bar. It lives in the plan's
// layout, so switching tabs keeps unsaved edits and undo. A viewer (role) gets the same plan with no way to change it
const PlanShell = ({ plan, role, user, children }: PlanShellProps) => {
  const { value: edits, set: pushEdits, reset: resetEdits, undo, redo, canUndo, canRedo } =
    useUndoHistory<PlanEdits>(toEdits(plan));
  const { name, startDate, weekCount, activities, priorWeeklyDistances, priorLongestRun, blockStarts } = edits;
  // The server refuses a viewer's save (lib/roles.ts); this keeps a viewer's plan from changing at all, so
  // there's never anything to save
  const canEdit = can(role, "edit");
  const setEdits = (change: (prev: PlanEdits) => PlanEdits) => {
    if (canEdit) pushEdits(change);
  };

  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const today = useToday(null);
  const { tab, selectedWeek, editingDate, openWeek, closeWeek, editDay, closeDay, tabHref } = usePlanAddress({
    planId: plan.id,
    startDate,
    weekCount,
    isDesktop,
    canEdit,
  });
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const [editingBlocks, setEditingBlocks] = useState(false);
  const [deleting, startDeleting] = useTransition();

  // The sticky header's height, for what sticks below it (the weekday row, the side panel)
  const stickyHeader = useRef<HTMLDivElement>(null);
  const headerHeight = useElementHeight(stickyHeader);

  const [reloaded, setReloaded] = useState(false);
  const { status: saveStatus, saveNow } = useAutosave({
    value: edits,
    version: plan.version,
    save: (toSave, version) => savePlanAction({ id: plan.id, ...toSave, version }),
    loadNewer: async (version) => {
      const newer = await loadNewerPlanAction(plan.id, version);
      return newer && { value: toEdits(newer), version: newer.version };
    },
    onNewer: (newer) => {
      resetEdits(newer);
      setReloaded(true);
    },
    // A dialog's changes are based on the plan it opened with, so don't swap the plan under it
    paused: openDialog !== null || editingDate !== null,
  });
  useWarnBeforeUnload(saveStatus === "unsaved" || saveStatus === "saving" || saveStatus === "failed");

  // Leaving inside the app saves straight away; only edits whose save failed need asking about
  const handleLeave = (e: React.MouseEvent): Promise<void> | void => {
    if (saveStatus === "failed") {
      if (!window.confirm("Your latest changes couldn't be saved. Leave without them?")) e.preventDefault();
      return;
    }
    return saveNow();
  };

  const summaries = computeWeekSummaries(activities, startDate, weekCount, priorWeeklyDistances, priorLongestRun);
  const byWeek = groupActivitiesByWeek(activities);
  const current = today ? currentWeekStart(today, startDate, weekCount) : null;
  const currentWeek = current ? summaries.findIndex((s) => s.startDate === current) : -1;
  const shownWeek = selectedWeek ?? (currentWeek >= 0 ? currentWeek : 0);

  const openDialogIfEditor = (dialog: OpenDialog) => {
    if (canEdit) setOpenDialog(dialog);
  };
  const closeDialog = () => setOpenDialog(null);

  const handleDialogEdit = (change: (prev: PlanEdits) => PlanEdits) => {
    setEdits(change);
    closeDialog();
  };

  const handleDayEdit = (date: string, updated: Activity[]) => {
    setEdits((prev) => replaceDay(prev, date, updated));
    closeDay();
  };

  const handleActivityMove = (activityId: string, date: string) => {
    if (!canMoveActivity(edits, activityId, date)) return;
    setEdits((prev) => moveActivity(prev, activityId, date));
  };

  const handleDelete = () => startDeleting(() => deletePlanAction(plan.id));

  const value: PlanContextValue = {
    planId: plan.id,
    edits,
    update: setEdits,
    summaries,
    runChecks: longRunChecks(activities, startDate, priorLongestRun),
    byWeek,
    blocks: blockInfos(summaries, blockStarts),
    steps: bigSteps(summaries),
    effects: missedRunEffects(summaries, activities),
    today,
    currentWeek: currentWeek >= 0 ? currentWeek : null,
    missingPriorWeeks: priorWeeklyDistances.length === 0 || priorLongestRun === null,
    isDesktop,
    canEdit,
    selectedWeek,
    shownWeek,
    openWeek,
    closeWeek,
    editDay,
    setStatus: (activityId: string, status: ActivityStatus | undefined) =>
      setEdits((prev) => setActivityStatus(prev, activityId, status)),
    logActivity: (activityId) => openDialogIfEditor({ kind: "log", activityId }),
    moveActivity: handleActivityMove,
    generateWeek: (weekStart) => openDialogIfEditor({ kind: "generateWeek", weekStart }),
    editPriorWeeks: () => openDialogIfEditor({ kind: "priorWeeks" }),
    editingBlocks,
    setEditingBlocks,
    tabHref,
  };

  return (
    <PlanContext.Provider value={value}>
      <div className="pb-16 md:pb-0" style={{ "--plan-header": `${headerHeight}px` } as React.CSSProperties}>
        <div ref={stickyHeader} className="md:sticky top-0 z-30 bg-paper">
          <SiteHeader user={user} onLeave={handleLeave} />
          <PlanHeader>
            <PlanTitle name={name} startDate={startDate} weekCount={weekCount} />
            <HeaderTabs activeTab={tab} tabHref={tabHref} />
            <span className="hidden lg:inline text-sm text-muted">
              <PlanDates startDate={startDate} weekCount={weekCount} />
            </span>
            {canEdit && (
              <>
                <UndoRedo canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} />
                {editingBlocks && <DoneEditingBlocksButton onClick={() => setEditingBlocks(false)} />}
                <PlanMenu
                  canChangeSettings={can(role, "settings")}
                  editingBlocks={editingBlocks}
                  onSettings={() => setOpenDialog({ kind: "settings" })}
                  onPriorWeeks={() => setOpenDialog({ kind: "priorWeeks" })}
                  onToggleBlocks={() => setEditingBlocks(!editingBlocks)}
                />
              </>
            )}
            {canEdit ? <SaveStatus status={saveStatus} /> : <ViewOnlyTag />}
          </PlanHeader>
        </div>

        <SaveBanners
          status={saveStatus}
          reloaded={reloaded}
          onRetry={() => void saveNow()}
          onReload={() => window.location.reload()}
          onDismissReloaded={() => setReloaded(false)}
        />

        <div className="md:grid md:grid-cols-[minmax(0,1fr)_22rem] lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 md:border-r border-line md:min-h-[calc(100dvh-var(--plan-header))]">{children}</div>
          <WeekPanel tab={tab} />
        </div>

        <PhoneTabBar activeTab={tab} tabHref={tabHref} />

        {isDesktop === false && selectedWeek !== null && <PhoneWeekSheet index={selectedWeek} onClose={closeWeek} />}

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

        {openDialog && (
          <PlanDialog
            dialog={openDialog}
            edits={edits}
            summaries={summaries}
            byWeek={byWeek}
            onEdit={handleDialogEdit}
            onClose={closeDialog}
            onDelete={can(role, "delete") ? handleDelete : undefined}
            deleting={deleting}
          />
        )}
      </div>
    </PlanContext.Provider>
  );
};

export default PlanShell;
