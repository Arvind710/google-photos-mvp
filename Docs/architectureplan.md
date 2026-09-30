# architectureplan.md: Pinpoint

Document 1 of 4. Precedes `edgecase.md` → `evals.md` → `implementationplan.md`.
Sources: `Docs/10_pinpoint_prototype_spec.md` (the spec), `Docs/analysis.md` (the research), the segmentation decision tree, and the Sept Problem brief. The model is the Myntra "Feels Like" MVP (`~/Downloads/Myntra Project MVP`).

**How this relates to the spec.** For numbers (thresholds, weights, scores, counts, the shot plan, copy), the spec is normative, and this document doesn't restate them. It points to the spec section instead. Where this document **changes** the spec, it says so, and every change is collected in §20. Where the two disagree and §20 doesn't list the change, the spec wins and the disagreement is a bug in this document.

---

## 1. What is being built

A **deployed, publicly reachable, fully interactive clone of the Google Photos iOS app**, holding one fictional user's library (Riya Sharma: about 460 photos, documents and screenshots, 2019–2025). It contains **one new capability, Pinpoint**, which lives inside the Search tab's search bar.

It is shown to Google Photos executives on a phone and projected from a laptop. It is also given to at least 3 Assisted Typers as a timed retrieval test (Part 6 of the brief).

**One line:** Pinpoint helps people who only partly remember a photo turn what they do remember into a first search that finds it.

**Not a product:**
- no real Google account, no uploads, no real photo library, no login;
- no machine-learned ranking;
- the only server code is two small API routes: the AI parser, and log forwarding.

### 1.1 The argument the artefact has to make

> *Search already understands what is in the photo. It doesn't help people say what they remember.*

Both versions in the artefact understand every word **perfectly**: they share the parser and the engine. So when Today's search fails, it's because the query was wrong, not because the search misunderstood it. This is the segmentation's own premise ("assuming search's query interpretation and matching are highly accurate"), turned into architecture (P4).

### 1.2 What Pinpoint does (the spec's §2 in one table)

| Search state | When | Pinpoint's response | Hypothesis it answers |
|---|---|---|---|
| Typing | Always | Words become **chips**, each *sure* or *maybe*; a **live count** measured against one screen (24) | H7: the miss teaches before it happens |
| **Too broad** | N > 24 | **"Remember any of these?"**: up to 4 stand-out hints from *this* library, plus a **More details** sheet | H5: generic word → distinctive detail |
| **Fits** | 1 ≤ N ≤ 24 | If a guess-prone detail was typed: **"Not sure about '{term}'? Also: …"** | H2: recognition corrects the guess |
| **Zero** | N = 0 | **Rescue**: "Without '2022', there are 6 photos — all from Dec 2021." [Make it a maybe] [Remove it] | H2 + H7: names the wrong detail and fixes it in one tap |
| Easy search | Fits, nothing guess-prone | Only the count. **Nothing else appears.** | Guardrail: no extra effort |

**Where the intelligence is** (spec §1):
1. **Understand the typed memory:** local parser plus the OpenAI parser, including hedges and Hinglish.
2. **Know the library:** information-theoretic hint scoring over the candidate set.
3. **Diagnose the miss:** leave-one-out counts per chip, and a choice of culprit by facet priority.

---

## 2. Architectural principles

Seven rules. Where a later decision looks arbitrary, it is one of these being applied.

| # | Principle | Consequence |
|---|---|---|
| **P1** | **Fidelity is the primary success criterion for the shell** | The audience uses Google Photos every day. If the chrome looks off, they audit the mock instead of judging the idea. Every shell value comes from `reference-capture.md`, never from memory. |
| **P2** | **Deterministic under an unrehearsed tap** | No network on the critical path, no spinner on the demo path, no dead routes. The engine is synchronous and pure. The AI only adds to the local result and is never waited on longer than the budget in §8. |
| **P3** | **Computed, never authored** | Every count, hint, sibling, culprit and sentence is derived from the library at runtime. Nothing is special-cased per demo query. An executive's own query gets the same treatment as a rehearsed one. |
| **P4** | **Equal interpretation** | Both versions use the same parser pipeline, engine, library and ordering. The only difference is Pinpoint's UI. Criterion 10 (same query, identical results) is enforced by a test. |
| **P5** | **Never block, never add effort** | The user can always search with what they typed. Suggestions are optional. When the search fits and nothing is guess-prone, Pinpoint adds nothing but the count. |
| **P6** | **The library is honest data** | It's generated from an authored shot plan. The AI only accepts or rejects stock photos and never writes the tags that searches run on. Targets and tasks are fixed; when a validation fails, look-alikes are added (spec §6.5 rule). |
| **P7** | **The simplest thing that holds** | One Next.js project, one deploy. No database, auth, state library, component library, image-optimisation service or runtime fetch of assets. Where a spec feature can be simplified without touching the demo or the test's validity, it is, and it's logged. |

---

## 3. Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16 (App Router), React 19, TypeScript strict** | The same stack as Myntra. Pages and the two API routes live in one project with one deploy. The Myntra tooling carries over. |
| Styling | **Tailwind CSS v4** plus one token file, `app/tokens.css` | Every colour, radius and type size goes through it. Fidelity corrections are made in one file. |
| Icons | **Material Symbols (Rounded), inlined as SVG path components** in `components/icons.tsx` | The glyph family Google Photos actually uses. Inlined, so there's no icon-font request and no flash of missing icons. (Spec said lucide: §20.) |
| Brand assets | The Google Photos pinwheel and wordmark as local SVGs in `/public/brand/` | The PM's decision. Local, so there's no network dependency. |
| Typeface | The typeface verified from the screenshots, **self-hosted through `next/font`** | Settled in `reference-capture.md`: Google Sans family if it can be obtained from Google Fonts, otherwise the closest match (Roboto / system), logged. No runtime font fetch. |
| State | **React Context + `useReducer`** (`lib/store/`) | Small, synchronous, easy to inspect. As Myntra. |
| Engine | **Pure TypeScript** in `lib/engine/`, with no React import | Unit-testable in isolation. This is what makes `evals.md` cheap. |
| Validation | **zod** | The library schema, AI-parser output, and session-log import. |
| AI | **OpenAI** through the official `openai` SDK, **server-side only** | Runtime parsing (`/api/parse`) and a build-time photo check. The model is set by an env var (§8). |
| Build scripts | `tsx`, `sharp`, **Playwright** (rendering documents), Pexels REST | Run locally; outputs are committed. |
| Tests | **Vitest** (engine, metrics) and **Playwright** (end-to-end, device matrix) | As Myntra, including `EVAL_BASE_URL` for runs against production. |
| Hosting | **Vercel**; production deploys from `main` | A stable URL goes into the deck once. |
| Package manager | **npm** | As Myntra. (Spec said pnpm: §20.) |

