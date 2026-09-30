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
 * `console.warn`, not `console.error`: the route crawl fails a page on console
 * errors (`evals.md` §7.3), and a handled failure that renders correctly is not
 * what that check exists to catch. `evals.md` §7.4 injects a throw and asserts
 * exactly this.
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
