"use client";

/**
 * The settings switch (capture §8, 12f): a 62×30 pt track with a pill-shaped
 * white knob; blue when on, grey when off.
 */
export function Switch({ on, onChange, label, inert = false, testId }: { on: boolean; onChange?: (on: boolean) => void; label: string; inert?: boolean; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange?.(!on)}
      data-inert={inert || undefined}
      tabIndex={inert ? -1 : undefined}
      data-testid={testId}
      className={`relative h-[30px] w-[62px] shrink-0 rounded-full transition-colors duration-150 ${on ? "bg-primary" : "bg-[var(--switch-off-track)]"}`}
    >
      <span className={`absolute top-[2px] h-[26px] w-[36px] rounded-full bg-surface transition-[left] duration-150 ${on ? "left-[24px]" : "left-[2px] shadow-[0_0_0_1px_var(--divider)]"}`} />
    </button>
  );
}
