"use client";

import { useId, useState } from "react";
import { config } from "@/lib/config";
import { addDays } from "@/lib/dates";
import { DISTANCE_UNIT, formatShortDate } from "@/lib/format";
import { limits } from "@/lib/limits";
import Button from "./Button";
import Dialog from "./Dialog";

function toDrafts(distances: number[]): string[] {
  const recent = distances.slice(-config.chronicWeeks);
  const blanks = Array(config.chronicWeeks - recent.length).fill("");
  return [...blanks, ...recent.map(String)];
}

export default function PriorWeeksModal({
  planStartDate,
  priorWeeklyDistances,
  onSave,
  onClose,
}: {
  planStartDate: string;
  priorWeeklyDistances: number[];
  onSave: (priorWeeklyDistances: number[]) => void;
  onClose: () => void;
}) {
  const [drafts, setDrafts] = useState<string[]>(() =>
    toDrafts(priorWeeklyDistances)
  );
  const idPrefix = useId();

  const firstFilled = drafts.findIndex((d) => d.trim() !== "");
  const filled = firstFilled === -1 ? [] : drafts.slice(firstFilled);
  const hasGap = filled.some((d) => d.trim() === "");
  const outOfRange = filled.some((d) => {
    const km = parseFloat(d) || 0;
    return km < 0 || km > limits.maxPriorWeekDistanceKm;
  });

  function updateDraft(index: number, value: string) {
    setDrafts((prev) => prev.map((d, i) => (i === index ? value : d)));
  }

  function handleSave() {
    onSave(filled.map((d) => parseFloat(d) || 0));
  }

  return (
    <Dialog
      title="Prior weeks"
      description="Weekly distance before the plan starts, used for early chronic load."
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        {drafts.map((draft, i) => (
          <div key={i} className="flex gap-3 items-center text-sm">
            <label htmlFor={`${idPrefix}-${i}`} className="text-zinc-500 w-36">
              Week of {formatShortDate(addDays(planStartDate, -7 * (config.chronicWeeks - i)))}
            </label>
            <input
              id={`${idPrefix}-${i}`}
              type="number"
              min={0}
              step={0.1}
              value={draft}
              onChange={(e) => updateDraft(i, e.target.value)}
              className="w-20 border border-zinc-300 rounded px-2 py-0.5 text-sm"
            />
            <span className="text-zinc-400">{DISTANCE_UNIT}</span>
          </div>
        ))}
      </div>

      {hasGap && (
        <p className="text-sm text-red-600 mt-3">
          Only the oldest weeks can be left blank.
        </p>
      )}
      {outOfRange && (
        <p className="text-sm text-red-600 mt-3">
          Weekly distances must be 0–{limits.maxPriorWeekDistanceKm} {DISTANCE_UNIT}.
        </p>
      )}

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={hasGap || outOfRange}>
          Save
        </Button>
      </div>
    </Dialog>
  );
}
