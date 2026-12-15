"use client";

import { limits } from "@/lib/limits";
import { draftProblem, isDone, type DraftActivity } from "./dayDraft";
import DraftHeader from "./DraftHeader";
import PlannedAndRanFields from "./PlannedAndRanFields";
import PlannedFields from "./PlannedFields";

export type DraftFieldsProps = {
  draft: DraftActivity;
  onChange: (patch: Partial<DraftActivity>) => void;
  onRemove: () => void;
};

// One activity on the day: its type and name, its distances (planned, and what was run once it's done), and notes
const DraftFields = ({ draft, onChange, onRemove }: DraftFieldsProps) => {
  const done = isDone(draft);
  const planned = draft.type !== "gym" && !done;
  const problem = draftProblem(draft);
  return (
    <div data-activity-draft className="flex flex-col gap-2 border border-line rounded p-3">
      <DraftHeader draft={draft} onChange={onChange} onRemove={onRemove} />
      {planned && <PlannedFields draft={draft} onChange={onChange} />}
      {done && <PlannedAndRanFields draft={draft} onChange={onChange} />}
      <textarea
        value={draft.notes}
        maxLength={limits.maxNotesLength}
        onChange={(e) => onChange({ notes: e.target.value })}
        placeholder={done ? "Notes: how it went" : "Notes: e.g. 6 × 800 m at 5k pace, 90 s jog"}
        aria-label="Notes"
        rows={2}
        className="w-full text-sm border border-line-strong rounded px-2 py-1 resize-y"
      />
      {problem && <p className="text-xs text-alert">{problem}</p>}
    </div>
  );
};

export default DraftFields;
