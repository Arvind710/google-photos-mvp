import type { ReactNode } from "react";
import { QrHandoff } from "./QrHandoff";

/**
 * Desktop framing (`architectureplan.md` §14.3), carried over from the Myntra MVP.
 *
 * Under 640px the app is full-bleed: it *is* the phone. At 640px and above it
 * becomes a 402×874 frame (iPhone 17, D29) on a neutral ground, so a laptop on a projector shows
 * a phone rather than a stretched web page.
 *
 * Rotation is refused rather than reflowed (`edgecase.md` §9). Google Photos'
 * grid is a portrait layout, and a web page cannot lock orientation the way a
 * native app can, so the honest equivalent is to say so. The prompt is scoped
 * to phones held sideways only — see the media query in device-frame.css.
 *
 * The ground also carries the QR handoff at ≥640px, for the reader who opens
 * the link on a desktop with nobody beside them to say "this is a phone app".
 */
export function DeviceFrame({ children }: { children: ReactNode }) {
  return (
    <div className="device-ground">
      <div className="device-frame" data-testid="device-frame">
        <div className="device-viewport">{children}</div>
      </div>
      <QrHandoff />
      <div className="rotate-prompt" data-testid="rotate-prompt">
        <RotateIcon />
        <p className="rotate-prompt-title">Rotate your device</p>
        <p className="rotate-prompt-body">Google Photos is designed for portrait here.</p>
      </div>
    </div>
  );
}

function RotateIcon() {
  return (
    <svg
      className="rotate-prompt-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M12 18h.01" />
      <path d="M3.5 9.5a9 9 0 0 1 2.2-3.6" />
      <path d="M20.5 14.5a9 9 0 0 1-2.2 3.6" />
    </svg>
  );
}
