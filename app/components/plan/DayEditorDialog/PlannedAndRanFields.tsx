"use client";

import { DISTANCE_UNIT } from "@/lib/format";
import type { DraftActivity } from "./dayDraft";
import KmInput from "./KmInput";

export type PlannedAndRanFieldsProps = {
  draft: DraftActivity;
  onChange: (patch: Partial<DraftActivity>) => void;
};

// A done run: what was planned beside what was run, so either can be changed
const PlannedAndRanFields = ({ draft, onChange }: PlannedAndRanFieldsProps) => (
  <div className="grid grid-cols-[6rem_5rem_5rem] gap-x-3 gap-y-1 items-center text-sm">
    <span />
    <span className="text-xs text-muted">Planned</span>
    <span className="text-xs text-muted">Ran</span>
    <span className="text-muted">Distance ({DISTANCE_UNIT})</span>
    <KmInput label="Planned distance" value={draft.distance} onChange={(distance) => onChange({ distance })} />
    <KmInput
      label="Distance run"
      value={draft.actualDistance}
      onChange={(actualDistance) => onChange({ actualDistance })}
    />
    <span className="text-muted">Intense ({DISTANCE_UNIT})</span>
    <KmInput
      label="Planned intense distance"
      value={draft.intenseDistance}
      onChange={(intenseDistance) => onChange({ intenseDistance })}
    />
    <KmInput
      label="Intense distance run"
      value={draft.actualIntenseDistance}
      onChange={(actualIntenseDistance) => onChange({ actualIntenseDistance })}
    />
  </div>
);

export default PlannedAndRanFields;
