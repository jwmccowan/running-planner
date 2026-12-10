import { useEffect } from "react";

// While enabled, reloading or closing the tab asks first. Browsers show their own wording
export const useWarnBeforeUnload = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [enabled]);
};