**Explicitly not used:**
- Next.js `<Image>` optimisation: images are pre-sized static WebP files. Myntra's only production flakes came from its on-demand optimiser, which timed out with `net::ERR_TIMED_OUT` on a cold cache.
- Any database, analytics SDK, animation library beyond CSS transitions, UI kit (shadcn, MUI), or `localStorage`, except the task-mode log mirror and nothing else.

---

## 4. System overview

```
┌──────────────────────────────────────────────────────────────────────────┐
│ 1. SHELL           Google Photos iOS, reproduced from screenshots        │
│    Photos tab · Search tab · Collections · viewer · account sheet        │
├──────────────────────────────────────────────────────────────────────────┤
│ 2. SEARCH          one search screen, two versions (P4)                  │
│    Today's search: plain bar → results                                   │
│    Pinpoint:      token bar → status → hints | check | rescue → results  │
├──────────────────────────────────────────────────────────────────────────┤
│ 3. ENGINE          pure, synchronous, no React                           │
│    normalise ▸ parse ▸ match ▸ rank ▸ state ▸ hints ▸ check ▸ rescue ▸   │
│    compile                                                               │
├──────────────────────────────────────────────────────────────────────────┤
│ 4. LIBRARY         library.json + /public/library/{thumb,full}/          │
│    built offline from the shot plan; validated; committed                │
├──────────────────────────────────────────────────────────────────────────┤
│ 5. HARNESS         /test (task mode) · logger · /dashboard               │
├──────────────────────────────────────────────────────────────────────────┤
│ 6. SERVER          /api/parse (OpenAI) · /api/log (webhook forward)      │
└──────────────────────────────────────────────────────────────────────────┘
```

Data flows one way: **library → engine → UI**. The UI never changes the library. The engine never touches the DOM, the network or the clock. `DEMO_TODAY` is a constant.

---

## 5. Routes and surfaces

| Route | Screen | Built | Notes |
|---|---|---|---|
| `/` | **Photos tab**: the timeline | Live | Top bar (wordmark and avatar), a Memories carousel if the capture shows one, then the grid of the whole library with month and date headers, newest first, and the tab bar. Tapping a photo opens the viewer over the timeline. |
| `/search` | **Search tab** | Live | One route with three views: **landing** → **compose** → **results** (§5.1). Pinpoint lives here. |
| `/collections` | **Collections tab** | Live, shallow | Albums derived from events (trips, weddings), plus Documents and Screenshots. Tapping an album opens the same grid, filtered. Anything else is visual and non-tappable. |
| `/test?p=<n>` | **Task mode** | Live | Full spec §12 flow (§12 here). Participants see "Version 1" and "Version 2" only. |
| `/dashboard` | **Results** | Live | Client-side only; drop in session JSON files (§13). |
| `/about` | Persona, what the prototype shows, disclaimer, and dev-only target review behind `?dev=1` | Live | |
| `/credits` | Photographer and Pexels link for every stock photo | Live | |
| `/api/parse` | OpenAI parser | Server | §8 |
| `/api/log` | Forwards session logs to the webhook | Server | §12.5 |

**Overlays, which are components rather than routes,** each push a history entry so the iOS back swipe and the browser Back button close them:
- the **viewer**;
- the **account sheet**;
- the **chip popover**;
- the **More details sheet**;
- **Under the hood**.

**URL flags:**

| Flag | Effect |
|---|---|
| `?v=today` / `?v=pinpoint` | Sets the version. When the Labs toggle changes, the URL is rewritten with `router.replace`, so a **refresh keeps the version**. |
| `?explore=1` | Shows the top-bar `Today's search | Pinpoint` segmented toggle, the example-search chips (spec §11.2), and the **Under the hood** button. |
| `?hood=1` | Opens Under the hood directly. |
| `?dev=1` | Target review on `/about`. |

**Rule, carried over from Myntra: every tappable element resolves.** Anything not built renders **non-tappable**: no ripple, no pointer, no focus. That covers, for example, the account sheet's settings rows, "Create" in Collections, and sharing, editing and deleting in the viewer. There are no inert controls that look clickable.

### 5.1 The Search tab's three views

```
landing ──type/tap──▶ compose ──Enter / Show──▶ results ──tap──▶ viewer
   ▲                    │  ▲                       │
   └──── back ──────────┘  └──────── back ─────────┘
```

**Landing:** the iOS search bar (Ask-style, per the capture) and the landing sections built from Riya's library: People, Places, Things, Documents, Screenshots, and whatever else the capture shows.
- Tapping a person or place runs that search in the current version. In Today's search it types the name; in Pinpoint it adds a sure chip.

**Compose.** The bar is focused.
- **Today's search:** the plain input. If the real app shows a suggestion list while typing, it's reproduced visually and populated from the vocabulary, so the baseline looks real. Suggestions are optional to use, and H6 found that 12 of 15 Assisted Typers didn't use them. This is logged in §20.
- **Pinpoint:** the **token input** plus the **Pinpoint panel**:
  - the status line;
  - exactly one of the hints, the check row or the Rescue card;
  - the Show button.
  - The panel pushes content down and never covers it (spec §11.3).

**Results:**
- **Today's search:** the query text (editable; Enter re-runs it), `{N} results` or `No results`, and the grid.
- **Pinpoint:** the token input, still live, and the status line. Then:
  - the "Why" line;
  - a refinement row in one line (the hints, or the check row);
  - the grid.
  - With no maybe chips, the grid is grouped by month; with maybe chips, it's flat under "Best matches first".
  - **24 thumbnails must be visible without scrolling at 390×844** (spec §9.9); the header is ≤ 200 px.

**View changes** push `?view=` with shallow routing. A cold load on `?view=results` with an empty store falls back to landing. Refresh resets the search, and that's also the recovery move for anything that goes wrong.

---

## 6. Data model

Spec §7 is adopted **verbatim** in `lib/engine/types.ts`: `Facet`, `WhenValue`, `Value`, `Term`, `Item`, `Vocabulary`, `Library`, `Task`, `PathStep`.

**Two additions, both for the shell and ignored by the engine:**

```ts
// Library gets:
people: { name: string; avatar: string }[]     // one face thumbnail per person (Search landing)
albums: { id: string; title: string; cover: string; itemIds: string[] }[]  // Collections
```

**Derived at load, never stored** (spec §8.11):
- lowercase caption, things and text;
- a year-month integer and a year;
- a set of lowercased people;
- a map from item id to index.

This is built once in `lib/engine/index.ts` (`prepareLibrary(lib)`).

**The clock.** `DEMO_TODAY = '2025-07-01'` in `lib/engine/constants.ts`. `Date.now()` and `Math.random()` appear **nowhere** in `lib/engine` or `data/`; a static check enforces this, as in Myntra. All randomness in the build scripts and the test setup is seeded with `20260929`.

