"use client";

import { useId, useState } from "react";
import { DISTANCE_UNIT, formatDay, formatDistance, formatNumber } from "@/lib/format";
import { limits } from "@/lib/limits";
import type { ActivityLog } from "@/lib/plan-edits";
import type { Activity, ActivityStatus } from "@/lib/types";
import Button from "./Button";
import Dialog from "./Dialog";
import { runName } from "./plan/bits";

const km = (value: string) => parseFloat(value) || 0;

// How what was run compares with the plan: "As planned", "2 km under plan", "1 km over plan"
export function comparedWithPlan(ran: number, planned: number): string {
  const difference = Math.round((ran - planned) * 10) / 10;
  if (difference === 0) return "As planned";
  return `${formatDistance(Math.abs(difference))} ${difference < 0 ? "under" : "over"} plan`;
}

function problem(ran: number, ranIntense: number): string | null {
  if (ran < 0 || ran > limits.maxActivityDistanceKm) {
    return `Distance run must be 0–${limits.maxActivityDistanceKm} ${DISTANCE_UNIT}`;
  }
  if (ranIntense < 0 || ranIntense > ran) return "Intense distance run can't be more than the distance run";
  return null;
}

const FIELD = "w-24 rounded-lg border border-line-strong bg-paper px-2.5 py-1.5 text-base md:text-sm tabular-nums";

// Logs one activity: done or missed, what was run, and notes on how it went. Opened from Today's Log…,
// Adjust, or tapping the run. Saving is one edit, so Undo takes it back
export default function LogActivityDialog({
  activity,
  onSave,
  onUndoLog,
  onClose,
}: {
  activity: Activity;
  onSave: (log: ActivityLog) => void;
  onUndoLog: () => void;
  onClose: () => void;
}) {
  const id = useId();
  const isRun = activity.type === "run";
  const logged = activity.status !== undefined;
  const [status, setStatus] = useState<ActivityStatus>(activity.status ?? "completed");
  const [ran, setRan] = useState(String(activity.actual?.distance ?? activity.distance));
  const [ranIntense, setRanIntense] = useState(String(activity.actual?.intenseDistance ?? activity.intenseDistance));
  const [notes, setNotes] = useState(activity.notes ?? "");
  const done = status === "completed";
  const showIntense = isRun && (activity.intenseDistance > 0 || (activity.actual?.intenseDistance ?? 0) > 0);
  const fieldProblem = isRun && done ? problem(km(ran), showIntense ? km(ranIntense) : 0) : null;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (fieldProblem) return;
    onSave({
      status,
      actual: isRun && done ? { distance: km(ran), intenseDistance: showIntense ? km(ranIntense) : 0 } : undefined,
      notes,
    });
  }

  return (
    <Dialog
      sheet
      title={runName(activity)}
      description={`${formatDay(activity.date)} · ${isRun ? `planned ${formatDistance(activity.distance)}` : "gym"}`}
      onClose={onClose}
    >
      <form onSubmit={save} data-log-dialog className="flex flex-col gap-4">
        <fieldset>
          <legend className="sr-only">Log it as</legend>
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line-strong">
            {(["completed", "missed"] as const).map((value, i) => (
              <label
                key={value}
                className={`relative grid min-h-10 cursor-pointer place-items-center text-sm font-semibold text-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-ink has-checked:has-focus-visible:outline-paper ${
                  i > 0 ? "border-l border-line-strong" : ""
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-status`}
                  value={value}
                  checked={status === value}
                  onChange={() => setStatus(value)}
                  className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0"
                />
                {value === "completed" ? "Done" : "Missed"}
              </label>
            ))}
          </div>
        </fieldset>

        {isRun && done && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-ran`} className="text-xs text-muted">
                Ran ({DISTANCE_UNIT})
              </label>
              <div className="flex items-center gap-3">
                <input
                  id={`${id}-ran`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={limits.maxActivityDistanceKm}
                  step={0.1}
                  value={ran}
                  onChange={(e) => setRan(e.target.value)}
                  aria-describedby={`${id}-ran-compared`}
                  className={FIELD}
                />
                <span id={`${id}-ran-compared`} data-compared className="text-sm text-muted">
                  {comparedWithPlan(km(ran), activity.distance)}
                </span>
              </div>
            </div>
            {showIntense && (
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-intense`} className="text-xs text-muted">
                  Intense ({DISTANCE_UNIT})
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id={`${id}-intense`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={limits.maxActivityDistanceKm}
                    step={0.1}
                    value={ranIntense}
                    onChange={(e) => setRanIntense(e.target.value)}
                    className={FIELD}
                  />
                  <span className="text-sm text-muted">planned {formatNumber(activity.intenseDistance)} {DISTANCE_UNIT}</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-notes`} className="text-xs text-muted">
            Notes
          </label>
          <textarea
            id={`${id}-notes`}
            value={notes}
            maxLength={limits.maxNotesLength}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={done ? "How it went, e.g. “felt strong, last km quick”" : "What happened, e.g. “sore calf”"}
            rows={3}
            className="w-full resize-y rounded-lg border border-line-strong bg-paper px-2.5 py-1.5 text-base md:text-sm"
          />
        </div>

        {fieldProblem && <p className="text-xs text-alert">{fieldProblem}</p>}

        <div className="flex items-center justify-end gap-2 pt-2">
          {logged && (
            <Button type="button" variant="quiet" onClick={onUndoLog} className="mr-auto -ml-4">
              Undo log
            </Button>
          )}
          <Button type="button" variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={fieldProblem !== null} className="min-h-10 px-5">
            {logged ? "Save" : "Log"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
