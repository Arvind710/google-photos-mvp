"use client";

import { useEffect } from "react";

/**
 * A photo that fails to load is repainted grey (`edgecase.md` §9, §11),
 * carried over from the Myntra MVP.
 *
 * `app/globals.css` gives every `img` the grey background already, but Chrome
 * still stamps its broken-image mark in the corner and no selector can reach a
 * broken image. Setting CSS `content` replaces the element's content outright,
 * so the mark has nothing left to draw.
 *
 * One capture-phase listener on the document (image `error` doesn't bubble),
 * plus one sweep on mount for anything that failed before hydration. A
 * fallback a call site has to remember is a fallback the next one forgets.
 */
const GREY = "linear-gradient(var(--image-placeholder), var(--image-placeholder))";

function repaint(image: HTMLImageElement) {
  image.style.content = GREY;
}

export function ImageFallback() {
  useEffect(() => {
    const onError = (event: Event) => {
      if (event.target instanceof HTMLImageElement) repaint(event.target);
    };
    document.addEventListener("error", onError, true);
    for (const image of document.querySelectorAll("img")) {
      if (image.complete && image.naturalWidth === 0) repaint(image);
    }
    return () => document.removeEventListener("error", onError, true);
  }, []);

  return null;
}
