import {
  applyGeneratedWeek,
  applySettings,
  loggedInWeek,
  logActivity,
  setActivityStatus,
  setPriorWeeks,
  type PlanEdits,
} from "@/lib/plan-edits";
import { suggestedTargetForWeek } from "@/lib/generate-week";
import type { Activity, WeekSummary } from "@/lib/types";
import GenerateWeekModal from "../../GenerateWeekModal";
import LogActivityDialog from "../../LogActivityDialog";
import PlanSettingsModal from "../../PlanSettingsModal";
import PriorWeeksModal from "../../PriorWeeksModal";
import type { OpenDialog } from "./openDialog";

export type PlanDialogProps = {
  dialog: OpenDialog;
  edits: PlanEdits;
  summaries: WeekSummary[];
  byWeek: Map<string, Activity[]>;
  // Applies the dialog's change to the plan, as one undoable edit, and closes it
  onEdit: (change: (prev: PlanEdits) => PlanEdits) => void;
  onClose: () => void;
  // Only for someone who can delete the plan
  onDelete?: () => void;
  deleting: boolean;
};

// The plan dialog that's open, each turning what it's given into an edit to the plan
const PlanDialog = ({ dialog, edits, summaries, byWeek, onEdit, onClose, onDelete, deleting }: PlanDialogProps) => {
  const { name, startDate, weekCount, activities, priorWeeklyDistances, priorLongestRun, blockStarts } = edits;

  switch (dialog.kind) {
    case "log": {
      const { activityId } = dialog;
      const activity = activities.find((a) => a.id === activityId);
      // Gone since the dialog was asked for (deleted, or the plan reloaded)
      if (!activity) return null;
      return (
        <LogActivityDialog
          key={activityId}
          activity={activity}
          onSave={(log) => onEdit((prev) => logActivity(prev, activityId, log))}
          onUndoLog={() => onEdit((prev) => setActivityStatus(prev, activityId, undefined))}
          onClose={onClose}
        />
      );
    }
    case "generateWeek": {
      const { weekStart } = dialog;
      return (
        <GenerateWeekModal
          weekStart={weekStart}
          suggestedTarget={suggestedTargetForWeek(priorWeeklyDistances, summaries, weekStart)}
          chronicDistance={summaries.find((s) => s.startDate === weekStart)?.chronicDistance ?? null}
          existingCount={byWeek.get(weekStart)?.length ?? 0}
          doneOrMissedCount={loggedInWeek(edits, weekStart).length}
          onSave={(generated) => onEdit((prev) => applyGeneratedWeek(prev, weekStart, generated))}
          onClose={onClose}
        />
      );
    }
    case "settings":
      return (
        <PlanSettingsModal
          current={{ name, startDate, weekCount, activities, blockStarts }}
          onSave={(updated) => onEdit((prev) => applySettings(prev, updated))}
          onClose={onClose}
          onDelete={onDelete}
          deleting={deleting}
        />
      );
    case "priorWeeks":
      return (
        <PriorWeeksModal
          planStartDate={startDate}
          priorWeeklyDistances={priorWeeklyDistances}
          priorLongestRun={priorLongestRun}
          onSave={(updated) => onEdit((prev) => setPriorWeeks(prev, updated))}
          onClose={onClose}
        />
      );
  }
};

export default PlanDialog;
