import { useEffect, useEffectEvent, type RefObject } from "react";

export type DismissReason = "escape" | "outside";

export type DismissOptions = {
  enabled: boolean;
  onDismiss: (reason: DismissReason) => void;
};

// Calls onDismiss on a press outside the element, or Escape, while enabled: for menus and popovers
export const useDismiss = (ref: RefObject<HTMLElement | null>, { enabled, onDismiss }: DismissOptions) => {
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    if (!enabled) return;
    const dismissOnOutsidePress = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) dismiss("outside");
    };
    const dismissOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss("escape");
    };
    document.addEventListener("pointerdown", dismissOnOutsidePress);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOnOutsidePress);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [ref, enabled]);
};
