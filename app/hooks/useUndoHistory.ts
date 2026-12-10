import { useEffect, useState } from "react";
import * as UH from "@/lib/undo-history";

// Text fields keep their own undo, so the plan shortcut leaves them alone
const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
};

// A dialog's changes are based on the plan as it was when the dialog opened, and the Undo and Redo buttons are
// out of reach behind it, so the shortcut waits until it closes too
const isDialogOpen = (): boolean => document.querySelector("dialog:modal") !== null;

// A value with undo and redo, and the Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z shortcuts for them
export const useUndoHistory = <T,>(initialValue: T) => {
  const [history, setHistory] = useState(() => UH.init(initialValue));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target) || isDialogOpen()) return;
      // With Shift held the key is usually "Z", though some browsers on a Mac send "z" with Cmd
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setHistory(e.shiftKey ? UH.redo : UH.undo);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return {
    value: history.present,
    set: (value: T | ((prev: T) => T)) => setHistory((h) => UH.push(h, value)),
    undo: () => setHistory(UH.undo),
    redo: () => setHistory(UH.redo),
    // Start again from a value, with nothing to undo or redo (e.g. the plan was reloaded)
    reset: (value: T) => setHistory(UH.init(value)),
    canUndo: UH.canUndo(history),
    canRedo: UH.canRedo(history),
  };
};
