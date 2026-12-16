"use client";

import { useId } from "react";
import { DISTANCE_UNIT } from "@/lib/format";
import type { DraftActivity } from "./dayDraft";
import KmInput from "./KmInput";

export type PlannedFieldsProps = {
  draft: DraftActivity;
  onChange: (patch: Partial<DraftActivity>) => void;
};

// A run not done yet: its planned distance and intense distance
const PlannedFields = ({ draft, onChange }: PlannedFieldsProps) => {
  const id = useId();
  return (
    <>
      <div className="flex gap-3 items-center text-sm">
        <label htmlFor={`${id}-distance`} className="text-muted w-24">
          Distance ({DISTANCE_UNIT})
        </label>
        <KmInput id={`${id}-distance`} value={draft.distance} onChange={(distance) => onChange({ distance })} />
      </div>
      <div className="flex gap-3 items-center text-sm">
        <label htmlFor={`${id}-intense`} className="text-muted w-24">
          Intense ({DISTANCE_UNIT})
        </label>
        <KmInput
          id={`${id}-intense`}
          value={draft.intenseDistance}
          onChange={(intenseDistance) => onChange({ intenseDistance })}
        />
      </div>
    </>
  );
};

export default PlannedFields;
