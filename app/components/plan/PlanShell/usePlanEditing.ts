import { useUndoHistory } from "@/app/hooks/useUndoHistory";
import { applyPlanAction, type PlanAction } from "@/lib/plan-actions";
import type { PlanEdits } from "@/lib/plan-edits";
import type { Plan } from "@/lib/types";
import { toEdits } from "./toEdits";

// The plan being edited, with undo and redo. Every change to it comes in here as an action (lib/plan-actions.ts),
// one undo step each; the only other way it changes is reloading a newer plan. Someone who can't edit gets the
// plan with every action dropped, so there's never anything of theirs to save
export const usePlanEditing = (plan: Plan, canEdit: boolean) => {
  const history = useUndoHistory<PlanEdits>(toEdits(plan));
  return {
    edits: history.value,
    apply: (action: PlanAction) => {
      if (canEdit) history.set((prev) => applyPlanAction(prev, action));
    },
    undo: history.undo,
    redo: history.redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    // Start again from a newer plan saved elsewhere, with nothing to undo: undoing would bring back the old plan
    reload: (newer: PlanEdits) => history.reset(newer),
  };
};
