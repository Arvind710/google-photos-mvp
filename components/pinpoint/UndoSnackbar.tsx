"use client";

import { useEffect } from "react";
import { COPY } from "@/lib/copy";
import { UNDO_MS } from "@/lib/engine/constants";
import { useApp } from "@/lib/store/AppStore";

/** "Detail removed · Undo" for 5 s after a chip is removed (spec §9.1). Each removal restarts it. */
export function UndoSnackbar({ raised = false }: { raised?: boolean }) {
  const { undo, undoRemove, clearUndo } = useApp();
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(clearUndo, UNDO_MS);
    return () => clearTimeout(t);
  }, [undo?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!undo) return null;
  const [text, action] = COPY["snackbar.undo"].split(" · ");
  return (
    <div
      role="status"
      className="fixed inset-x-[16px] z-[45] flex h-[48px] items-center justify-between rounded-[14px] bg-[var(--snackbar)] pl-[16px] pr-[6px] text-[15px] text-on-primary"
      style={{ bottom: `calc(var(--safe-bottom) + ${raised ? 84 : 16}px)` }}
      data-testid="undo-snackbar"
    >
      {text}
      <button type="button" onClick={undoRemove} className="h-[40px] rounded-full px-[12px] text-[15px] font-medium text-tonal">
        {action}
      </button>
    </div>
  );
}
