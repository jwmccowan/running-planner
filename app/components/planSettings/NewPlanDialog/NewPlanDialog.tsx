"use client";

import { useState } from "react";
import { planEndDate } from "@/lib/plan-settings";
import { planSettingsDraftProblems, type PlanSettingsDraft } from "@/lib/plan-settings-schema";
import Button from "../../Button";
import Dialog from "../../Dialog";
import PlanFields from "../PlanFields";

const DEFAULT_WEEKS = 16;

export type NewPlanDialogProps = {
  // The Monday it suggests starting on
  startDate: string;
  onCreate: (settings: PlanSettingsDraft) => void;
  onClose: () => void;
};

// A new plan's name, first Monday and length
const NewPlanDialog = (props: NewPlanDialogProps) => {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(props.startDate);
  const [weeks, setWeeks] = useState(String(DEFAULT_WEEKS));

  const weekCount = Number(weeks);
  const problems = planSettingsDraftProblems({ name, startDate, weekCount });
  const valid = !problems.name && !problems.startDate && !problems.weekCount;
  const endDate = !problems.startDate && !problems.weekCount ? planEndDate(startDate, weekCount) : null;

  const handleCreate = () => {
    if (valid) props.onCreate({ name: name.trim(), startDate, weekCount });
  };

  return (
    <Dialog title="New plan" onClose={props.onClose}>
      <PlanFields>
        <PlanFields.Name value={name} onChange={setName} problem={problems.name} autoFocus />
        <PlanFields.Start value={startDate} onChange={setStartDate} problem={problems.startDate} />
        <PlanFields.Weeks value={weeks} onChange={setWeeks} problem={problems.weekCount} endDate={endDate} />
      </PlanFields>

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="quiet" onClick={props.onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleCreate} disabled={!valid}>
          Create plan
        </Button>
      </div>
    </Dialog>
  );
};

export default NewPlanDialog;
