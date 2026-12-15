"use client";

import { createContext, useContext } from "react";
import type { BigStep, MissedRunEffect } from "@/lib/big-steps";
import type { BlockInfo } from "@/lib/blocks";
import type { PlanEdits } from "@/lib/plan-edits";
import type { Activity, ActivityStatus, LongRunCheck, WeekSummary } from "@/lib/types";

export type PlanTabName = "today" | "plan" | "insights";

// Everything a plan's tabs share: the plan being edited (with undo and autosave in the shell), its numbers,
// and the week sheet and day editor, which live in the address (?week=9, ?day=2027-01-24)
export type PlanContextValue = {
  planId: string;
  // The plan as edited so far. It changes only through the edits below, each one step to undo
  edits: PlanEdits;
  summaries: WeekSummary[];
  runChecks: Map<string, LongRunCheck>;
  byWeek: Map<string, Activity[]>; // activities by their week's Monday
  blocks: BlockInfo[];
  steps: BigStep[];
  effects: MissedRunEffect[];
  today: string | null; // the browser's date, once known
  currentWeek: number | null; // index of the week today is in, while the plan is under way
  missingPriorWeeks: boolean;
  isDesktop: boolean | null; // null until the browser knows its width
  // Whether you can change the plan (lib/roles.ts). A viewer's plan has no edit controls: no status buttons,
  // dragging, day editor, logging or menu, and choosing a day opens its week
  canEdit: boolean;

  // The week in the address (?week=, or the week of ?day=), as an index
  selectedWeek: number | null;
  // The week in the laptop's panel, the same on every tab: the week in the address, else this week, else week 1
  shownWeek: number;
  // On a laptop the week shows in a panel and the address is replaced; on a phone a sheet opens over the tab,
  // and Back closes it
  openWeek: (index: number) => void;
  closeWeek: () => void;
  editDay: (date: string) => void;
  setStatus: (activityId: string, status: ActivityStatus | undefined) => void;
  // Opens the log dialog for one activity: done or missed, what was run, and notes
  logActivity: (activityId: string) => void;
  moveActivity: (activityId: string, date: string) => void;
  generateWeek: (weekStart: string) => void;
  editPriorWeeks: () => void;
  editingBlocks: boolean;
  setEditingBlocks: (editing: boolean) => void;
  addBlock: (weekStart: string) => void;
  removeBlock: (weekStart: string) => void;
  moveBlock: (from: string, to: string) => void;
  // A tab's address with the open week kept, e.g. for Insights → Plan
  tabHref: (tab: PlanTabName, week?: number | null, hash?: string) => string;
};

export const PlanContext = createContext<PlanContextValue | null>(null);

export function usePlan(): PlanContextValue {
  const value = useContext(PlanContext);
  if (!value) throw new Error("usePlan must be used inside a plan");
  return value;
}

export function tabPath(planId: string, tab: PlanTabName): string {
  return tab === "plan" ? `/plans/${planId}` : `/plans/${planId}/${tab}`;
}
