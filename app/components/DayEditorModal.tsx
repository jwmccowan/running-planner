"use client";

import { useId, useState } from "react";
import { DISTANCE_UNIT, formatLongDate } from "@/lib/format";
import { limits } from "@/lib/limits";
import { DEFAULT_NAMES, dayChanges, hasDefaultName, withKind, withNotes, type DayChanges } from "@/lib/plan-edits";
import type { Activity, ActivityKind, ActivityStatus, RunType } from "@/lib/types";
import Button from "./Button";
import Dialog from "./Dialog";

type DraftActivity = {
  id: string;
  name: string;
  type: "run" | "gym";
  runType: RunType;
  distance: string;
  intenseDistance: string;
  status?: ActivityStatus;
  // What was run, for a done run
  actualDistance: string;
  actualIntenseDistance: string;
  notes: string;
};

const isDone = (d: DraftActivity) => d.type === "run" && d.status === "completed";
const draftKind = (d: DraftActivity): ActivityKind => (d.type === "gym" ? "gym" : d.runType);
const km = (value: string) => parseFloat(value) || 0;

// A name that's still the type's default is left blank, so it follows the type and shows as the placeholder
function toDraft(a: Activity): DraftActivity {
  const run = a.type === "run" ? a : null;
  return {
    id: a.id,
    name: hasDefaultName(a) ? "" : a.name,
    type: a.type,
    runType: run ? run.runType : "easy",
    distance: String(run?.distance ?? 0),
    intenseDistance: String(run?.intenseDistance ?? 0),
    status: a.status,
    actualDistance: String(run?.actual?.distance ?? run?.distance ?? 0),
    actualIntenseDistance: String(run?.actual?.intenseDistance ?? run?.intenseDistance ?? 0),
    notes: a.notes ?? "",
  };
}

function fromDraft(d: DraftActivity, date: string): Activity {
  const activity = withKind(
    { id: d.id, name: d.name.trim() || DEFAULT_NAMES[draftKind(d)], date, ...(d.status && { status: d.status }) },
    draftKind(d),
    {
      distance: km(d.distance),
      intenseDistance: km(d.intenseDistance),
      actual: { distance: km(d.actualDistance), intenseDistance: km(d.actualIntenseDistance) },
    }
  );
  return withNotes(activity, d.notes);
}

function draftProblem(d: DraftActivity): string | null {
  if (d.type === "gym") return null;
  const distance = km(d.distance);
  const intense = km(d.intenseDistance);
  if (distance < 0 || distance > limits.maxActivityDistanceKm) {
    return `Distance must be 0–${limits.maxActivityDistanceKm} ${DISTANCE_UNIT}`;
  }
  if (intense < 0 || intense > distance) return "Intense distance can't be more than the distance";
  if (!isDone(d)) return null;
  const ran = km(d.actualDistance);
  const ranIntense = km(d.actualIntenseDistance);
  if (ran < 0 || ran > limits.maxActivityDistanceKm) {
    return `Distance run must be 0–${limits.maxActivityDistanceKm} ${DISTANCE_UNIT}`;
  }
  if (ranIntense < 0 || ranIntense > ran) return "Intense distance run can't be more than the distance run";
  return null;
}

function newDraft(): DraftActivity {
  return {
    id: crypto.randomUUID(),
    name: "",
    type: "run",
    runType: "easy",
    distance: "0",
    intenseDistance: "0",
    actualDistance: "0",
    actualIntenseDistance: "0",
    notes: "",
  };
}

