import {
  addBlock,
  applyGeneratedWeek,
  changeSettings,
  editDay,
  logActivity,
  moveActivity,
  moveBlock,
  removeBlock,
  setActivityStatus,
  setPriorWeeks,
  type ActivityLog,
  type DayChanges,
  type PlanEdits,
  type PriorWeeks,
} from "./plan-edits";
import type { PlanSettingsChoice } from "./plan-settings";
import type { Activity, ActivityStatus } from "./types";

// Something done to a plan in the app in one go, such as logging a run or saving the day editor: one step to
// undo. Each says what was asked for, not the plan that results, so it applies to the plan as it is when it
// lands. An action that no longer fits (a move to a full day, generating over a week that's since been logged)
// leaves the plan as it was.
export type PlanAction =
  | { kind: "setStatus"; activityId: string; status: ActivityStatus | undefined }
  | { kind: "log"; activityId: string; log: ActivityLog }
  | { kind: "move"; activityId: string; date: string }
  | { kind: "editDay"; date: string; changes: DayChanges }
  | { kind: "generateWeek"; weekStart: string; generated: Activity[] }
  | { kind: "addBlock"; weekStart: string }
  | { kind: "removeBlock"; weekStart: string }
  | { kind: "moveBlock"; from: string; to: string }
  | { kind: "settings"; choice: PlanSettingsChoice }
  | { kind: "priorWeeks"; prior: PriorWeeks };

export const applyPlanAction = (edits: PlanEdits, action: PlanAction): PlanEdits => {
  switch (action.kind) {
    case "setStatus":
      return setActivityStatus(edits, action.activityId, action.status);
    case "log":
      return logActivity(edits, action.activityId, action.log);
    case "move":
      return moveActivity(edits, action.activityId, action.date);
    case "editDay":
      return editDay(edits, action.date, action.changes);
    case "generateWeek":
      return applyGeneratedWeek(edits, action.weekStart, action.generated);
    case "addBlock":
      return addBlock(edits, action.weekStart);
    case "removeBlock":
      return removeBlock(edits, action.weekStart);
    case "moveBlock":
      return moveBlock(edits, action.from, action.to);
    case "settings":
      return changeSettings(edits, action.choice);
    case "priorWeeks":
      return setPriorWeeks(edits, action.prior);
  }
};
