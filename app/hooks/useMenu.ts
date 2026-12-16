"use client";

import { useRef, useState } from "react";
import { useDismiss, type DismissReason } from "./useDismiss";

// A menu that opens from a button and closes on Escape, a press outside, or choosing an item. Escape and
// choosing put focus back on the button, since the item that had it is gone; a press outside leaves focus where
// it was pressed
export const useMenu = () => {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = (reason: DismissReason) => {
    if (reason === "escape") button.current?.focus();
    setOpen(false);
  };
  useDismiss(menu, { enabled: open, onDismiss: close });
  return {
    open,
    menu, // on the element holding the button and the menu
    button,
    toggle: () => setOpen(!open),
    // Focus goes back to the button first, so a dialog the item opens returns it there when it closes
    choose: (action: () => void) => () => {
      button.current?.focus();
      setOpen(false);
      action();
    },
    // For an item that leaves (a link), with nothing to give focus back to
    close: () => setOpen(false),
  };
};
