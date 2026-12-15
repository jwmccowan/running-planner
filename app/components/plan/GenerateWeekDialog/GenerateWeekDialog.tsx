"use client";

import { useId, useState } from "react";
import { DISTANCE_UNIT, formatWeekRange } from "@/lib/format";
import { generateWeek, RUN_COUNTS, type RunCount } from "@/lib/generate-week";
import { addDays } from "@/lib/dates";
import { limits } from "@/lib/limits";
import type { Activity } from "@/lib/types";
import Button from "../../Button";
import Dialog from "../../Dialog";

const DEFAULT_RUN_COUNT: RunCount = 4;

export type GenerateWeekDialogProps = {
  weekStart: string;
  suggestedTarget: number | null;
  chronicDistance: number | null;
  existingCount: number;
  doneOrMissedCount: number; // generating would replace them, and lose what was run
  onSave: (activities: Activity[]) => void;
  onClose: () => void;
};

const GenerateWeekDialog = ({
  weekStart,
  suggestedTarget,
  chronicDistance,
  existingCount,
  doneOrMissedCount,
  onSave,
  onClose,
}: GenerateWeekDialogProps) => {
  const [runCount, setRunCount] = useState<RunCount>(DEFAULT_RUN_COUNT);
  const [targetDraft, setTargetDraft] = useState(() => String(suggestedTarget ?? ""));
  const idPrefix = useId();

  const target = parseFloat(targetDraft) || 0;
  const maxTarget = limits.maxActivityDistanceKm;
  const targetValid = target > 0 && target <= maxTarget;

  const handleSave = () => {
    onSave(generateWeek(weekStart, target, runCount));
  };

  const title = `Generate ${formatWeekRange(weekStart, addDays(weekStart, 6))}`;
  if (doneOrMissedCount > 0) {
    return (
      <Dialog title={title} onClose={onClose}>
        <p className="text-sm text-ink-soft">
          This week has runs marked done or missed. Generating replaces the whole week, so it would lose them. Edit the
          days you haven&apos;t run yet instead.
        </p>
        <div className="flex justify-end mt-6">
          <Button variant="primary" onClick={onClose}>
            OK
          </Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title={title}
      description="Fills the week with runs you can edit afterwards."
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <div className="flex gap-3 items-center text-sm">
          <label htmlFor={`${idPrefix}-runs`} className="text-muted w-28">
            Runs
          </label>
          <select
            id={`${idPrefix}-runs`}
            value={runCount}
            onChange={(e) => setRunCount(Number(e.target.value) as RunCount)}
            className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
          >
            {RUN_COUNTS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-3 items-center text-sm">
          <label htmlFor={`${idPrefix}-target`} className="text-muted w-28">
            Weekly distance
          </label>
          <input
            id={`${idPrefix}-target`}
            type="number"
            min={0}
            step={0.5}
            value={targetDraft}
            onChange={(e) => setTargetDraft(e.target.value)}
            className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
          />
          <span className="text-faint">{DISTANCE_UNIT}</span>
        </div>
      </div>
      <p className="text-xs text-muted mt-1">
        {chronicDistance === null
          ? "No earlier weeks to suggest a distance from."
          : "Suggested based on your last two weeks."}
      </p>

      {targetDraft.trim() !== "" && !targetValid && (
        <p className="text-sm text-alert mt-3">
          Weekly distance must be more than 0 and at most {maxTarget} {DISTANCE_UNIT}.
        </p>
      )}
      {existingCount > 0 && (
        <p className="text-sm text-ink-soft mt-3">
          This replaces the {existingCount} {existingCount === 1 ? "activity" : "activities"} already in this
          week. You can undo it.
        </p>
      )}

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={!targetValid}>
          {existingCount > 0 ? "Replace week" : "Generate"}
        </Button>
      </div>
    </Dialog>
  );
};

export default GenerateWeekDialog;
