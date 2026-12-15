"use client";

import { useEffect, type RefObject } from "react";

// Opens a <dialog> as a modal while it's on the page, and gives focus back to what opened it when it goes.
// The browser does that when a dialog closes, but not always when it's removed from the page
export const useShowModal = (ref: RefObject<HTMLDialogElement | null>) => {
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.showModal();
    return () => {
      if (opener?.isConnected && document.activeElement !== opener) opener.focus();
    };
  }, [ref]);
};
