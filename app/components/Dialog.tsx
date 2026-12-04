"use client";

import { useEffect, useId, useRef } from "react";

// A native modal <dialog>: the browser handles Escape, keeps focus inside, and
// returns focus to where it was when the dialog goes away
export default function Dialog({
  title,
  description,
  onClose,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[calc(100%-2rem)] overflow-y-auto rounded-lg border-0 bg-raised text-ink p-0 shadow-xl backdrop:bg-scrim"
    >
      <div className="p-4 md:p-6">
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
}
