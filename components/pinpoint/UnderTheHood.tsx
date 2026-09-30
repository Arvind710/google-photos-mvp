"use client";

import { useMemo, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { COPY } from "@/lib/copy";
import { toAskSentence, toRegularQuery } from "@/lib/engine/compile";
import { candidates } from "@/lib/engine/match";
import { valueKey } from "@/lib/engine/index";
import type { Value } from "@/lib/engine/types";
import { library, pl } from "@/lib/library";
import { useBackToClose } from "@/lib/useBackToClose";
import { lastStatus } from "@/lib/parse/client";
import type { PP } from "./usePinpoint";


const show = (v: Value) => (typeof v === "string" ? v : valueKey(v));
const n3 = (x: number) => x.toFixed(3);

/**
 * Under the hood (spec §9.10), explore mode only: the AI's working, for
 * evaluators. Everything shown is read from the same engine result the
 * screen renders; nothing here is computed differently.
 */
export function UnderTheHood({ pp, onClose }: { pp: PP; onClose: () => void }) {
  const close = useBackToClose(true, onClose, "hood");
  const { derived, result } = pp;
  const terms = derived.terms;
  const opts = { escalated: derived.escalated };
  const sure = terms.filter((t) => t.certainty === "sure");
  const K = useMemo(
    () => sure.map((t) => ({ t, K: candidates(terms.filter((x) => x.id !== t.id), pl, opts).length })),
    [terms], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const regular = toRegularQuery(terms);
  const ask = terms.length ? toAskSentence(terms, library.vocab.cities) : "—";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[var(--scrim)]" role="dialog" aria-label={COPY["hood.button"]} data-testid="under-the-hood" onClick={close}>
      <div className="h-full w-[90%] overflow-y-auto bg-surface px-[16px] pb-[40px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-[8px]">
          <h2 className="text-[22px] text-text-primary">{COPY["hood.button"]}</h2>
          <button type="button" aria-label="Close" onClick={close} className="glass grid h-[40px] w-[40px] place-items-center rounded-full text-text-primary">
            <CloseIcon size={22} />
          </button>
        </div>

        <Section title="1 · Parser">
          <p data-testid="hood-parser">{parserLine(pp)}</p>
          <Table
            head={["facet", "values", "certainty", "origin", "label"]}
            rows={terms.map((t) => [t.facet, t.values.map(show).join(" | "), t.certainty, t.origin, t.label])}
          />
          {derived.ignored.length > 0 && <p className="mt-[6px]">Ignored: {derived.ignored.join(", ")}</p>}
        </Section>

        <Section title="2 · Counts">
          <p>N = {result.N}</p>
          <Table head={["without", "K"]} rows={K.map(({ t, K }) => [t.label, String(K)])} />
        </Section>

        <Section title="3 · State">
          <p data-testid="hood-state">{result.state}</p>
        </Section>

        <Section title="4 · Hint scoring">
          {result.hints ? (
            <Table
              head={["facet", "label", "c", "p", "info", "w", "fit", "score", "shown"]}
              rows={result.hints.table.map((c) => [c.facet, c.label, String(c.c), n3(c.p), n3(c.info), String(c.weight), String(c.fit), n3(c.score), c.shown ? "✓" : ""])}
            />
          ) : (
            <p>Only when too broad.</p>
          )}
        </Section>

        <Section title="5 · Check / Rescue">
          {result.check && (
            <p>
              Check “{result.check.term.label}”: {result.check.siblings.map((s) => `${s.label} · ${s.count}`).join(", ")}
            </p>
          )}
          {result.rescue?.kind === "culprit" && (
            <>
              <p>
                Culprit “{result.rescue.term.label}” (K = {result.rescue.K}){result.rescue.timePhrase ? `, time phrase “${result.rescue.timePhrase.replace(/^ — /, "")}”` : ", no time phrase"}
              </p>
              <Table head={["without", "K"]} rows={result.rescue.table.map((r) => [r.label, String(r.K)])} />
            </>
          )}
          {result.rescue?.kind === "single" && <p>Single detail “{result.rescue.term.label}”: {result.rescue.suggestions.map((s) => `${s.label} · ${s.count}`).join(", ") || "no suggestions"}</p>}
          {result.rescue?.kind === "fewer" && <p>No single detail explains the zero.</p>}
          {!result.check && !result.rescue && <p>Nothing to check or rescue.</p>}
        </Section>

        <Section title="6 · How this runs in each search">
          <p className="font-medium text-text-primary">Regular search</p>
          <p data-testid="hood-regular">{regular.query || "—"}</p>
          {regular.soft.length > 0 && (
            <p>
              soft: {regular.soft.join(", ")} — {COPY["hood.softNote"]}
            </p>
          )}
          <p className="mt-[8px] font-medium text-text-primary">Ask Photos</p>
          <p data-testid="hood-ask">{ask}</p>
        </Section>
      </div>
    </div>
  );
}

/** Parser status (spec §9.10.1): the AI's model and time if its reading is applied, else why not. */
function parserLine(pp: PP): string {
  const ai = pp.compose.ai;
  if (ai && ai.text.trim() === pp.compose.rawText.trim()) return `AI (${ai.model}, ${ai.ms} ms) + local`;
  if (lastStatus.status === "off") return "Local parser · AI parser off";
  if (lastStatus.status === "failed") return "AI failed → local";
  return "Local parser (the AI is asked only when a word is left over or the text is long)";
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-divider/70 py-[12px] text-[14px] leading-[20px] text-text-secondary">
      <h3 className="pb-[6px] text-[15px] font-medium text-text-primary">{title}</h3>
      {children}
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  if (!rows.length) return null;
  return (
    <div className="no-scrollbar mt-[6px] overflow-x-auto">
      <table className="text-[12px] leading-[17px]">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="pr-[10px] text-left font-medium text-text-primary">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j} className="whitespace-nowrap pr-[10px] align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

