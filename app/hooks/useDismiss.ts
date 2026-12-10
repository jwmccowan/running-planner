import { useEffect, useEffectEvent, type RefObject } from "react";

export type DismissOptions = {
  enabled: boolean;
  onDismiss: () => void;
};

// Calls onDismiss on a press outside the element, or Escape, while enabled: for menus and popovers
export const useDismiss = (ref: RefObject<HTMLElement | null>, { enabled, onDismiss }: DismissOptions) => {
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    if (!enabled) return;
    const dismissOnOutsidePress = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) dismiss();
    };
    const dismissOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener("pointerdown", dismissOnOutsidePress);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOnOutsidePress);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [ref, enabled]);
};
