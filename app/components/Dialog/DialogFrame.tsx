"use client";

import { useId, useRef } from "react";
import { useBackdropClose } from "@/app/hooks/useBackdropClose";
import { useShowModal } from "./useShowModal";

export type DialogFrameProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  className: string; // where the dialog sits on the screen
  bodyClassName: string;
  handle?: React.ReactNode;
  children: React.ReactNode;
};

// A native modal <dialog>: the browser handles Escape and keeps focus inside. Dialog and SheetDialog each
// give it their place on the screen
const DialogFrame = ({ title, description, onClose, className, bodyClassName, handle, children }: DialogFrameProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const closeOnBackdrop = useBackdropClose(onClose);
  useShowModal(ref);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onPointerDown={closeOnBackdrop.onPointerDown}
      onClick={closeOnBackdrop.onClick}
      className={`m-auto w-[calc(100%-2rem)] max-w-md max-h-[calc(100%-2rem)] overflow-y-auto rounded-lg border-0 bg-raised text-ink p-0 shadow-xl backdrop:bg-scrim ${className}`}
    >
      {handle}
      <div className={bodyClassName}>
        <h2 id={titleId} className={`text-base font-semibold ${description ? "mb-1" : "mb-4"}`}>
          {title}
        </h2>
        {description && (
          <p id={descriptionId} className="text-sm text-muted mb-4">
            {description}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
};

export default DialogFrame;
