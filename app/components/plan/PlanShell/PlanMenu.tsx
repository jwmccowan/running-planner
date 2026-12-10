"use client";

import { useRef, useState } from "react";
import { Ellipsis } from "lucide-react";
import { useDismiss } from "@/app/hooks/useDismiss";

export type PlanMenuProps = {
  canChangeSettings: boolean;
  editingBlocks: boolean;
  onSettings: () => void;
  onPriorWeeks: () => void;
  onToggleBlocks: () => void;
};

// The ⋯ menu, for actions used once per plan
const PlanMenu = ({ canChangeSettings, editingBlocks, onSettings, onPriorWeeks, onToggleBlocks }: PlanMenuProps) => {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(menu, { enabled: open, onDismiss: () => setOpen(false) });

  // Focus goes back to the menu button first, so a dialog the item opens returns it there when it closes
  const choose = (action: () => void) => () => {
    button.current?.focus();
    setOpen(false);
    action();
  };

  return (
    <div ref={menu} className="relative">
      <button
        ref={button}
        onClick={() => setOpen(!open)}
        aria-label="More actions"
        title="More actions"
        aria-expanded={open}
        className="p-1.5 rounded text-ink-soft hover:bg-surface"
      >
        <Ellipsis size={18} aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 md:left-auto md:right-0 top-full mt-1 z-40 w-44 rounded border border-line bg-raised shadow-lg py-1">
          {canChangeSettings && <PlanMenuItem onClick={choose(onSettings)}>Plan settings</PlanMenuItem>}
          <PlanMenuItem onClick={choose(onPriorWeeks)}>Prior weeks</PlanMenuItem>
          <PlanMenuItem onClick={choose(onToggleBlocks)}>
            {editingBlocks ? "Done editing blocks" : "Edit blocks"}
          </PlanMenuItem>
        </div>
      )}
    </div>
  );
};

type PlanMenuItemProps = {
  onClick: () => void;
  children: React.ReactNode;
};

const PlanMenuItem = ({ onClick, children }: PlanMenuItemProps) => (
  <button onClick={onClick} className="block w-full text-left px-3 py-2 text-sm hover:bg-surface active:bg-surface">
    {children}
  </button>
);

export default PlanMenu;
