"use client";

import { useId, useState } from "react";
import { config } from "@/lib/config";
import { addDays } from "@/lib/dates";
import { DISTANCE_UNIT, formatShortDate } from "@/lib/format";
import { limits } from "@/lib/limits";
import type { PriorWeeks } from "@/lib/plan-edits";
import Button from "../../Button";
import Dialog from "../../Dialog";

const toDrafts = (distances: number[]): string[] => {
  const recent = distances.slice(-config.chronicWeeks);
  const blanks = Array(config.chronicWeeks - recent.length).fill("");
  return [...blanks, ...recent.map(String)];
};

export type PriorWeeksDialogProps = {
  planStartDate: string;
  priorWeeklyDistances: number[];
  priorLongestRun: number | null;
  onSave: (prior: PriorWeeks) => void;
  onClose: () => void;
};

const PriorWeeksDialog = ({
  planStartDate,
  priorWeeklyDistances,
  priorLongestRun,
  onSave,
  onClose,
}: PriorWeeksDialogProps) => {
  const [drafts, setDrafts] = useState<string[]>(() =>
    toDrafts(priorWeeklyDistances)
  );
  const [longestDraft, setLongestDraft] = useState(priorLongestRun === null ? "" : String(priorLongestRun));
  const idPrefix = useId();

  const firstFilled = drafts.findIndex((d) => d.trim() !== "");
  const filled = firstFilled === -1 ? [] : drafts.slice(firstFilled);
  const hasGap = filled.some((d) => d.trim() === "");
  const outOfRange = filled.some((d) => {
    const km = parseFloat(d) || 0;
    return km < 0 || km > limits.maxPriorWeekDistanceKm;
  });
  const longest = longestDraft.trim() === "" ? null : parseFloat(longestDraft) || 0;
  const longestOutOfRange = longest !== null && (longest < 0 || longest > limits.maxActivityDistanceKm);

  const updateDraft = (index: number, value: string) => {
    setDrafts((prev) => prev.map((d, i) => (i === index ? value : d)));
  };

  const handleSave = () => {
    onSave({ priorWeeklyDistances: filled.map((d) => parseFloat(d) || 0), priorLongestRun: longest });
  };

  return (
    <Dialog
      title="Prior weeks"
      description="Your running before the plan starts, so the early weeks have something to compare against."
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        {drafts.map((draft, i) => (
          <div key={i} className="flex gap-3 items-center text-sm">
            <label htmlFor={`${idPrefix}-${i}`} className="text-muted w-36">
              Week of {formatShortDate(addDays(planStartDate, -7 * (config.chronicWeeks - i)))}
            </label>
            <input
              id={`${idPrefix}-${i}`}
              type="number"
              min={0}
              step={0.1}
              value={draft}
              onChange={(e) => updateDraft(i, e.target.value)}
              className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
            />
            <span className="text-faint">{DISTANCE_UNIT}</span>
          </div>
        ))}
      </div>

      <div className="flex gap-3 items-center text-sm mt-4 pt-4 border-t border-line">
        <label htmlFor={`${idPrefix}-longest`} className="text-muted w-36">
          Longest run
        </label>
        <input
          id={`${idPrefix}-longest`}
          type="number"
          min={0}
          step={0.1}
          value={longestDraft}
          onChange={(e) => setLongestDraft(e.target.value)}
          className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
        />
        <span className="text-faint">{DISTANCE_UNIT}</span>
      </div>
      <p className="text-xs text-muted mt-1">
        {`In the ${config.longRunLookbackWeeks} weeks before ${formatShortDate(planStartDate)}. Long runs early in the plan are compared with it.`}
      </p>

      {hasGap && (
        <p className="text-sm text-alert mt-3">
          Only the oldest weeks can be left blank.
        </p>
      )}
      {longestOutOfRange && (
        <p className="text-sm text-alert mt-3">
          Longest run must be 0–{limits.maxActivityDistanceKm} {DISTANCE_UNIT}.
        </p>
      )}
      {outOfRange && (
        <p className="text-sm text-alert mt-3">
          Weekly distances must be 0–{limits.maxPriorWeekDistanceKm} {DISTANCE_UNIT}.
        </p>
      )}

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={hasGap || outOfRange || longestOutOfRange}>
          Save
        </Button>
      </div>
    </Dialog>
  );
};

export default PriorWeeksDialog;
