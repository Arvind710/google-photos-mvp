"use client";

import type { ReactNode } from "react";

/**
 * The harness's own screens (consent, intro, questions) in the app's visual
 * language: white ground, Google Sans, the filled primary pill as the one
 * action (capture §4.4 "Import photos"). They aren't Google Photos screens, so
 * they don't imitate one; they just don't look foreign next to it.
 */
export function Screen({ children, footer, testId }: { children: ReactNode; footer?: ReactNode; testId?: string }) {
  return (
    <main className="flex min-h-full flex-col bg-surface" data-testid={testId}>
      <div className="flex-1 px-[24px] pb-[24px]" style={{ paddingTop: "calc(var(--safe-top) + 32px)" }}>
        {children}
      </div>
      {footer && (
        <div className="sticky bottom-0 bg-surface px-[24px] pt-[12px]" style={{ paddingBottom: "calc(var(--safe-bottom) + 16px)" }}>
          {footer}
        </div>
      )}
    </main>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="text-[28px] leading-[36px] text-text-primary">{children}</h1>;
}

export function Body({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return <p className={`mt-[14px] text-[17px] leading-[25px] ${muted ? "text-text-secondary" : "text-text-primary"}`}>{children}</p>;
}

export function PrimaryButton({ children, onClick, disabled = false, testId }: { children: ReactNode; onClick: () => void; disabled?: boolean; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`h-[52px] w-full rounded-full text-[17px] ${disabled ? "bg-tile-neutral text-text-secondary" : "bg-primary text-on-primary"}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, onClick, testId }: { children: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className="h-[52px] w-full rounded-full border border-[var(--hint-border)] text-[17px] text-primary">
      {children}
    </button>
  );
}

/** A short message over everything, e.g. "That's not the one — keep looking." */
export function Toast({ text }: { text: string }) {
  return (
    <div
      role="status"
      className="fixed inset-x-[16px] z-[70] flex min-h-[52px] items-center justify-center rounded-[14px] bg-[var(--snackbar)] px-[16px] text-center text-[17px] text-on-primary"
      style={{ bottom: "calc(var(--safe-bottom) + 96px)" }}
      data-testid="task-toast"
    >
      {text}
    </div>
  );
}
