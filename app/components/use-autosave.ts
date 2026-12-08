"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// How long after the last edit a plan saves, so a run of quick edits is one save
export const AUTOSAVE_DELAY_MS = 1000;

// Not ok: the plan changed elsewhere (a conflict), or you can no longer edit it (forbidden, e.g. made a viewer)
export type SaveResult = { ok: true; version: number } | { ok: false; reason?: "conflict" | "forbidden" };

export type AutosaveStatus = "saved" | "unsaved" | "saving" | "failed" | "conflict" | "forbidden";

// Saves `value` a moment after it stops changing, one save at a time, with the version check.
// Edits made during a save are saved after it. A failed save waits for the next edit or saveNow();
// a conflict, or being refused (forbidden), stops saving (the page has to be reloaded). Hiding the page or leaving it saves straight away.
//
// Coming back to the page (it's shown or focused again) checks for a newer version saved elsewhere, e.g.
// by Claude, when there's nothing unsaved and checking isn't paused (e.g. while a dialog is open). A newer
// value becomes the saved one and goes to onNewer, which should show it. Unsaved edits are saved instead,
// and their save is the conflict that says the plan changed.
export function useAutosave<T>({
  value,
  version: initialVersion,
  save,
  loadNewer,
  onNewer,
  paused = false,
  delay = AUTOSAVE_DELAY_MS,
}: {
  value: T;
  version: number;
  save: (value: T, version: number) => Promise<SaveResult>;
  loadNewer?: (version: number) => Promise<{ value: T; version: number } | null>;
  onNewer?: (value: T) => void;
  paused?: boolean;
  delay?: number;
}): { status: AutosaveStatus; saveNow: () => Promise<void> } {
  const [saving, setSaving] = useState(false);
  const [failedValue, setFailedValue] = useState<T | null>(null);
  const [stoppedBy, setStoppedBy] = useState<"conflict" | "forbidden" | null>(null);
  const [savedValue, setSavedValue] = useState(value);

  // Saves read these, so a save started from a timer or on leaving sees the latest edits
  const latest = useRef(value);
  const lastSaved = useRef(value);
  const version = useRef(initialVersion);
  const stopped = useRef(false);
  const saveRef = useRef(save);
  const reload = useRef({ loadNewer, onNewer, paused });
  useEffect(() => {
    latest.current = value;
    saveRef.current = save;
    reload.current = { loadNewer, onNewer, paused };
  });

  const saveLatest = useCallback(async () => {
    const toSave = latest.current;
    if (stopped.current || toSave === lastSaved.current) return;
    setSaving(true);
    try {
      const result = await saveRef.current(toSave, version.current);
      if (result.ok) {
        version.current = result.version;
        lastSaved.current = toSave;
        setSavedValue(toSave);
        setFailedValue(null);
      } else {
        stopped.current = true;
        setStoppedBy(result.reason ?? "conflict");
      }
    } catch {
      setFailedValue(toSave);
    } finally {
      setSaving(false);
    }
  }, []);

  // One save at a time: each waits for the one before, then saves whatever is newest.
  // Resolves once the latest edits are saved (or their save failed)
  const queue = useRef<Promise<void>>(Promise.resolve());
  const flush = useCallback(() => (queue.current = queue.current.then(saveLatest)), [saveLatest]);

  const hasUnsaved = () => latest.current !== lastSaved.current;
  const loadLatest = useCallback(async () => {
    const { loadNewer, paused } = reload.current;
    if (!loadNewer || paused || stopped.current || hasUnsaved()) return;
    let newer: { value: T; version: number } | null;
    try {
      newer = await loadNewer(version.current);
    } catch {
      return; // Offline, say: the next save's version check still guards the plan
    }
    // Edited (or a dialog opened) while loading: keep those edits, and let their save find the conflict
    if (!newer || reload.current.paused || stopped.current || hasUnsaved()) return;
    version.current = newer.version;
    latest.current = lastSaved.current = newer.value;
    setSavedValue(newer.value);
    setFailedValue(null);
    reload.current.onNewer?.(newer.value);
  }, []);

  // Save a moment after the last edit. After a failure, only a new edit (or retry) tries again
  useEffect(() => {
    if (value === savedValue || saving || stoppedBy || value === failedValue) return;
    const timer = setTimeout(() => void flush(), delay);
    return () => clearTimeout(timer);
  }, [value, savedValue, saving, stoppedBy, failedValue, delay, flush]);

  // Don't wait for the timer when the page is hidden (e.g. switching apps on a phone) or left
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "hidden") void flush();
      else handleReturn();
    }
    // After any save in flight, so the version it checks against is current
    function handleReturn() {
      queue.current = queue.current.then(loadLatest);
    }
    window.addEventListener("focus", handleReturn);
    document.addEventListener("visibilitychange", handleVisibility);
    function handlePageHide() {
      void flush();
    }
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleReturn);
      window.removeEventListener("pagehide", handlePageHide);
      // Leaving the plan inside the app unmounts it: save what's left
      void flush();
    };
  }, [flush, loadLatest]);

  const status: AutosaveStatus = stoppedBy
    ? stoppedBy
    : saving
      ? "saving"
      : value === savedValue
        ? "saved"
        : value === failedValue
          ? "failed"
          : "unsaved";

  return { status, saveNow: flush };
}
