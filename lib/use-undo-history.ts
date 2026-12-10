import { useCallback, useEffect, useState } from "react";
import * as UH from "./undo-history";

// Text fields keep their own undo, so the plan shortcut leaves them alone
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

// A dialog's changes are based on the plan as it was when the dialog opened, and the Undo and Redo buttons are
// out of reach behind it, so the shortcut waits until it closes too
function isDialogOpen(): boolean {
  return document.querySelector("dialog:modal") !== null;
}

export function useUndoHistory<T>(initialValue: T) {
  const [history, setHistory] = useState(() => UH.init(initialValue));

  const set = useCallback((value: T | ((prev: T) => T)) => {
    setHistory((h) => UH.push(h, value));
  }, []);

  const undo = useCallback(() => {
    setHistory(UH.undo);
  }, []);

  const redo = useCallback(() => {
    setHistory(UH.redo);
  }, []);

  // Start again from a value, with nothing to undo or redo (e.g. the plan was reloaded)
  const reset = useCallback((value: T) => {
    setHistory(UH.init(value));
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target) || isDialogOpen()) return;
      // With Shift held the key is usually "Z", though some browsers on a Mac send "z" with Cmd
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          e.preventDefault();
          redo();
        } else {
          e.preventDefault();
          undo();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo]);

  return {
    value: history.present,
    set,
    undo,
    redo,
    reset,
    canUndo: UH.canUndo(history),
    canRedo: UH.canRedo(history),
  };
}
