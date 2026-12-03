"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// How long after the last edit a plan saves, so a run of quick edits is one save
export const AUTOSAVE_DELAY_MS = 1000;

export type SaveResult = { ok: true; version: number } | { ok: false };

export type AutosaveStatus = "saved" | "unsaved" | "saving" | "failed" | "conflict";

// Saves `value` a moment after it stops changing, one save at a time, with the version check.
// Edits made during a save are saved after it. A failed save waits for the next edit or saveNow();
// a conflict stops saving (the page has to be reloaded). Hiding the page or leaving it saves straight away.
export function useAutosave<T>({
  value,
  version: initialVersion,
  save,
  delay = AUTOSAVE_DELAY_MS,
}: {
  value: T;
  version: number;
  save: (value: T, version: number) => Promise<SaveResult>;
  delay?: number;
}): { status: AutosaveStatus; saveNow: () => Promise<void> } {
  const [saving, setSaving] = useState(false);
  const [failedValue, setFailedValue] = useState<T | null>(null);
  const [conflict, setConflict] = useState(false);
  const [savedValue, setSavedValue] = useState(value);

  // Saves read these, so a save started from a timer or on leaving sees the latest edits
  const latest = useRef(value);
  const lastSaved = useRef(value);
  const version = useRef(initialVersion);
  const stopped = useRef(false);
  const saveRef = useRef(save);
  useEffect(() => {
    latest.current = value;
    saveRef.current = save;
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
        setConflict(true);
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

  // Save a moment after the last edit. After a failure, only a new edit (or retry) tries again
  useEffect(() => {
    if (value === savedValue || saving || conflict || value === failedValue) return;
    const timer = setTimeout(() => void flush(), delay);
    return () => clearTimeout(timer);
  }, [value, savedValue, saving, conflict, failedValue, delay, flush]);

  // Don't wait for the timer when the page is hidden (e.g. switching apps on a phone) or left
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "hidden") void flush();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    function handlePageHide() {
      void flush();
    }
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      // Leaving the plan inside the app unmounts it: save what's left
      void flush();
    };
  }, [flush]);

  const status: AutosaveStatus = conflict
    ? "conflict"
    : saving
      ? "saving"
      : value === savedValue
        ? "saved"
        : value === failedValue
          ? "failed"
          : "unsaved";

  return { status, saveNow: flush };
}
