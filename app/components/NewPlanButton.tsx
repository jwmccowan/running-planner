"use client";

import { useState, useTransition } from "react";
import { createPlanAction } from "@/app/actions";
import { nextMonday, todayIso } from "@/lib/dates";
import NewPlanDialog from "./planSettings/NewPlanDialog";

export type NewPlanButtonProps = { label?: string };

const NewPlanButton = ({ label = "+ New plan" }: NewPlanButtonProps) => {
  const [open, setOpen] = useState(false);
  const [creating, startCreating] = useTransition();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={creating}
        className="px-3 py-1 text-sm rounded bg-volt text-on-volt font-medium hover:bg-volt-strong disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {creating ? "Creating…" : label}
      </button>
      {open && (
        <NewPlanDialog
          startDate={nextMonday(todayIso())}
          onCreate={(settings) => {
            setOpen(false);
            startCreating(() => createPlanAction(settings));
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

export default NewPlanButton;
