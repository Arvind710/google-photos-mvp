import { useId, type ReactNode } from "react";

/**
 * The AI mark (P7, PM: Pinpoint must read as AI-powered): the four-point
 * sparkle from the search button's glyph, filled with Google's AI gradient.
 */
export function AiSparkle({ size = 16, className = "" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--ai-blue)" />
          <stop offset="0.55" stopColor="var(--ai-purple)" />
          <stop offset="1" stopColor="var(--ai-pink)" />
        </linearGradient>
      </defs>
      <path d="M12 1.5c.55 5.3 3.3 8.3 9 9-5.7.7-8.45 3.7-9 9-.55-5.3-3.3-8.3-9-9 5.7-.7 8.45-3.7 9-9Z" fill={`url(#${id})`} />
    </svg>
  );
}

/** "✦ AI …": a small gradient label that says a line comes from the AI. */
export function AiLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[4px] text-[13px] font-medium leading-[18px] ${className}`} data-ai-label>
      <AiSparkle size={14} />
      <span className="ai-text">{children}</span>
    </span>
  );
}
