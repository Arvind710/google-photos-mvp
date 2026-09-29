import type { ReactNode } from "react";

/**
 * The circular glass buttons of the 2025–26 design (capture §2): 40 pt on the
 * Photos header, 44 pt in search and viewer headers. `inert` renders a control
 * the prototype doesn't build: visible, never tappable (architecture §5).
 */
export function RoundButton({
  label,
  children,
  onClick,
  size = 44,
  inert = false,
  className = "",
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  size?: number;
  inert?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      data-inert={inert || undefined}
      tabIndex={inert ? -1 : undefined}
      className={`glass relative grid shrink-0 place-items-center rounded-full text-text-primary ${className}`}
      style={{ width: size, height: size }}
    >
      {children}
    </button>
  );
}