---

## 7. The engine (`lib/engine/`)

The pipeline is spec §8.1. There's one module per stage; each is pure and unit-tested.

| Module | Signature (shape, not final) | Spec |
|---|---|---|
| `normalise.ts` | `normalise(text) → tokens[]`, with diacritic folding and digit-group normalisation (D16) | §8.2 |
| `vocab.ts` | `buildVocab(items) → Vocabulary` (build time; the runtime reads the result), including distinctive-token place aliases (D16) | §8.3 + App. F |
| `parseLocal.ts` | `parseLocal(text, vocab) → { terms, unmatched }`, < 5 ms. Adds trailing hedges, `shayad`/`lagbhag`, hedge + alternative → maybe (D15); a guarded fuzzy typo step (D16) | §8.4, test table §16.1 |
| `match.ts` | `candidates(terms, lib) → Item[]`: sure filters plus maybe-date windows | §8.6, §8.7 |
| `rank.ts` | `rank(candidates, terms) → Item[]`: score, then `takenAt` descending, then id | §8.7, §8.9 |
| `state.ts` | `searchState(terms, text, N) → 'EMPTY' \| 'UNRECOGNISED' \| 'ZERO' \| 'FITS' \| 'TOO_BROAD'` (UNRECOGNISED = text but zero terms; `edgecase.md` §2, D14) | §9.2 |
| `hints.ts` | `hints(C, terms, lib) → { shown: Hint[], table: HintRow[] }`: p, info, fit, weight, de-duplication by identical set, ≤ 2 per facet, ≥ 2 facets; final tie-break label A–Z (D18) | §9.4 |
| `more.ts` | `moreRows(C, facet, filter) → Row[]`: rows per tab, ≤ 60, sorted | §9.5 |
| `check.ts` | `checkGuess(terms, lib) → { term, siblings[] } \| null`: guess-prone priority when > event; siblings counted with the other sure terms; only chips the user recalled (origin `typed`/`ai`) are guess-prone (D18) | §9.6 |
| `rescue.ts` | `rescue(terms, lib) → Rescue`: K_t leave-one-out, culprit by facet priority, `timePhrase` (100% / 60%), single-term suggestions (Levenshtein ≥ 0.6), escalation; the candidate set includes maybe-date terms (D19) | §9.7 |
| `compile.ts` | `toRegularQuery(terms)`, `toAskSentence(terms)`: template-built, no AI | §9.10.6, App. E `hood.askTemplate` |
| `search.ts` | `runSearch(terms, lib) → { results, N, state, hints?, check?, rescue? }`: the one façade the UI calls | — |
| `constants.ts` | `ONE_SCREEN = 24`, facet weights, priorities, debounces, `DEMO_TODAY`, seed | all |

**Why a façade.** Both versions call `runSearch()`. Today's search simply doesn't render `hints`, `check` or `rescue`. That makes P4 hold by construction: the ordering code is the same code in both.

**Free-text leftovers** (spec §8.8): an unmatched token becomes a sure `text` term **only** if at least one item matches it. Otherwise it's ignored, and Pinpoint names it in the status line. A word that describes nothing visible ("sent", "celebration") therefore can't produce zero results by itself.

**Escalation** (spec §9.7.6): a term escalated by Rescue carries `escalated: true` in the store, not in `Term`. `match` then drops its window, and `rank` scores it by closeness in time. The "Showing the closest matches in time" note renders.

**Performance** (spec §8.11): matching, ranking, hints, check and rescue together take < 30 ms for about 460 items on a mid-range phone. Rescue's leave-one-out costs |T| extra matches, and |T| is rarely above 5. The UI recomputes on a 150 ms debounce (spec §9.2).

**The engine never throws into the UI.** `runSearch` is wrapped: on an internal error it returns the plain results with no Pinpoint extras, and it warns once. The Pinpoint panel also sits inside a copy of Myntra's `FeatureBoundary` (`components/feature/ErrorBoundary.tsx`). A defect therefore degrades to **today's search**, never to a broken card.

---

## 8. Parsing: local first, AI on top

### 8.1 Layering
```
keystroke ─▶ parseLocal (sync, every change) ─▶ chips + count, immediately
          └▶ [trigger?] ─debounce 700 ms─▶ POST /api/parse ─▶ validate ─▶ merge (if still fresh)
```

**Trigger** (spec §8.5): the local parse has ≥ 1 unmatched token, **or** the text has ≥ 6 non-stopword tokens. Otherwise no call is made. Most demo queries never call the AI, which is intended.

**Freshness rule:**
- Each request carries a sequence number and a snapshot of the manual-edit counter.
- The AI result is merged only if it's the latest request **and** the user hasn't toggled, removed or added a chip since it was sent.
- The merge replaces typed-origin terms only. Chips from hints, More, Check and Rescue always stay.
- **Union merge (D17):** the AI can't delete a detail the local parser recognised; any local term the AI didn't represent is added back.
- **Late results (D17):** a response that arrives after submit is discarded, in both versions.
- AI-derived chips get origin `'ai'` and a small sparkle glyph, the treatment Google uses for AI-derived UI.

**Submit while a call is in flight:** wait at most **1,500 ms**, then continue with the local result.

**Fairness (P4).** Today's search runs the **same** pipeline on submit: local parse, plus the AI call when the trigger holds, with the same 1,500 ms cap. Both versions therefore interpret a sentence identically. That's what makes the comparison about query *formulation*.

### 8.2 `/api/parse` (a Next.js route handler on the Node runtime)
- **Input:** `{ text, demoToday, vocab }`, where `vocab` is the compact vocabulary from spec §8.5: people, places, cities, event bases and labels, sub-events, event types, things, kinds, titles, and at most 300 top words.
  - Text over 200 characters is rejected with 400.
  - The client sends the vocabulary from `library.json`. The server could hold it instead; that's a P7 call left to P5 (logged either way).
- **Model:** `process.env.PARSE_MODEL`.
  - It must be a current small, fast OpenAI model that supports **Structured Outputs** (a strict JSON schema).
  - It's chosen at P5 by a latency smoke test against the real key, with a **p95 target of ≤ 1.2 s** from India.
  - The chosen model and its measured latency are recorded in `DECISIONS.md`. No model name is hard-coded before then.
- **Prompt:** spec Appendix D.1, unchanged apart from the provider. `temperature: 0` where the model supports it.
- **Output validation:** zod. Every value MUST exist in the vocabulary or be a valid `WhenValue`. If any value is invalid, the **whole** response is rejected; it's never partially merged.
- **Limits:**
  - 2,500 ms `AbortController` timeout;
  - an in-memory LRU cache of 500 entries, keyed by normalised text (per serverless instance, best effort);
  - 60 requests per minute per IP + user-agent (best effort; raised from the spec's 30 so a room on one Wi-Fi isn't throttled, D17).
