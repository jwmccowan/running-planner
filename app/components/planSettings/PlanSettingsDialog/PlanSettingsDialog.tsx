"use client";

import { useState } from "react";
import { weeksBetween } from "@/lib/dates";
import {
  applyPlanSettings,
  planEndDate,
  type PlanSettingsChoice,
  type PlanSettingsFields,
} from "@/lib/plan-settings";
import { firstProblem } from "@/lib/first-problem";
import { planSettingsDraftProblems, startDateSchema } from "@/lib/plan-settings-schema";
import type { Plan } from "@/lib/types";
import Button from "../../Button";
import Dialog from "../../Dialog";
import PlanFields from "../PlanFields";
import DeletePlanConfirmation from "./DeletePlanConfirmation";
import MoveActivitiesCheckbox from "./MoveActivitiesCheckbox";
import RemovedActivities from "./RemovedActivities";

export type PlanSettingsDialogProps = {
  // The plan as it is, for the fields to start from and to show what a change would remove
  current: PlanSettingsFields & Pick<Plan, "name">;
  // What was chosen; the plan's activities and blocks follow from it when it's applied
  onSave: (choice: PlanSettingsChoice) => void;
  onClose: () => void;
  // Only for someone who can delete the plan
  onDelete?: () => void;
  deleting?: boolean;
};

// A plan's name, first Monday and length. A new start date can move the activities and blocks with it, or
// leave them on their dates; either way, what ends up outside the plan is listed before it's deleted
const PlanSettingsDialog = ({ current, onSave, onClose, onDelete, deleting = false }: PlanSettingsDialogProps) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [name, setName] = useState(current.name);
  const [startDate, setStartDate] = useState(current.startDate);
  const [weeks, setWeeks] = useState(String(current.weekCount));
  const [moveActivities, setMoveActivities] = useState(true);

  const weekCount = Number(weeks);
  const problems = planSettingsDraftProblems({ name, startDate, weekCount });
  const datesValid = !problems.startDate && !problems.weekCount;
  const valid = datesValid && !problems.name;
  const preview = datesValid ? applyPlanSettings(current, startDate, weekCount, moveActivities) : null;
  const removed = preview?.removed ?? [];
  const hasContent = current.activities.length > 0 || current.blockStarts.length > 0;
  const activities = removed.length === 1 ? "activity" : "activities";
  const saveLabel = removed.length === 0 ? "Save" : `Save and delete ${removed.length} ${activities}`;

  // With activities left on their dates, a new start keeps the end date: the weeks grow or shrink at the start
  const handleStartChange = (next: string) => {
    if (!moveActivities && datesValid && firstProblem(startDateSchema, next) === null) setWeeks(String(weekCount - weeksBetween(startDate, next)));
    setStartDate(next);
  };

  const handleMoveChange = (next: boolean) => {
    if (datesValid) {
      const shift = weeksBetween(current.startDate, startDate);
      setWeeks(String(weekCount + (next ? shift : -shift)));
    }
    setMoveActivities(next);
  };

  const handleSave = () => {
    if (valid) onSave({ name: name.trim(), startDate, weekCount, moveActivities });
  };

  return (
    <Dialog title="Plan settings" onClose={onClose}>
      <PlanFields>
        <PlanFields.Name value={name} onChange={setName} problem={problems.name} />
        <PlanFields.Start value={startDate} onChange={handleStartChange} problem={problems.startDate} />
        {hasContent && startDate !== current.startDate && (
          <MoveActivitiesCheckbox checked={moveActivities} onChange={handleMoveChange} />
        )}
        <PlanFields.Weeks
          value={weeks}
          onChange={setWeeks}
          problem={problems.weekCount}
          endDate={datesValid ? planEndDate(startDate, weekCount) : null}
        />
      </PlanFields>

      {removed.length > 0 && <RemovedActivities removed={removed} />}

      {confirmingDelete && onDelete ? (
        <DeletePlanConfirmation
          name={current.name}
          activityCount={current.activities.length}
          deleting={deleting}
          onKeep={() => setConfirmingDelete(false)}
          onDelete={onDelete}
        />
      ) : (
        <div className="flex justify-end gap-2 mt-6">
          {onDelete && (
            <button
              onClick={() => setConfirmingDelete(true)}
              className="mr-auto px-2 py-1.5 text-sm text-alert hover:text-alert-ink"
            >
              Delete plan
            </button>
          )}
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={!valid}>
            {saveLabel}
          </Button>
        </div>
      )}
    </Dialog>
  );
};

export default PlanSettingsDialog;
