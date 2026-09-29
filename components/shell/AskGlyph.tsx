/**
 * The Ask / Gemini search glyph: a magnifier with a four-point sparkle
 * (capture §3, §5). Not in Material Symbols, so drawn here to match the capture.
 */
export function AskGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="10.5" r="5.8" stroke="currentColor" strokeWidth="1.9" />
      <path d="M13.8 14.8 19 20" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M17.6 1.8c.25 1.9 1.35 3 3.2 3.25-1.85.25-2.95 1.35-3.2 3.25-.25-1.9-1.35-3-3.2-3.25 1.85-.25 2.95-1.35 3.2-3.25Z" fill="currentColor" />
    </svg>
  );
}