- **Failure of any kind** (timeout, error, invalid output, `PARSE_ENABLED=false`, or no `OPENAI_API_KEY`) returns `{ ok: false, reason }` with HTTP 200. The client silently keeps the local parse. Under the hood shows `AI parser off` or `AI failed → local` (acceptance criterion 13).
- **Key hygiene:** `OPENAI_API_KEY` is read only in the route handler. A build check fails if the key's prefix appears in `.next/static`.

---

## 9. Pinpoint UI (`components/pinpoint/`)

| Component | Responsibility | Spec |
|---|---|---|
| `TokenInput` | A one-line field with inline chips and the text caret. **Chips are a rendering of a re-parse of the whole typed text (`rawText`) plus span-keyed overrides, never a one-way conversion (D13)**, so `rohan ` becomes `Rohan's wedding` when "wedding" arrives. A chip appears on a space after a recognised span, after a 700 ms pause, or when an AI result merges. Backspace at an empty caret selects the last chip; a second Backspace removes it. Enter submits. ✕ clears. | §9.1 |
| `Chip` | Facet icon and label. **Sure:** solid 1 px border. **Maybe:** dashed 1.5 px border, `~` prefix, italic label, aria-label ending ", maybe". It's 32 px tall with a ≥ 44 px hit area. | §9.1, §11.1 |
| `ChipPopover` | Sure / Maybe (around) / Remove; the current option is checked; changes apply instantly. | §9.1 |
| `StatusLine` | `aria-live="polite"`: EMPTY / UNRECOGNISED / TOO_BROAD / FITS (with a check icon) / ZERO, plus the ignored-words line. | §9.3 |
| `HintRow` | "Remember any of these?", up to 4 chips reading `{icon} {label} · {c}`, and "More details". | §9.4 |
| `MoreSheet` | A bottom sheet at 85% height. Tabs: Who · When · Where · What · Words · Kind; empty tabs hidden. A filter field. Each row has a count, up to 3 thumbnails, **+** (sure) and **~** (maybe). | §9.5 |
| `CheckRow` | "Not sure about '{term}'? Also:", sibling chips, and "Make it a maybe". Hidden if no sibling has a count ≥ 1. | §9.6 |
| `RescueCard` | The lead sentence with its time phrase; [Make "{term}" a maybe] [Remove "{term}"], or [Show closest in time] when the culprit is already a maybe date (D19); the escalation note; the fallback "Try fewer details". | §9.7 |
| `ShowButton` | "Show {N} photos", "Show 1 photo", or disabled "No photos to show". **Enabled in TOO_BROAD.** | §9.8 |
| `PinpointPanel` | Lays out the status line, then **exactly one** of hint / check / rescue, then Show. | §11.3 |
| `UnderTheHood` | A right-side drawer at 90% width. Parser · counts and K_t · state · hint-score table · check/rescue working · "How this runs in each search" (the regular query and the Ask sentence from `compile.ts`). | §9.10 |
| `UndoSnackbar` | "Detail removed · Undo" for 5 s. | §9.1 |

