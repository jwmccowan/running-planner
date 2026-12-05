// Day or Night (DESIGN.md). Auto follows the system's light or dark setting; Day and Night override it on this
// device. The choice is kept in localStorage, so the inline script in the root layout can apply it before the
// first paint, and pages stay static. The resolved mode is html[data-theme], which globals.css keys its Night values on

export type ThemeChoice = "auto" | "day" | "night";

export const THEME_CHOICES: readonly ThemeChoice[] = ["auto", "day", "night"];

const STORAGE_KEY = "buildweeks-theme";

// The page colour per mode, for the phone's browser bar (meta theme-color), kept in step with --color-paper
export const THEME_COLORS = { day: "#ffffff", night: "#18181b" } as const;

// Runs in <head> before the body paints: sets data-theme and data-theme-choice on <html>, and the browser bar's
// colour when Day or Night is forced. It stays installed for the page's life (the root layout never re-renders it),
// following the system setting under Auto and choices made in other tabs. window.__setTheme is how the switch sets it
export const themeScript = `(() => {
  const key = ${JSON.stringify(STORAGE_KEY)};
  const root = document.documentElement;
  const dark = matchMedia("(prefers-color-scheme: dark)");
  let chosen = null;
  try { chosen = localStorage.getItem(key); } catch {}
  const apply = () => {
    const choice = chosen === "day" || chosen === "night" ? chosen : "auto";
    const mode = choice === "auto" ? (dark.matches ? "night" : "day") : choice;
    root.dataset.theme = mode;
    root.dataset.themeChoice = choice;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      if (meta.dataset.auto === undefined) meta.dataset.auto = meta.content;
      meta.content = choice === "auto" ? meta.dataset.auto : ${JSON.stringify(THEME_COLORS)}[mode];
    }
  };
  window.__setTheme = (choice) => {
    chosen = choice;
    // Storage can be off (e.g. some private modes): the choice then lasts until the page is reloaded
    try { choice === "auto" ? localStorage.removeItem(key) : localStorage.setItem(key, choice); } catch {}
    apply();
  };
  apply();
  dark.addEventListener("change", apply);
  addEventListener("storage", (e) => { if (e.key === key) { chosen = e.newValue; apply(); } });
  document.addEventListener("DOMContentLoaded", apply);
})();`;

declare global {
  interface Window {
    __setTheme?: (choice: ThemeChoice) => void;
  }
}

export function currentThemeChoice(): ThemeChoice {
  const choice = document.documentElement.dataset.themeChoice;
  return choice === "day" || choice === "night" ? choice : "auto";
}

export function setThemeChoice(choice: ThemeChoice) {
  window.__setTheme?.(choice);
}
