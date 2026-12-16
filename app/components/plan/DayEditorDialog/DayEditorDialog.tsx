"use client";

import { useState } from "react";
import { formatLongDate } from "@/lib/format";
import { limits } from "@/lib/limits";
import { dayChanges, type DayChanges } from "@/lib/plan-edits";
import type { Activity } from "@/lib/types";
import Button from "../../Button";
import Dialog from "../../Dialog";
import { draftProblem, fromDraft, newDraft, toDraft, type DraftActivity } from "./dayDraft";
import DraftFields from "./DraftFields";

export type DayEditorDialogProps = {
  date: string;
  activities: Activity[];
  // What was added, changed and removed on the day, rather than its new list, so the rest stays as it is
  onSave: (changes: DayChanges) => void;
  onClose: () => void;
};

const DayEditorDialog = ({ date, activities, onSave, onClose }: DayEditorDialogProps) => {
  const [drafts, setDrafts] = useState<DraftActivity[]>(activities.map(toDraft));

  const updateDraft = (id: string, patch: Partial<DraftActivity>) =>
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  const removeDraft = (id: string) => setDrafts((prev) => prev.filter((d) => d.id !== id));

  const atDayLimit = drafts.length >= limits.maxActivitiesPerDay;
  const hasProblems = drafts.some((d) => draftProblem(d) !== null);

  const handleSave = () => onSave(dayChanges(activities, drafts.map((d) => fromDraft(d, date))));

  return (
    <Dialog title={formatLongDate(date)} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {drafts.length === 0 && (
          <p className="text-sm text-faint italic">No activities</p>
        )}
        {drafts.map((draft) => (
          <DraftFields
            key={draft.id}
            draft={draft}
            onChange={(patch) => updateDraft(draft.id, patch)}
            onRemove={() => removeDraft(draft.id)}
          />
        ))}
      </div>

      <button
        onClick={() => setDrafts((prev) => [...prev, newDraft()])}
        disabled={atDayLimit}
        title={atDayLimit ? `Up to ${limits.maxActivitiesPerDay} activities per day` : undefined}
        className="mt-3 text-sm link disabled:text-faint disabled:no-underline disabled:cursor-not-allowed"
      >
        + Add activity
      </button>
      {atDayLimit && (
        <span className="ml-2 text-xs text-muted">
          Up to {limits.maxActivitiesPerDay} activities per day
        </span>
      )}

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={hasProblems}>
          Save
        </Button>
      </div>
    </Dialog>
  );
};

export default DayEditorDialog;