**Look.** Chips, sheets, snackbars and buttons are drawn **in the Google Photos iOS component language** captured in `reference-capture.md`: Material 3 radii, tonal surfaces, Google blue. They should read as a feature Google shipped, not a widget bolted on (Myntra's "violet, never pink" lesson).

The spec's own palette (§11.1: `#2563EB` and so on) is **replaced** by the captured tokens (§20). Its structural rules stay:
- **don't rely on colour alone:** dashed border plus "~" for maybe, an icon plus text for every state;
- WCAG AA contrast;
- visible focus rings.

**Copy.** All user-facing strings live in `lib/copy.ts`, taken verbatim from spec Appendix E. Only the footer disclaimer is revisited for the branding change (§20). New strings are logged.

**The version switch:**
- **Labs toggle:** the account sheet (from the avatar) gets one live row, **"Pinpoint · Labs"**, with an iOS-style switch. All other rows are visual. Toggling updates the store and rewrites `?v=`.
- **Explore toggle:** a segmented `Today's search | Pinpoint` control in the top bar, **only** with `?explore=1`.
- **Default version:** **Today's search**, so the demo can show the real app first and then reveal. `?v=pinpoint` links straight to it.
- Switching versions **keeps the typed text** and re-derives the view, so the same words can be shown in both.

---

## 10. State (`lib/store/`)

```ts
interface AppState {
  version: 'today' | 'pinpoint'
  explore: boolean                       // from ?explore=1
  search: {
    view: 'landing' | 'compose' | 'results'
    rawText: string                      // everything typed; typed chips are re-parsed from it (D13)
    overrides: Record<string, 'maybe' | 'sure' | 'removed'>  // user edits keyed by span + facet/values
    added: Term[]                        // chips from hint / More / check / rescue (Pinpoint only)
    escalated: string[]                  // term ids escalated by Rescue
    parser: { status: 'local' | 'ai' | 'ai-failed' | 'off'; model?: string; ms?: number }
    manualEdits: number                  // freshness guard for AI merges
    undo?: { term: Term; index: number }
  }
  overlay: { kind: 'viewer' | 'account' | 'more' | 'hood' | 'popover'; payload?: unknown } | null
}
```

**Derived with `useMemo`, never stored:** the terms (`parseLocal(rawText)` ⊕ AI merge ⊕ overrides ⊕ `added`), and `runSearch(terms)` gives results, N, state, hints, check and rescue. The reducer only holds what the user did; the engine computes everything else. The same pattern as Myntra: "the wardrobe is a selector, not a table."

**Session-scoped, resets on load** (except `?v=`). The demo is self-healing: a refresh restores the clean state.

Task mode has **its own** provider (`lib/task/`), which wraps the same search components with `mode="task"` (target id, `onPick`, logging hooks).

---

## 11. The library

### 11.1 Content (spec §6, adopted as written)
- **Persona:** Riya Sharma, 26, Bengaluru. Timeline 8 Feb 2019 – 23 Jun 2025; **about 460 items**. People, places, events, sub-events and the event-type keywords per spec §6.2–§6.4.
- **Shot plan:** spec Appendix A. **Documents and screenshots:** spec Appendix B, fictional businesses only, each with the footer `Sample document — made for a prototype`.
- **Look-alike clusters and targets:** spec §6.5 and §6.6. Targets are **fixed**. When a check fails, look-alikes dated after the target are added (spec §6.5 rule).

### 11.2 Build pipeline (`scripts/`, run locally, outputs committed)

```
plan/shots.json ──▶ fetch-photos ──▶ vision-check ──▶ review-sheet ──▶ (PM approves)
  (App. A)          (Pexels,          (OpenAI,          (HTML contact
                    pinned in         accept/reject     sheet, targets
                    selections.json)  only)             first)
render-docs (Playwright templates, App. B) ─┐
                                            ├─▶ build-index ─▶ validate-library ─▶ validate-tasks
people-avatars (1 portrait per person) ─────┘      (seeded)        (zod + §6.5)        (§16.2)
```

| Step | Notes |
|---|---|
| `fetch-photos.ts` | Spec §6.8.2: `per_page=40`, orientation as given, up to 40 candidates per group. Accepted Pexels ids are pinned in `plan/selections.json`, so rebuilds are deterministic. `sharp` produces the full image (long side 1,080 px, WebP quality 78) and the thumbnail (256×256 centre crop, quality 70, **≤ 25 KB**). |
| `vision-check.ts` | OpenAI vision model (`VISION_MODEL` env). It answers only: does the photo match the shot description, does it include every `mustInclude`, and does it avoid everything in `avoid`? The result is **accept or reject plus a reason**, cached in `plan/vision.json`. **Tags come from the shot plan, not the model (P6).** The model's one-line caption is kept only as the item's `caption` text, reviewed on the contact sheet. |
| `review-sheet.ts` | A static HTML contact sheet: every target, then every shot group, with its tags. The PM approves or swaps images by editing `selections.json`. Nothing reaches the app unreviewed. Adapted from Myntra's `scripts/review-sheet.ts`. |
| `render-docs.ts` | Playwright renders HTML templates in `scripts/templates/`: bills, prescriptions, whiteboards, notebooks, lists, and PayQuick, ChatBox, SkyJet/RailYatra and weather screenshots. Bills, notes and whiteboards get the "photographed" treatment (a seeded ±2° rotation, a shadow, a table background). Screenshots are flat at 1,080×2,340. |
| `people-avatars.ts` | One Pexels portrait per person, used on the Search landing's People row. |
| `build-index.ts` | Seeded `takenAt` values (07:00–22:00, spread evenly per group); people subsets per the tagging rule; places, events, sub-events, kinds, text and titles. Sorted, ids `p0001…` assigned, vocabulary built. Writes `data/library.json` (≤ 400 KB gzipped). Prints cluster stats. |
| `validate-library.ts` | zod schema, the §6.5 cluster minimums, target rules, image files present, thumbnail size ≤ 25 KB, credits complete. Exits non-zero on failure. |
| `validate-tasks.ts` | Spec §16.2, run headlessly through `runSearch`. Prints the table. Exits non-zero on failure. |

**Placeholder mode** (no `PEXELS_API_KEY`): an 800×800 PNG per stock shot, with a background colour derived from the event id and the label `"{event label} · {first 3 things}"`. The app and every validation run fully in this mode, so the engine and UI never wait on photos. **Placeholders are never deployed to the demo URL after P5.**

**`vercel build` never fetches, renders or calls a model.** It runs `validate-library` and `validate-tasks` on the committed data, then `next build`.

### 11.3 Realism risks, designed in
- **Face consistency.** "Aarav" will be a different child in different stock photos.
  - Choose people-tagged shots where faces are small, turned away, or in groups.
  - The People row uses **one** avatar per person.
  - The viewer's info sheet lists names rather than face crops.
  - The PM reviews the targets on the contact sheet. Execs will look hardest at the target photos, so those get the most care.
- **Indian-specific scenes** (haldi, sangeet, pheras, rangoli, Hawa Mahal).
  - Pexels coverage is uneven, so every group has 2–3 alternate queries in the shot plan.
  - If a group still can't be filled, the PM decides. AI-generated images are a last resort, flagged on `/credits` and in `DECISIONS.md`.
- **Brands and readable text** in stock photos: the vision check's `avoid` list includes visible logos and brand names; the contact sheet is the backstop.

---

## 12. Task mode (`/test`, full spec §12–§13)

### 12.1 Flow: a single `TaskRunner` state machine
```
participant# → consent → persona intro → library tour (Continue after 30 s)
→ Block 1 [tutorial if Pinpoint] → P0 → 3 tasks → SEQ
→ Block 2 [tutorial if Pinpoint and not yet shown] → 3 tasks → C1 → SEQ
→ preference + comment → thank-you (Download results; auto-POST)
```

**One task attempt:**
1. **Memory moment:** the target photo full screen for 5 s with a countdown ring; it can't be skipped.
2. **Distraction:** three seeded two-digit additions, 20 s cap.
3. **Memory card**, then **Start searching**.
4. **Search** in the assigned version:
   - the timer shows mm:ss and ends at 180 s;
   - **Give up** enables after 30 s;
   - "What do I remember?" reopens the card.
5. **Viewer "This is it":**
   - on the target → `found` + toast;
   - on any other photo → toast `That's not the one — keep looking.`, and the attempt continues.

### 12.2 Counterbalancing
`g = p mod 4` gives the block, version and set table from spec §12.2. Within a set, the order rotates by `p mod 3`. P0 is first in Block 1; C1 is last in Block 2. This is a pure function in `lib/task/schedule.ts` and is unit-tested for all 99 participant numbers.

### 12.3 Isolation from the demo
- Task mode renders the same `SearchScreen` with `mode="task"`. There is no top-bar toggle, no Labs row and no Under the hood, and the words "Pinpoint", "Today's search" and "baseline" never appear (acceptance criterion 12).
- The library is the same one, and the shell chrome is reduced to what the task needs:
  - the search screen, starting empty;
  - the viewer;
  - the header carrying the timer and Give up.

### 12.4 Logging (`lib/task/logger.ts`)
- Every event in spec §13.2, in the spec's format: `{ t, type, data }`, with `t` measured from session start.
- Pinpoint-only events are emitted by the Pinpoint components through a context callback that is a no-op outside task mode.
- The key metrics are computed **at emit time** as well as by the dashboard: `task_end.firstTargetRank`, `firstScreenSuccess` and `msToFirstResults`. The dashboard recomputes them from raw events and flags any mismatch, which acts as a self-check.
- Events are mirrored to `localStorage` under `pinpoint:{p}:{startedAt}`. A mid-session reload offers **Resume** or **Start over**.

### 12.5 Export
- **Download results** saves `pinpoint_p{p}_{YYYYMMDD-HHmm}.json` containing `{ meta, events }`.
- **`/api/log`** POSTs the full session to `LOG_WEBHOOK_URL`:
  - the target is a Google Apps Script web app that appends one row per attempt and stores the raw JSON;
  - the script lives in `scripts/webhook/Code.gs`, with setup steps in the README;
  - the route returns 200 even when forwarding fails, and the client shows nothing either way;
  - a second POST at the end of each block limits data loss if a tester closes the tab.
- **Privacy:** no names or emails; only the optional comment is free text. The consent screen shows `consent.privacy`.

---

## 13. Dashboard (`/dashboard`, full spec §14)

- **Input:** drag and drop multiple session JSON files. Parsed client-side with zod and de-duplicated by `(participant, startedAt)`. Nothing is stored.
- **Views** (spec §14.3):
  - summary cards per version for every §14.1 metric, each showing *n*;
  - a version × task table (first-search success, found rate, median time, wrong picks);
  - a per-participant table;
  - Pinpoint diagnostics (hint use, maybe use, rescue acceptance, check use);
  - every first query typed, for quoting in the deck.
- **Charts:** plain SVG bars comparing A and B for first-search success and median time, with values written on the bars and a pattern as well as colour. They must read in the deck in greyscale; the brief flags colour-blind readers.
- **Exports:** CSV of attempts and CSV of the summary.
- **Success criteria** from spec §14.2 are shown against their targets as met / not met, with counts ("5/6"), never percentages alone.
- `lib/dashboard/metrics.ts` is pure and unit-tested on fixture sessions.

---

## 14. The fidelity layer

### 14.1 Reference capture comes first
Before any shell work, the PM supplies **iOS** screenshots, one batch per screen. `Docs/reference-capture.md` records what was **observed**:
- spacing, sizes, radii, colours (sampled from the screenshots), type sizes and weights;
- icon glyphs, copy, and section order;
- behaviour visible across frames.

**It supersedes anything reconstructed.** Like Myntra's, it's the single source for the shell.

**Screens needed**, requested at P3 in this order:
1. Photos tab: the top, and scrolled with date headers.
2. Search tab: the landing.
3. Search while typing, with suggestions.
4. Search results.
5. Search with no results.
6. The Ask Photos bar and its states.
7. The viewer, and its info sheet swiped up.
8. The account sheet.
9. Collections, and one album.
10. Any filter chips the results page shows.

### 14.2 Tokens
`app/tokens.css` is the only file with colour values. It holds:
- surface, on-surface, secondary text, outline, Google blue primary, tonal container, success, scrim;
- type scale, radii (chips, sheets, search bar), spacing.

Tailwind reads the tokens through `@theme`. It carries over Myntra's pattern, with its own values.

**Light mode only.** `color-scheme: light` is forced, so the projector, the phones and the screenshots all match. Logged in §20.

### 14.3 Desktop framing (reused from Myntra)
- Under 640 px: full-bleed; the app *is* the phone.
- At 640 px and above: a 390×844 frame on a neutral ground, with the **"Open on your phone" QR** closed by default in the top right.
- Reused from Myntra: `DeviceFrame.tsx`, `device-frame.css`, `QrHandoff.tsx`, `qr-code.ts`.
- A phone held sideways gets the rotate prompt, reworded for Google Photos.
- `viewportFit: "cover"` plus `env(safe-area-inset-*)`, so the tab bar clears the iPhone home indicator. That lesson came from Myntra P6.

---

## 15. Demo reliability (non-negotiable, P2)

- **No runtime network on the demo path.** Fonts, icons, brand SVGs, images and `library.json` are all local or built in. The only runtime call is `/api/parse`, which is optional and capped.
- **No spinners or skeletons** on the demo path. The count, hints and rescue are synchronous.
- **Thumbnails load lazily** (`loading="lazy"`, `decoding="async"`, fixed aspect boxes, so nothing shifts). The target thumbnails for every task and demo query are **preloaded** once the Search tab mounts.
- **Warm-up:** `walkthrough.md` will say to open the URL once and run the scripted queries before the room fills. This matters less than it did for Myntra, since there's no optimiser to warm.
- **No dead taps; no visible errors.** The engine degrades to today's search (§7). The image fallback is a grey tile (`ImageFallback.tsx`).
- **A refresh restores the clean state**, keeping `?v=`.
- **Offline after load:** a cold open, then airplane mode, and the whole demo path still works. The AI shows "off".

**Performance budgets** (spec §15.3):
- first load under 3 s on Fast 4G;
- JS under 250 KB gzipped, not counting the library;
- `library.json` ≤ 400 KB gzipped;
- thumbnails ≤ 25 KB;
- full-size images load only in the viewer, plus a prefetch of its neighbours.

---

## 16. Deployment and guards

```
local ─▶ git push ─▶ GitHub (private) ─▶ Vercel build (validate-library → validate-tasks → next build) ─▶ URL
                                          ├─ main   → production (the deck link, stable from P0)
                                          └─ branch → preview
```

- **Continuous from the first commit.** Every phase ends deployed, checked against its eval, checked in claude-in-chrome on production at 390×844, and tagged (`p0-scaffold` … `v1.0-demo`). `main` is always demo-able.
- **Environment variables:**

| Name | Where | Required | Default |
|---|---|---|---|
| `OPENAI_API_KEY` | server, build scripts | For the AI parser and the vision check | none (AI off) |
| `PARSE_MODEL` / `VISION_MODEL` | server / build | No | Chosen at P5, recorded in `DECISIONS.md` |
| `PARSE_ENABLED` | server | No | `true` (the kill switch) |
| `PIXABAY_API_KEY` | build scripts only | For real photos (D21: Pexels paused new keys) | none (placeholder mode) |
| `LOG_WEBHOOK_URL` | server | No | none (download only) |

- **Guards:**
  - **The GitHub repo is private.** The artefact uses Google's marks, so the code isn't redistributed. This follows Myntra's reasoning.
  - `robots.txt` disallows all crawling, and every page has `noindex, nofollow`.
  - Vercel Deployment Protection stays available if the URL needs locking down.
  - Keys never reach the client bundle; a build check enforces this.

---

## 17. Accessibility

This is about legibility on a projector and inclusion, not compliance for its own sake:
- tap targets ≥ 44 px;
- WCAG AA contrast;
- visible focus rings, with everything reachable by keyboard for driving the demo from a laptop;
- semantic headings and real alt text (captions);
- chips and hints are buttons with full aria-labels ("Add detail: Aarav's birthday, 15 photos");
- the status line is `aria-live`;
- **no meaning carried by colour alone.**

Spec §16.5 targets a Lighthouse accessibility score ≥ 90 on the Search tab.

---

## 18. Deliberately not built

- Real Google Photos integration, uploads, accounts or sign-in; any network library.
- Editing, sharing, deleting, favouriting, backup, Utilities, Sharing tab contents, Memories editing, the Print store.
- A live Ask Photos conversation. **Ask Photos is visual plus compiled:** the Ask-style bar is reproduced, and Pinpoint works inside it. Under the hood shows the chips compiled into an Ask sentence alongside the keyword query, which is H3's "works in either search". The PM decided this.
- Voice input, the camera/Lens entry point, ML ranking, dark mode, a desktop-specific layout.
- The spec's MAYs: relative dates beyond `last year / this year / last month`, desktop keyboard shortcuts, and a first-use tip on the maybe toggle. They're added only if P7 finishes early.

Where any of these is visible in the real app, the control renders but can't be tapped (§5).

---

## 19. Repository layout

```
pinpoint/
  CLAUDE.md  DECISIONS.md  README.md
  Docs/        (the spec, research, these four plans, reference-capture.md, walkthrough.md)
  app/
    tokens.css  globals.css  layout.tsx
    page.tsx                  Photos tab
    search/page.tsx           Search tab (landing | compose | results)
    collections/page.tsx
    test/page.tsx  dashboard/page.tsx  about/page.tsx  credits/page.tsx
    api/parse/route.ts  api/log/route.ts
  components/
    shell/      DeviceFrame QrHandoff TopBar TabBar AccountSheet Timeline PhotoGrid Viewer InfoSheet ImageFallback
    search/     SearchScreen SearchLanding PlainSearchBar ResultsHeader VersionToggle
    pinpoint/   TokenInput Chip ChipPopover StatusLine HintRow MoreSheet CheckRow RescueCard ShowButton PinpointPanel UnderTheHood UndoSnackbar FeatureBoundary
    task/       TaskRunner Consent Intro Tour Tutorial MemoryMoment Distraction MemoryCard Timer BlockEnd Final
    dashboard/  Dashboard Charts
    icons.tsx
  lib/
    engine/     types normalise vocab parseLocal match rank state hints more check rescue compile search index constants
    parse/      client.ts (debounce, freshness, merge)
    store/      AppStore.tsx
    task/       schedule.ts logger.ts TaskStore.tsx
    dashboard/  metrics.ts csv.ts
    copy.ts
  data/         library.json  tasks.json  credits.json
  public/       brand/  library/full/  library/thumb/  people/  robots.txt
  scripts/      plan/ templates/ webhook/Code.gs
                fetch-photos vision-check review-sheet render-docs people-avatars build-index validate-library validate-tasks
  tests/        unit/ (vitest)  e2e/ (playwright)
```

---

## 20. Deviations from the spec (mirrored into `DECISIONS.md` at P0)

| # | Spec | This build | Reason |
|---|---|---|---|
| D1 | No Google logos or name; neutral "Pinpoint" wordmark (§4 WON'T, §6.7, criterion 16) | **Real Google Photos branding and chrome** | PM decision, following Myntra's precedent. Mitigated with a private repo, `noindex`, and the `/about` framing. |
| D2 | Footer disclaimer on every page | The disclaimer lives on `/about`, `/credits` and the task consent screen, **not** on the app shell | An app footer isn't something the real app has. Fidelity (P1). |
| D3 | Vite, pnpm, Vercel functions | **Next.js, npm, route handlers** | One project, one deploy, and Myntra's tooling (P7). |
| D4 | Anthropic (Claude Haiku) for parsing and captioning | **OpenAI**; models chosen at P5 by measurement | PM decision. |
| D5 | The model captions and assigns `things` from the canonical list | The model **only accepts or rejects**; `things` come from the shot plan | Honest data, and deterministic tags (P6). Simpler. |
| D6 | Roboto; lucide icons; spec palette (`#2563EB`…) | Captured typeface, **Material Symbols**, and **captured tokens** | Fidelity (P1). The structural rules are kept (colour-independence, AA). |
| D7 | Always-visible segmented toggle on `/` | **Labs row in the account sheet** + `?v=`; the segmented toggle only with `?explore=1` | PM decision. The app stays untouched. |
| D8 | Plain input only in Today's search | Today's search reproduces the real app's **typing suggestions** if the capture shows them (populated from the vocabulary) | The baseline must look like the real app. H6 says suggestions aren't where it breaks. |
| D9 | Explore home = timeline plus example chips | Photos tab = the timeline; example chips only with `?explore=1` | Fidelity. |
| D10 | — | **Light mode only** | Consistent screens across the projector, phones and captures. |
| D11 | — | The viewer, sheets, popover and hood are overlays with history entries, not routes | The back gesture works; simpler state. |
| D12 | `/api/log` forwards once at the end | Also forwards at the end of each block | Less data lost if a tester abandons. |
| D13 | A chip forms on a space and is final | Chips re-render from a re-parse of `rawText` plus span-keyed overrides | Otherwise `rohan ` becomes a person chip before "wedding" arrives, breaking the §16.1 test (`edgecase.md` §3.1). |
| D14 | States EMPTY / ZERO / FITS / TOO_BROAD | Adds `UNRECOGNISED` (text, zero terms) | The spec leaves this case undefined (`edgecase.md` §2). |
| D15 | Pre-hedges and `?` only | Trailing hedges apply to the previous term; `shayad`, `lagbhag`; hedge + alternative → maybe | This is how people phrase uncertainty (`edgecase.md` §3.1–3.3). |
| D16 | Exact vocabulary matching | Distinctive-token place aliases, diacritic folding, a guarded fuzzy typo step, digit normalisation | Keeps plausible executive queries working offline (`edgecase.md` §3.3). |
| D17 | AI result replaces typed terms; 30 requests/min/IP | Union merge; late results after submit discarded in both versions; 60/min per IP + user-agent | E5, E4, and a room on one Wi-Fi (`edgecase.md` §3.4). |
| D18 | Check applies to any sure guess-prone term | Only recalled chips (`typed`/`ai`); a replaced sibling isn't re-checked; hint tie-break by label | Avoids nagging after a hint tap and ping-pong (`edgecase.md` §5–6). |
| D19 | Rescue considers sure terms only | Includes maybe-date terms; new "Show closest in time" action | Otherwise the wrong culprit is blamed (`edgecase.md` §7). |
| D20 | — | Resume restarts the current attempt (`task_restarted`); the memory moment pauses while hidden; Back swallowed; no `confirm()`; offline viewer uses an upscaled thumbnail | Test validity and demo robustness (`edgecase.md` §11–12). |
| D21 | Stock photos only from Pexels (§6.7, §6.8), `PEXELS_API_KEY` | **Pixabay** (API key, Pixabay Content License) for stock photos; **OpenAI-generated images only for gaps the PM approves** on the contact sheet (e.g. haldi, sangeet), each flagged on `/credits`. Env var `PIXABAY_API_KEY`. Wherever the planning docs say Pexels, read Pixabay. | Pexels paused new API-key issuance (30 Sep 2026). Pixabay's licence allows downloading and self-hosting, which the no-runtime-network rule needs (architecture P2); Unsplash's API terms require hotlinking. |
| D24 | Ask Photos: visual + compiled, no live chat (§18) | **Both search modes, switchable** as in the app. The results-page toggle flips between Classic (top pill, query chips, Best match / Recent) and Ask (bottom "Search or ask" pill, title, a summary paragraph, Related chips). The summary is **templated from the engine's results** (counts, top event, place and period), never a live model. The first switch-on shows the real consent sheet. Pinpoint works in both: in Ask mode the chips live in the bottom pill and the Pinpoint panel floats above it. **Task mode runs in Classic**, to hold one variable constant. | PM decision (30 Sep), from the capture: Google ships both modes. Shows H3 ("works in either search") live. |
| D25 | Results: one ranked grid | **"Best match"** (top 7 ranked plus a "+N" tile that opens the full ranked list) **then "Recent"** (every match, newest first), as in the app. | PM decision (30 Sep): faithful to the capture. |
| D26 | First-search success = target rank ≤ 24 in the ordered results | **First-search success = the target was visible on the first results screen**: among the Best match tiles shown, or among the Recent tiles that fit without scrolling at the tester's viewport. **Measured in the browser** (which tiles were on screen when results first rendered) and logged as `targetVisibleOnFirstScreen`. `validate-tasks` models the same layout (Best match 7; Recent rows that fit at 402×874, per version) so designed failures and paths stay proved at build time. | Follows D25; measuring what the tester actually saw is the honest definition. |
| D27 | `results.nonePlain` "No results" | Today's search shows the real no-results screen: an illustration, **"Try searching for a similar word"**, the body copy, and **Import photos** (inert). | Fidelity (P1); captured copy. |
| D28 | Labs row in the account sheet | **"Pinpoint · Labs"** switch on the real **Gemini features in Photos** page, directly under "Ask Photos". Built path: avatar → account sheet → Google Photos settings → Preferences → Gemini features in Photos. Other rows are visual. | PM decision (30 Sep): the most believable home. |
| D29 | 390×844 device | **402×874** (iPhone 17): the frame, fidelity checks and the one-screen layout model. 390×844 stays in the device matrix. | PM decision (30 Sep): matches the captures 1:1 and the demo phone. |
| D30 | 4-column grid everywhere; month section headers | **Photos tab: 3 columns** with feature tiles and a floating date pill (no month headers); **search results: 4 columns**. | Capture §3–§4. |
| D31 | Pinpoint results: month sections or a flat "Best matches first" grid (§9.9) | When the search **fits** (N ≤ 24), Pinpoint's results are **one "Best match" grid of every result** (no "+N", no Recent); when too broad, the app's Best match + Recent (D25). | Pinpoint promises "fits on one screen"; with the split layout T1's target fell below the fold (found at P4, `DECISIONS.md`). |

---

## 21. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| The shell reads as "almost" Google Photos | Highest. The room audits the mock | Reference capture before any shell work; one token file; per-screen checklists and side-by-side claude-in-chrome screenshots at every phase (`evals.md`). |
| An executive types an unplanned query | A credibility moment, live | P3: nothing is scripted. Unknown words are named ("Not found in any photo: dog"). The edge-case sweep in `edgecase.md` covers the vocabulary. |
| Stock photos don't match targets; faces vary | A target looks wrong in the memory moment | The vision check, the contact sheet with PM sign-off, alternate queries, and the §11.3 face rules. |
| Today's search is too easy or too hard on a task | The test is invalid | `validate-tasks` enforces designed failure and success; fixes follow spec §6.5, never by editing targets. |
| AI latency or outage | Chips arrive late or not at all | Local first; the AI is never needed for a task; 1.5 s submit cap; the kill switch. |
| Branding on a public URL | Reputational | Private repo, `noindex`, a URL shared only with testers and graders, `/about` framing, Vercel protection on standby. |
| Learning effects between versions | The comparison is biased | Different task sets per version, 4-group counterbalancing, a practice task, and a control task. |
| People can't find "maybe" | Rescue and check are underused | The tutorial, the `~` styling, and maybe offered in context (check and Rescue). |
| Scope against the 4 Oct deploy | Real | The descope ladder in `implementationplan.md`; Pinpoint on the shell is demo-able by P4. |
| Testers on desktop | The data doesn't reflect phones | The device frame; `session_start` logs the viewport; the invite asks for a phone. |

---

## 22. Running cost

**Estimated total out-of-pocket: under $10.** The only paid service is OpenAI. OpenAI prices below are estimates from 2025 small-model pricing; they are re-checked at P5 and the real spend is recorded in `DECISIONS.md`.

| Item | Plan | Cost |
|---|---|---|
| Vercel hosting, deploys, the two API routes | Hobby (free) | $0. Assets total about 90 MB (460 × full ≈ 150 KB + thumb ≈ 20 KB), far below the 100 GB/month bandwidth limit. The routes run in about 2.5 s, within the free function limits. |
| GitHub private repo | Free | $0 |
| Pexels API | Free (200 requests/hour) | $0. About 100 shot-group searches, plus people avatars. |
| Google Apps Script webhook and Sheet | Free | $0 |
| OpenAI, build-time vision check | A mini/nano-class vision model | About 700 calls (roughly 350 photos, allowing for rejections and retries) × about 1.5k tokens ≈ 1M input tokens → **about $0.20–$1** |
| OpenAI, runtime parser | A mini/nano-class model with Structured Outputs | About 4k input tokens per call (the vocabulary dominates; it's a static prefix, so OpenAI's automatic prompt caching discounts it). Dev + demo + tests ≈ 1,500 calls ≈ 6M tokens → **about $1–$3** |
| Domain | `*.vercel.app` | $0 |

**Guards:**
- a **hard monthly budget limit ($10) on the OpenAI project**;
- a separate API key used only for this app;
- `PARSE_ENABLED` as a kill switch;
- the parser is called only when the local parse can't handle the text (§8.1), so most searches cost nothing.

**Effort** is the larger cost, and it's scheduled in `implementationplan.md`: about 4 build days (1–4 Oct).

**The PM's time:**
- about 45 minutes of iOS screenshots;
- about 45 minutes reviewing the contact sheet;
- about 15 minutes setting up keys, Vercel and the Apps Script;
- the test sessions themselves (15 minutes per tester, by spec).

---

## 23. Open, and when each is forced

| Item | Forced by |
|---|---|
| The exact shell layout for each screen, the typeface, the tokens, where the Ask bar sits, whether typing suggestions exist, the info-sheet fields | **P3**, from the screenshots → `reference-capture.md` |
| `PARSE_MODEL` / `VISION_MODEL` choice and measured latency | **P5** |
| Whether the vocabulary is sent by the client or held on the server | **P5** |
| Whether the Memories carousel is live or cut | **P3**, if the capture shows it; cut first on the descope ladder |
| Pexels gaps that need a PM call (haldi, sangeet, children with cakes) | **P5** contact-sheet review |
| Google Apps Script deployment (the PM's Google account) | **P6** |
