"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ClearIcon, SearchIcon } from "@/components/icons";
import { AskGlyph } from "@/components/shell/AskGlyph";
import { CHIP_PAUSE_MS, AI_MAX_CHARS } from "@/lib/engine/constants";
import type { Term } from "@/lib/engine/types";
import { pl } from "@/lib/library";
import { derive } from "@/lib/parse/compose";
import { PRE_HEDGES } from "@/lib/engine/parseLocal";
import { Chip, ChipPopover } from "./Chip";
import type { PP } from "./usePinpoint";


/**
 * The token input (spec §9.1, edgecase D13): a one-line field showing what
 * was typed as chips, then the caret.
 *
 * Chips are a RENDERING of a re-parse of everything typed (`rawText`), never a
 * one-way conversion. The text is split at `committed`: everything before it
 * is drawn as chips (and words that found nothing, as plain text), everything
 * after it is still in the text box. Text is committed on a space, or after a
 * 700 ms pause on a recognised word. So "rohan " shows a person chip, and when
 * "wedding " follows, the re-parse turns it into "Rohan's wedding".
 *
 * The count and the panel always use the whole text, so the numbers are true
 * of everything typed so far, including the word in progress.
 */
export function TokenInput({
  pp,
  onSubmit,
  autoFocus = false,
  fewer = false,
  wrap = false,
  ask,
  className = "",
}: {
  pp: PP;
  onSubmit: () => void;
  autoFocus?: boolean;
  /** Rescue found no single culprit: every chip gets a visible ✕ (spec §9.7.7). */
  fewer?: boolean;
  /** Compose: the bar grows onto more lines so every chip stays readable. Results: one line (D26's layout). */
  wrap?: boolean;
  /** This bar is Ask mode's bottom pill: its words and the sparkle magnifier (edgecase §10A.4). */
  ask?: "sheet" | "results";
  className?: string;
}) {
  const placeholder = ask === "sheet" ? "Search or ask" : ask === "results" ? "Search or follow up" : "Search your photos";
  const { compose, derived, actions } = pp;
  const raw = compose.rawText;
  const [committed, setCommitted] = useState(raw.length);
  // The text this input last wrote. Any other change (an example, a face, Undo,
  // Clear, a version switch) arrives whole, so it's all shown as chips.
  const [mine, setMine] = useState(raw);
  if (raw !== mine) {
    setMine(raw);
    setCommitted(raw.length);
  }
  const [selected, setSelected] = useState<string | null>(null);
  const [popover, setPopover] = useState<{ term: Term; anchor: HTMLElement } | null>(null);
  const composing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  const at = Math.min(committed, raw.length);
  const tail = raw.slice(at);

  const write = (next: string, commitAll: boolean) => {
    setMine(next);
    actions.setText(next);
    if (commitAll) setCommitted(next.length);
    setSelected(null);
    setPopover(null);
  };

  // A pause on a recognised word turns it into a chip (spec §9.1).
  useEffect(() => {
    if (!tail.trim() || !derived.typed.some((t) => t.end > at)) return;
    const timer = setTimeout(() => write(raw.endsWith(" ") ? raw : `${raw} `, true), CHIP_PAUSE_MS);
    return () => clearTimeout(timer);
  });

  // One-line mode: while typing, or when a chip is added, keep the end in view;
  // otherwise show the first chips. A soft fade marks whichever edge has more.
  const added = compose.added.length;
  const lastAdded = useRef(added);
  useEffect(() => {
    const el = strip.current;
    if (!el || wrap) return;
    if (document.activeElement === input.current || added > lastAdded.current) el.scrollLeft = el.scrollWidth;
    lastAdded.current = added;
    fadeEdges(el);
  }, [raw, added, wrap]);

  // What's drawn before the caret: the committed text, parsed on its own, so a
  // chip doesn't change under the word still being typed.
  const shown = useMemo(() => derive({ ...compose, rawText: raw.slice(0, at) }, pl), [compose, raw, at]);
  const items = useMemo(() => {
    const ignored = new Set(shown.ignored);
    const found = shown.unmatchedSpans.filter((u) => ignored.has(u.word));
    const list: Item[] = [
      ...shown.typed.map((t) => ({ kind: "chip" as const, term: t.term, start: t.start })),
      ...found.map((u) => ({ kind: "word" as const, text: raw.slice(u.start, u.end), start: u.start })),
    ];
    // Ask mode keeps the sentence (edgecase §10A.4): the words between chips ("Goa in December")
    // stay as text; hedge words don't, since the dashed "~" chip already says them.
    if (ask) {
      // Removed chips' words are gone from the sentence too.
      const gone = shown.edited.filter((e) => e.text === null).map((e) => [e.start, e.end]);
      const covered = [...shown.typed.map((t) => [t.start, t.end]), ...found.map((u) => [u.start, u.end]), ...gone].sort((a, b) => a[0] - b[0]);
      let from = 0;
      for (const [start, end] of [...covered, [at, at]]) {
        if (start > from) {
          const text = sentenceWords(raw.slice(from, start));
          if (text) list.push({ kind: "text", text, start: from });
        }
        from = Math.max(from, end);
      }
    }
    list.sort((a, b) => a.start - b.start);
    const typedIds = new Set(shown.typed.map((t) => t.term.id));
    for (const term of shown.terms) if (!typedIds.has(term.id)) list.push({ kind: "chip", term, start: Infinity });
    return list;
  }, [shown, raw, ask, at]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Backspace" || tail.length > 0) {
      if (e.key !== "Enter") setSelected(null);
      return;
    }
    e.preventDefault();
    const chip = selected ? items.find((i) => i.kind === "chip" && i.term.id === selected) : null;
    if (chip && chip.kind === "chip") {
      // Second Backspace: remove the selected chip (Undo is offered).
      actions.remove(chip.term);
      setSelected(null);
      return;
    }
    const last = items[items.length - 1];
    if (!last) {
      setCommitted(0); // only hedges or stopwords before the caret: give the text back
    } else if (last.kind === "chip") {
      setSelected(last.term.id); // first Backspace selects the last chip
    } else {
      setCommitted(last.start); // a word that found nothing goes back into the box to be edited
    }
  };

  const pick = (term: Term, choice: "sure" | "maybe" | "remove") => {
    setPopover(null);
    if (choice === "remove") actions.remove(term);
    else if (choice !== term.certainty) actions.setCertainty(term, choice);
  };

  const empty = items.length === 0 && !tail;
  return (
    <form
      role="search"
      className={`glass flex min-w-0 items-center gap-[8px] pl-[14px] pr-[8px] ${wrap ? "min-h-[48px] rounded-[24px] py-[4px]" : "h-[48px] rounded-full"} ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        write(raw, true);
        input.current?.blur();
        onSubmit();
      }}
      data-testid="token-input"
      // A press on a chip or Clear keeps the text box focused. If it took focus, the wrapping bar
      // would drop its caret line and shrink mid-tap (anchored at the bottom in Ask mode, so
      // everything in it moves down) and the tap would miss (the P6 lost-tap bug, in the bar).
      onMouseDown={(e) => e.target !== input.current && e.preventDefault()}
    >
      {ask ? (
        <span className="shrink-0 text-text-primary" data-glyph="ask">
          <AskGlyph size={24} />
        </span>
      ) : (
        (wrap || items.length === 0) && (
          <span className="shrink-0 text-text-primary" data-glyph="search">
            <SearchIcon size={24} />
          </span>
        )
      )}
      <div
        ref={strip}
        className={`no-scrollbar flex min-w-0 flex-1 items-center gap-[5px] ${wrap ? "flex-wrap" : "overflow-x-auto"}`}
        onClick={() => input.current?.focus()}
        onScroll={(e) => fadeEdges(e.currentTarget)}
      >
        {items.map((it) =>
          it.kind === "chip" ? (
            <Chip
              key={`${it.term.id}@${it.start}`}
              term={it.term}
              selected={selected === it.term.id}
              onTap={(anchor) => setPopover({ term: it.term, anchor })}
              onRemove={fewer ? () => actions.remove(it.term) : undefined}
            />
          ) : it.kind === "word" ? (
            <span key={`w${it.start}`} className="shrink-0 whitespace-nowrap text-[17px] text-text-secondary" data-ignored>
              {it.text}
            </span>
          ) : (
            <span key={`t${it.start}`} className="shrink-0 whitespace-nowrap text-[17px] text-text-primary" data-sentence>
              {it.text}
            </span>
          ),
        )}
        <input
          ref={input}
          value={tail}
          onChange={(e) => {
            const v = e.target.value;
            write(raw.slice(0, at) + v, /\s$/.test(v) && !composing.current);
          }}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => (composing.current = false)}
          onKeyDown={onKeyDown}
          placeholder={empty ? placeholder : ""}
          aria-label={placeholder}
          maxLength={Math.max(0, AI_MAX_CHARS - at)}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          className={`h-[40px] flex-1 bg-transparent ${empty ? "min-w-[120px]" : wrap ? "min-w-[8px] focus:min-w-[80px]" : "min-w-[12px] focus:min-w-[96px]"} text-[17px] text-text-primary outline-none placeholder:text-text-placeholder`}
          data-testid="search-input"
        />
      </div>
      {!empty && (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => {
            actions.clear();
            setCommitted(0);
            input.current?.focus();
          }}
          className="shrink-0 text-text-primary"
        >
          <ClearIcon size={22} />
        </button>
      )}
      {popover && <ChipPopover term={popover.term} anchor={popover.anchor} onPick={(c) => pick(popover.term, c)} onClose={() => setPopover(null)} />}
    </form>
  );
}

type Item = { kind: "chip"; term: Term; start: number } | { kind: "word" | "text"; text: string; start: number };

/** The words between chips, as typed, without hedges ("maybe", "i think", "?", "~") or stray punctuation. */
function sentenceWords(gap: string): string {
  const words = gap.trim().split(/\s+/).filter(Boolean);
  const kept = words.filter((w, i) => {
    const t = w.toLowerCase().replace(/[^\p{L}\p{N}?~]/gu, "");
    if (!t || t === "?" || t === "~" || PRE_HEDGES.has(t)) return false;
    if (t === "i" && words[i + 1]?.toLowerCase() === "think") return false;
    if (t === "think" && words[i - 1]?.toLowerCase() === "i") return false;
    return true;
  });
  return kept.join(" ");
}

/** Fade the edge(s) of the one-line chip strip that have more chips beyond them. */
function fadeEdges(el: HTMLElement) {
  const left = el.scrollLeft > 0;
  const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
  el.style.maskImage = left || right ? `linear-gradient(to right, ${left ? "transparent, black 18px" : "black"}, ${right ? "black calc(100% - 18px), transparent" : "black"})` : "";
}
