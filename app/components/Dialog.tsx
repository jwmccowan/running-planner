"use client";

import { useEffect, useId, useRef } from "react";
import { useBackdropClose } from "@/app/hooks/useBackdropClose";

// A native modal <dialog>: the browser handles Escape and keeps focus inside, and focus returns to what
// opened it when the dialog goes away. As a sheet, it slides up from the bottom on a phone, like the week
// sheet, and is centred on a laptop
export default function Dialog({
  title,
  description,
  onClose,
  sheet = false,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  sheet?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const closeOnBackdrop = useBackdropClose(onClose);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.showModal();
    // The browser does this when a dialog closes, but not always when it's removed from the page
    return () => {
      if (opener?.isConnected && document.activeElement !== opener) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onPointerDown={closeOnBackdrop.onPointerDown}
      onClick={closeOnBackdrop.onClick}
      className={`m-auto w-[calc(100%-2rem)] max-w-md max-h-[calc(100%-2rem)] overflow-y-auto rounded-lg border-0 bg-raised text-ink p-0 shadow-xl backdrop:bg-scrim ${
        sheet
          ? "max-md:mb-0 max-md:w-full max-md:max-w-none max-md:max-h-[88dvh] max-md:overscroll-contain max-md:rounded-b-none max-md:rounded-t-2xl max-md:shadow-2xl"
          : ""
      }`}
    >
      {sheet && <div aria-hidden className="md:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" />}
      <div className={sheet ? "px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-6" : "p-4 md:p-6"}>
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
