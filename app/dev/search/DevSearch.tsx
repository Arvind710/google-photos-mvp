"use client";

import { useMemo, useState } from "react";
import libraryJson from "@/data/library.json";
import { prepareLibrary } from "@/lib/engine/index";
import { resolveQuery, runSearch } from "@/lib/engine/search";
import { checkLine, countPlain, ignoredLine, rescueLine, statusLine } from "@/lib/engine/describe";
import type { Library } from "@/lib/engine/types";

/**
 * TEMPORARY dev view for eval E2's browser check: type a query and see exactly
 * what the engine says, in both versions. The spec's explore examples are one
 * tap away. Everything runs in the browser, synchronously (architecture P2).
 */
const pl = prepareLibrary(libraryJson as unknown as Library);
const EXAMPLES = ["cake", "goa sunset 2022", "whiteboard", "rohan wedding sangeet dance", "ac repair bill march", "manali snow december 2022"];

export function DevSearch() {
  const [text, setText] = useState("");
  const out = useMemo(() => {
    const q = resolveQuery(text, pl);
    const today = runSearch(q.terms, pl, { hasText: text.trim().length > 0 });
    const pin = runSearch(q.terms, pl, { hasText: text.trim().length > 0, pinpoint: true });
    return { q, today, pin };
  }, [text]);
  const { q, today, pin } = out;

  return (
    <main className="flex-1 bg-surface p-4 text-text-primary">
      <p className="text-base font-bold">Engine · dev view</p>
      <input
        data-testid="dev-query"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type what you remember…"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        className="mt-3 w-full rounded-full border border-outline px-4 py-3 text-base"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <button key={e} type="button" onClick={() => setText(e)} className="rounded-full border border-outline-variant px-3 py-1 text-xs">
            {e}
          </button>
        ))}
      </div>

      <section className="mt-4 space-y-2 text-sm" data-testid="dev-output">
        <p><b>Read as:</b> {q.terms.map((t) => `${t.facet}:${t.label}${t.certainty === "maybe" ? " (maybe)" : ""}`).join(" · ") || "—"}</p>
        <p><b>Today&apos;s search:</b> {countPlain(today.N)}</p>
        <p data-testid="dev-status"><b>Pinpoint:</b> {statusLine(pin.state, pin.N)}</p>
        {ignoredLine(q.ignored) && <p>{ignoredLine(q.ignored)}</p>}
        {pin.hints && (
          <p data-testid="dev-hints">
            <b>Remember any of these?</b> {pin.hints.shown.map((h) => `${h.label} · ${h.c}`).join(" | ") || "More details only"}
          </p>
        )}
        {pin.check && <p data-testid="dev-check">{checkLine(pin.check)}</p>}
        {pin.rescue && <p data-testid="dev-rescue">{rescueLine(pin.rescue)}{pin.rescue.kind === "culprit" && ` [${pin.rescue.actions.join(" / ")}]`}</p>}
        <p className="text-xs text-text-muted">computed in this browser, synchronously</p>
      </section>

      <div className="mt-3 grid grid-cols-4 gap-0.5">
        {pin.results.slice(0, 24).map((it) => (
          // eslint-disable-next-line @next/next/no-img-element -- static pre-sized thumbnails, no optimiser (architecture §3)
          <img key={it.id} src={it.thumb} alt={it.caption} className="aspect-square w-full object-cover" />
        ))}
      </div>
    </main>
  );
}
