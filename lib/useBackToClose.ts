"use client";

import { useCallback, useEffect } from "react";

/**
 * An overlay owns one history entry while open, so the iOS back swipe and the
 * browser's Back close it before leaving the page (architecture §5, D11).
 * Returns the close function the overlay's own button should call.
 */
export function useBackToClose(open: boolean, onClosed: () => void, name: string) {
  useEffect(() => {
    if (!open) return;
    window.history.pushState({ overlay: name }, "");
    const onPop = () => onClosed();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return useCallback(() => {
    if (window.history.state?.overlay === name) window.history.back();
    else onClosed();
  }, [name, onClosed]);
}
