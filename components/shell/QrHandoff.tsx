"use client";

import { useState } from "react";
import { QR_PATH, QR_URL, QR_VIEWBOX } from "./qr-code";

/**
 * The QR beside the frame (`architectureplan.md` §14.3), carried over from the
 * Myntra MVP, where it was settled at P7.
 *
 * It exists for the reader nobody is standing next to: the link travels in a
 * deck and somebody opens it on a monitor. A phone app judged inside a 390px
 * frame on a desktop is judged in the wrong medium; the code is the bridge.
 *
 * - **Closed by default**, as a labelled pill. A bare QR tells the room to take
 *   their phones out mid-demo; a pill is discoverable without instructing.
 * - **Small** (148px): sized for one person at a monitor, not a room.
 * - **Never under 640px**: offering to open a link on a phone, on that phone,
 *   is the kind of detail people notice.
 */
export function QrHandoff() {
  const [open, setOpen] = useState(false);
  const label = QR_URL.replace(/^https:\/\//, "");

  return (
    <div className="qr-handoff" data-testid="qr-handoff">
      <button
        type="button"
        className="qr-toggle"
        data-testid="qr-toggle"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <QrGlyph />
        <span>{open ? "Hide" : "Open on your phone"}</span>
      </button>

      {open && (
        <div className="qr-card" data-testid="qr-card">
          <svg
            className="qr-code"
            viewBox={QR_VIEWBOX}
            role="img"
            aria-label={`QR code for ${label}`}
            data-testid="qr-code"
          >
            <path d={QR_PATH} fill="currentColor" shapeRendering="crispEdges" />
          </svg>
          <p className="qr-url">{label}</p>
        </div>
      )}
    </div>
  );
}

function QrGlyph() {
  return (
    <svg
      className="qr-glyph"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM19 19h2v2h-2zM14 21h1M21 14h.01" />
    </svg>
  );
}
