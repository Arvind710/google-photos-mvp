"use client";

import { Component, type ReactNode } from "react";

/**
 * Pinpoint fails as **absence** (`architectureplan.md` §7, `edgecase.md` E6),
 * the pattern carried over from the Myntra MVP.
 *
 * If anything under here throws, what is left on screen is plain Google Photos
 * search, not a broken card or an error message. A defect in the room degrades
 * to today's search rather than to a bug in front of the people being pitched.
 *
 * This boundary logs a `console.warn`. In production, Next's App Router ALSO
 * logs a `console.error` for any error an explicit boundary catches, and that
 * can't be turned off, so a genuine render defect here still shows one
 * console error while degrading correctly. That's why the injected faults of
 * `evals.md` §7.4 are caught earlier, in `usePinpoint` (one warning, no error),
 * and this boundary is only the backstop for real defects.
 */
export class FeatureBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("[pinpoint] the feature declined to render", error);
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
