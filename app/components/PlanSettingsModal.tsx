"use client";

import { useId, useState } from "react";
import { limits } from "@/lib/limits";
import type { Activity, Plan } from "@/lib/types";
import { isIsoDate, isMonday, weeksBetween } from "@/lib/dates";
import { formatDistance, formatShortDate } from "@/lib/format";
import {
  applyPlanSettings,
  planEndDate,
  type PlanSettingsChoice,
  type PlanSettingsFields,
} from "@/lib/plan-settings";
import Button from "./Button";
import Dialog from "./Dialog";

const MAX_LISTED = 5;

const describeActivity = (a: Activity): string => {
  const distance = a.type === "run" ? ` (${formatDistance(a.distance)})` : "";
  return `${formatShortDate(a.date)} · ${a.name}${distance}`;
};

export type PlanSettingsModalProps = {
  mode?: "edit" | "create";
  // The plan as it is, for the fields to start from and to show what a change would remove
  current: PlanSettingsFields & Pick<Plan, "name">;
  // What was chosen; the plan's activities and blocks follow from it when it's applied
  onSave: (choice: PlanSettingsChoice) => void;
  onClose: () => void;
  onDelete?: () => void;
  deleting?: boolean;
};

const PlanSettingsModal = ({
  mode = "edit",
  current,
  onSave,
  onClose,
  onDelete,
  deleting = false,
}: PlanSettingsModalProps) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [name, setName] = useState(current.name);
  const [startDate, setStartDate] = useState(current.startDate);
  const [weeks, setWeeks] = useState(String(current.weekCount));
  const [moveActivities, setMoveActivities] = useState(true);
  const idPrefix = useId();

  const nameValid = name.trim() !== "" && name.length <= limits.maxNameLength;
  const weekCount = Number(weeks);
  const startValid = isIsoDate(startDate) && isMonday(startDate);
  const weeksValid = Number.isInteger(weekCount) && weekCount >= 1 && weekCount <= limits.maxWeeks;
  const preview =
    startValid && weeksValid
      ? applyPlanSettings(current, startDate, weekCount, moveActivities)
      : null;
  const removed = preview?.removed ?? [];
  const hasContent = current.activities.length > 0 || current.blockStarts.length > 0;

  const handleStartChange = (next: string) => {
    const bothValid = startValid && isIsoDate(next) && isMonday(next);
    if (!moveActivities && bothValid && weeksValid) {
      setWeeks(String(weekCount - weeksBetween(startDate, next)));
    }
    setStartDate(next);
  };

  const handleMoveChange = (next: boolean) => {
    if (startValid && weeksValid) {
      const shift = weeksBetween(current.startDate, startDate);
      setWeeks(String(weekCount + (next ? shift : -shift)));
    }
    setMoveActivities(next);
  };

  const handleSave = () => {
    if (preview && nameValid) onSave({ name: name.trim(), startDate, weekCount, moveActivities });
  };

  return (
    <Dialog title={mode === "create" ? "New plan" : "Plan settings"} onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex gap-3 items-center">
          <label htmlFor={`${idPrefix}-name`} className="text-muted w-24">Name</label>
          <input
            id={`${idPrefix}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus={mode === "create"}
            maxLength={limits.maxNameLength}
            className="flex-1 min-w-0 border border-line-strong rounded px-2 py-0.5 text-sm"
          />
        </div>
        {name !== "" && !nameValid && <p className="text-alert">Name can&apos;t be empty.</p>}

        <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
          <label htmlFor={`${idPrefix}-start`} className="text-muted w-24">Start date</label>
          <input
            id={`${idPrefix}-start`}
            type="date"
            value={startDate}
            onChange={(e) => handleStartChange(e.target.value)}
            className="border border-line-strong rounded px-2 py-0.5 text-sm"
          />
          {startValid && <span className="text-muted">{formatShortDate(startDate, { withWeekday: true })}</span>}
        </div>
        {!startValid && <p className="text-alert">Start date must be a Monday.</p>}

        {hasContent && startDate !== current.startDate && (
          <label className="flex gap-2 items-center ml-27">
            <input
              type="checkbox"
              checked={moveActivities}
              onChange={(e) => handleMoveChange(e.target.checked)}
            />
            <span className="text-ink-soft">Move activities and blocks with it</span>
          </label>
        )}

        <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
          <label htmlFor={`${idPrefix}-weeks`} className="text-muted w-24">Weeks</label>
          <input
            id={`${idPrefix}-weeks`}
            type="number"
            min={1}
            max={limits.maxWeeks}
            step={1}
            value={weeks}
            onChange={(e) => setWeeks(e.target.value)}
            className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
          />
          {startValid && weeksValid && (
            <span className="text-muted">
              Ends {formatShortDate(planEndDate(startDate, weekCount), { withWeekday: true })}
            </span>
          )}
        </div>
        {!weeksValid && <p className="text-alert">Weeks must be a whole number from 1 to {limits.maxWeeks}.</p>}
      </div>

      {removed.length > 0 && (
        <div className="mt-4 text-sm border border-line rounded p-3">
          <p className="font-medium mb-1">
            {removed.length === 1
              ? "1 activity falls outside the plan and will be deleted:"
              : `${removed.length} activities fall outside the plan and will be deleted:`}
          </p>
          <ul>
            {removed.slice(0, MAX_LISTED).map((a) => (
              <li key={a.id}>{describeActivity(a)}</li>
            ))}
          </ul>
          {removed.length > MAX_LISTED && <p>and {removed.length - MAX_LISTED} more</p>}
          <p className="mt-2 text-muted">You can undo it.</p>
        </div>
      )}

      {confirmingDelete && onDelete ? (
        <div className="mt-6 text-sm border border-alert-line bg-alert-soft rounded p-3">
          <p className="text-alert">
            Delete &ldquo;{current.name}&rdquo;?{" "}
            {current.activities.length > 0 &&
              `Its ${current.activities.length} ${current.activities.length === 1 ? "activity" : "activities"} will be deleted too. `}
            This can&apos;t be undone.
          </p>
          <div className="flex justify-end gap-2 mt-3">
            <Button variant="quiet" onClick={() => setConfirmingDelete(false)} disabled={deleting}>
              Keep plan
            </Button>
            <Button variant="danger" onClick={onDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete plan"}
            </Button>
          </div>
        </div>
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
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={!preview || !nameValid}
          >
            {mode === "create"
              ? "Create plan"
              : removed.length === 0
              ? "Save"
              : `Save and delete ${removed.length} ${removed.length === 1 ? "activity" : "activities"}`}
          </Button>
        </div>
      )}
    </Dialog>
  );
};

export default PlanSettingsModal;
