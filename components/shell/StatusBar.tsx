/**
 * The iOS status bar, drawn ONLY inside the desktop phone frame
 * (device-frame.css hides it on real phones, which draw their own).
 * Apple's conventional 9:41; glyphs traced to match the capture (§2).
 */
export function StatusBar() {
  return (
    <div className="frame-status-bar items-end justify-between px-[34px] pb-[13px] text-text-primary" aria-hidden="true">
      <span className="text-[17px] font-semibold tracking-tight" style={{ fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif" }}>
        9:41
      </span>
      <span className="flex items-center gap-[6px]">
        <svg width="19" height="12" viewBox="0 0 19 12" fill="currentColor">
          <rect x="0" y="8" width="3.2" height="4" rx="0.8" />
          <rect x="5.2" y="5.5" width="3.2" height="6.5" rx="0.8" />
          <rect x="10.4" y="3" width="3.2" height="9" rx="0.8" />
          <rect x="15.6" y="0" width="3.2" height="12" rx="0.8" />
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
          <path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.2C13.9 1.6 11.3.6 8.5.6S3.1 1.6 1 3.6l1.2 1.2C3.9 3.2 6.1 2.3 8.5 2.3Zm0 3.3c1.5 0 2.9.6 4 1.6l1.2-1.2c-1.4-1.3-3.2-2.1-5.2-2.1s-3.8.8-5.2 2.1l1.2 1.2c1.1-1 2.5-1.6 4-1.6Zm0 3.3c.6 0 1.2.2 1.6.6L8.5 11.1 6.9 9.5c.4-.4 1-.6 1.6-.6Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="currentColor" opacity="0.35" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="currentColor" opacity="0.4" />
        </svg>
      </span>
    </div>
  );
}
