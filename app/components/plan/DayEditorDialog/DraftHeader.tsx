"use client";

import { limits } from "@/lib/limits";
import { DEFAULT_NAMES } from "@/lib/plan-edits";
import type { RunType } from "@/lib/types";
import { draftKind, type DraftActivity } from "./dayDraft";

export type DraftHeaderProps = {
  draft: DraftActivity;
  onChange: (patch: Partial<DraftActivity>) => void;
  onRemove: () => void;
};

const DraftHeader = ({ draft, onChange, onRemove }: DraftHeaderProps) => {
  const changeKind = (kind: string) =>
    onChange(kind === "gym" ? { type: "gym" } : { type: "run", runType: kind as RunType });
  return (
    <div className="flex gap-2 items-end">
      <label className="flex flex-col gap-0.5 text-xs text-muted">
        Type
        <select
          value={draftKind(draft)}
          onChange={(e) => changeKind(e.target.value)}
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
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder={DEFAULT_NAMES[draftKind(draft)]}
          className="w-full text-sm text-ink border border-line-strong rounded px-2 py-0.5"
        />
      </label>
      <button
        onClick={onRemove}
        aria-label="Remove activity"
        title="Remove activity"
        className="shrink-0 w-8 h-8 -mr-1 flex items-center justify-center rounded text-faint hover:text-alert hover:bg-surface text-sm"
      >
        ✕
      </button>
    </div>
  );
};

export default DraftHeader;
