import { loggedInWeek, type PlanEdits } from "@/lib/plan-edits";
import type { PlanAction } from "@/lib/plan-actions";
import { suggestedTargetForWeek } from "@/lib/generate-week";
import type { Activity, WeekSummary } from "@/lib/types";
import GenerateWeekModal from "../../GenerateWeekModal";
import LogActivityDialog from "../../LogActivityDialog";
import PlanSettingsModal from "../../planSettings/PlanSettingsModal";
import PriorWeeksModal from "../../PriorWeeksModal";
import type { OpenDialog } from "./openDialog";

export type PlanDialogProps = {
  dialog: OpenDialog;
  edits: PlanEdits;
  summaries: WeekSummary[];
  byWeek: Map<string, Activity[]>;
  // Applies what the dialog asked for, as one step to undo, and closes it
  onAction: (action: PlanAction) => void;
  onClose: () => void;
  // Only for someone who can delete the plan
  onDelete?: () => void;
  deleting: boolean;
};

// The plan dialog that's open, each turning what it's given into an action on the plan
const PlanDialog = ({ dialog, edits, summaries, byWeek, onAction, onClose, onDelete, deleting }: PlanDialogProps) => {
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
          onSave={(log) => onAction({ kind: "log", activityId, log })}
          onUndoLog={() => onAction({ kind: "setStatus", activityId, status: undefined })}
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
          onSave={(generated) => onAction({ kind: "generateWeek", weekStart, generated })}
          onClose={onClose}
        />
      );
    }
    case "settings":
      return (
        <PlanSettingsModal
          current={{ name, startDate, weekCount, activities, blockStarts }}
          onSave={(choice) => onAction({ kind: "settings", choice })}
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
          onSave={(prior) => onAction({ kind: "priorWeeks", prior })}
          onClose={onClose}
        />
      );
  }
};

export default PlanDialog;