function KmInput({
  id,
  label,
  value,
  onChange,
}: {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      id={id}
      aria-label={label}
      type="number"
      min={0}
      max={limits.maxActivityDistanceKm}
      step={0.1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
    />
  );
}

export type DayEditorModalProps = {
  date: string;
  activities: Activity[];
  // What was added, changed and removed on the day, rather than its new list, so the rest stays as it is
  onSave: (changes: DayChanges) => void;
  onClose: () => void;
};

const DayEditorModal = ({ date, activities, onSave, onClose }: DayEditorModalProps) => {
  const [drafts, setDrafts] = useState<DraftActivity[]>(activities.map(toDraft));
  const idPrefix = useId();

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
          <div
            key={draft.id}
            data-activity-draft
            className="flex flex-col gap-2 border border-line rounded p-3"
          >
            <div className="flex gap-2 items-end">
              <label className="flex flex-col gap-0.5 text-xs text-muted">
                Type
                <select
                  value={draftKind(draft)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "gym") updateDraft(draft.id, { type: "gym" });
                    else updateDraft(draft.id, { type: "run", runType: val as RunType });
                  }}
                  className="text-sm text-ink border border-line-strong rounded px-1 py-0.5"
                >
                  <option value="easy">Easy run</option>
                  <option value="workout">Workout</option>
                  <option value="long">Long run</option>
                  <option value="race">Race</option>
                  <option value="gym">Gym</option>
                </select>
              </label>
              <label className="flex-1 min-w-0 flex flex-col gap-0.5 text-xs text-muted">
                Name
                <input
                  value={draft.name}
                  maxLength={limits.maxNameLength}
                  onChange={(e) => updateDraft(draft.id, { name: e.target.value })}
                  placeholder={DEFAULT_NAMES[draftKind(draft)]}
                  className="w-full text-sm text-ink border border-line-strong rounded px-2 py-0.5"
                />
              </label>
              <button
                onClick={() => removeDraft(draft.id)}
                aria-label="Remove activity"
                title="Remove activity"
                className="shrink-0 w-8 h-8 -mr-1 flex items-center justify-center rounded text-faint hover:text-alert hover:bg-surface text-sm"
              >
                ✕
              </button>
            </div>

            {draft.type !== "gym" && !isDone(draft) && (
              <div className="flex gap-3 items-center text-sm">
                <label htmlFor={`${idPrefix}-${draft.id}-distance`} className="text-muted w-24">
                  Distance ({DISTANCE_UNIT})
                </label>
                <KmInput
                  id={`${idPrefix}-${draft.id}-distance`}
                  value={draft.distance}
                  onChange={(distance) => updateDraft(draft.id, { distance })}
                />
              </div>
            )}

            {draft.type !== "gym" && !isDone(draft) && (
              <div className="flex gap-3 items-center text-sm">
                <label htmlFor={`${idPrefix}-${draft.id}-intense`} className="text-muted w-24">
                  Intense ({DISTANCE_UNIT})
                </label>
                <KmInput
                  id={`${idPrefix}-${draft.id}-intense`}
                  value={draft.intenseDistance}
                  onChange={(intenseDistance) => updateDraft(draft.id, { intenseDistance })}
                />
              </div>
            )}

            {isDone(draft) && (
              <div className="grid grid-cols-[6rem_5rem_5rem] gap-x-3 gap-y-1 items-center text-sm">
                <span />
                <span className="text-xs text-muted">Planned</span>
                <span className="text-xs text-muted">Ran</span>
                <span className="text-muted">Distance ({DISTANCE_UNIT})</span>
                <KmInput
                  label="Planned distance"
                  value={draft.distance}
                  onChange={(distance) => updateDraft(draft.id, { distance })}
                />
                <KmInput
                  label="Distance run"
                  value={draft.actualDistance}
                  onChange={(actualDistance) => updateDraft(draft.id, { actualDistance })}
                />
                <span className="text-muted">Intense ({DISTANCE_UNIT})</span>
                <KmInput
                  label="Planned intense distance"
                  value={draft.intenseDistance}
                  onChange={(intenseDistance) => updateDraft(draft.id, { intenseDistance })}
                />
                <KmInput
                  label="Intense distance run"
                  value={draft.actualIntenseDistance}
                  onChange={(actualIntenseDistance) => updateDraft(draft.id, { actualIntenseDistance })}
                />
              </div>
            )}

            <textarea
              value={draft.notes}
              maxLength={limits.maxNotesLength}
              onChange={(e) => updateDraft(draft.id, { notes: e.target.value })}
              placeholder={isDone(draft) ? "Notes: how it went" : "Notes: e.g. 6 × 800 m at 5k pace, 90 s jog"}
              aria-label="Notes"
              rows={2}
              className="w-full text-sm border border-line-strong rounded px-2 py-1 resize-y"
            />

            {draftProblem(draft) && (
              <p className="text-xs text-alert">{draftProblem(draft)}</p>
            )}
          </div>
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

export default DayEditorModal;
