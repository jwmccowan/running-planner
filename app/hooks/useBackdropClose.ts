import { useRef } from "react";

// Handlers for a modal <dialog> that close it when the backdrop is clicked. A click on the backdrop targets the
// dialog itself, but so does a drag that starts inside it and ends outside (selecting text in a field, say),
// because the browser sends the click to the element holding both ends. So it also has to start on the backdrop.
export const useBackdropClose = (onClose: () => void) => {
  const pressedOnBackdrop = useRef(false);
  return {
    onPointerDown: (e: React.PointerEvent<HTMLDialogElement>) => {
      pressedOnBackdrop.current = e.target === e.currentTarget;
    },
    onClick: (e: React.MouseEvent<HTMLDialogElement>) => {
      if (pressedOnBackdrop.current && e.target === e.currentTarget) onClose();
    },
  };
};
