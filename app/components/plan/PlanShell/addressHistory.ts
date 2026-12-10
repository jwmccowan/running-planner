// The week sheet and day editor live in the address, so a link or a reload opens the same view, and Back
// closes them. Next.js follows history.pushState/replaceState without asking the server again, and keeps
// whatever state is passed alongside its own.
//
// Each history entry the app pushes to open something is marked with what it opened, so closing that can go
// Back to the entry before instead of adding another. The mark is kept in the entry itself rather than in a
// component, so it's still right after Back, Forward, a link to another tab or a reload.

export type Opened = "week" | "day";

const OPENED_KEY = "buildweeksOpened";

const openedInEntry = (): Opened | null => {
  const state: unknown = window.history.state;
  if (typeof state !== "object" || state === null || !(OPENED_KEY in state)) return null;
  const opened = (state as Record<typeof OPENED_KEY, unknown>)[OPENED_KEY];
  return opened === "week" || opened === "day" ? opened : null;
};

// Moving to another week or day in the same entry keeps it Back-closable; closing everything doesn't
const keptOpened = (url: string): Record<typeof OPENED_KEY, Opened> | null => {
  const opened = openedInEntry();
  const stillOpen = /[?&](week|day)=/.test(url);
  return opened && stillOpen ? { [OPENED_KEY]: opened } : null;
};

// A new entry that Back closes
export const pushOpened = (url: string, opened: Opened) => {
  window.history.pushState({ [OPENED_KEY]: opened }, "", url);
};

export const replaceAddress = (url: string) => {
  window.history.replaceState(keptOpened(url), "", url);
};

// Whether this entry is one the app pushed to open a week or day, so closing it should go Back
export const openedHere = (opened: Opened): boolean => openedInEntry() === opened;
