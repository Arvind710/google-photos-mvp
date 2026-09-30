# evals.md: Pinpoint

Document 3 of 4. Follows `architectureplan.md` → `edgecase.md`. Precedes `implementationplan.md`.

---

## 1. The one thing this document must not do

**It must not let "the demo works" pass for "Pinpoint works".**

The artefact makes two claims, and they need different kinds of proof:

| Claim | Proved by | Owner |
|---|---|---|
| **The artefact is correct, faithful and can't be broken:** every number is true, it reads as Google Photos, it survives an unrehearsed tap | Evals L1–L4 (this document), all automated or checklist-based | The build |
| **Pinpoint raises first-search success for Assisted Typers** | The Part 6 user test, measured by L5's pipeline and judged against targets fixed **before** testing (§9) | The study → the deck |

**A perfectly working demo proves nothing about the second claim.** And a test that could be accused of rigging proves nothing either. §3 exists for that reason.

**Myntra's corollary still holds:** no eval may reduce to "does this feel good". The spec's ease question (SEQ) and preference question are collected as the spec asks. They're **reported beside** first-search success, never in place of it.

---

> **Amended 30 Sep (after the iOS capture, D25–D26, D29):** "first-search success" is **target visible on the first results screen** (Best match tiles shown, or Recent tiles that fit without scrolling), measured in the tester's browser; the build-time validator models that layout at **402×874**. Wherever this document says "rank ≤ 24" or "390×844", read the first-screen rule and 402×874. **Amended 1 Oct (P4, D31):** Pinpoint's results show one grid when the search fits; the model and its measured offsets live in `lib/results.ts`.

## 2. Layers

```
L1  ENGINE        pure functions, parser, matching, hints, check, rescue    ← must be 100%
L2  LIBRARY+TASKS library validity, task validity, reachability, sweep     ← gates + reviewed report
L3  FIDELITY      does it read as Google Photos iOS                         ← checklist + claude-in-chrome + PM
L4  DEMO          survives an unrehearsed tap, offline, any time zone       ← must be 100%
L5  EVIDENCE      the test flow, logs and dashboard compute the truth       ← must be 100%
```

- **L1, L4 and L5** are pass/fail and fully automated.
- **L2** is pass/fail for validation, plus a reviewed sweep with a rubric.
- **L3** is a human checklist against `reference-capture.md`, with claude-in-chrome doing the side-by-side legwork.
- The **AI parser** has its own golden-set eval (§4.9). It runs by hand, because it costs money and depends on the network.

---

## 3. Anti-rigging rules (the comparison has to be defensible)

An executive or a grader will ask: *"Did you just design tasks your feature wins?"* The answer has to be "no, and here's how you can check". These rules are verified, not just stated.

| # | Rule | How it's verified |
|---|---|---|
| **A1** | **The failing queries come from the research.** Every `failingQuery` in the spec's Appendix C is a query an Assisted Typer actually typed, or its closest equivalent in Riya's library. | §5.3's table maps each task query to its survey respondent (e.g. T1 `cake` ← R03; T2 `goa beach 2022` ← R02; T3 `ac repair bill march` ← R32; T6 `manali december 2022` ← R10; T5 `sangeet` ← R17). |
| **A2** | **Today's search is given perfect understanding.** It uses the same parser, AI and engine as Pinpoint. | L1 §4.8: the equal-interpretation property test. |
| **A3** | **Nothing in the engine knows the tasks.** | A static check: no target id, `shotId` or task id appears anywhere in `lib/engine`, `lib/parse` or `components/pinpoint`. The build fails if one does. |
| **A4** | **Targets and tasks are frozen; only look-alikes may be added** (spec §6.5). | `data/tasks.json` and the target entries are hashed; the hash is checked in CI; a change needs a logged decision. |
| **A5** | **Easy searches must stay easy in both versions.** The control task (C1) and the practice task (P0) succeed in Today's search. | L2 §5.2. The guardrail metric is in the study (§9). |
| **A6** | **Natural variants are reported, not hidden.** For every task, 5–8 plausible alternative phrasings are run in both versions and published in the sweep, **including those where Today's search already succeeds** (e.g. `aarav cake`). | L2 §5.4. Those rows are the Fluent-Describer insight in action ("one distinctive detail works"), and the deck can say so. |
| **A7** | **The success targets are fixed before the first tester** (spec §14.2) and are never moved after results are seen. | §9: targets committed in `evals/targets.json` with a date; the dashboard reads them from there. |

---

## 4. L1: engine evals (Vitest, must be 100%)

`lib/engine` has no React import (architecture §7), so every check here is a plain unit test.

### 4.1 Local parser: the spec's table (§16.1, all 15 rows, verbatim)
`goa sunset 2022` · `maybe 2022 goa` · `goa 2022?` · `goa beach 2021 or 2022` · `rohans wedding sangeet dance` · `rohan wedding` · `ac repair bill march` · `manali snow dec 2022` · `aarav's bday cake` · `photo of the cake` · `coolair` · `shaadi dance` · `hawa mahal` · `~dec 2022 manali` · `the photo rohan sent me`.

Each must return **exactly** the expected terms (facet, values, certainty, label), plus `unmatched` where the spec gives it.

### 4.2 Local parser: rows added by `edgecase.md`

| Input | Expected | Source |
|---|---|---|
| `goa 2022 maybe` | where Goa (sure) · when 2022 (**maybe**) | D15 trailing hedge |
| `2023 shayad` | when 2023 (**maybe**) | D15 Hinglish hedge |
| `lagbhag dec 2022 manali` | when 2022-12 (**maybe**) · where Manali | D15 |
| `maybe 2021 or 2022` | when [2021, 2022] (**maybe**) | D15 hedge + alternative |
| `goa or gokarna beach` | where [Goa, Gokarna] · what beach | spec §8.4.4 |
| `2021 2022` | when 2021 (sure) · when 2022 (sure), **two** terms | edgecase §3.2 |
| `2014 goa` | where Goa · unmatched `2014` | edgecase §3.2 |
| `2018` | when 2018 (a valid year) | edgecase §3.2 |
| `last year goa` | when 2024 · where Goa (from `DEMO_TODAY`) | spec §8.4.2 |
| `koramangala` | where Koramangala flat | D16 place alias |
| `hsr bill` | where HSR flat · what bill | D16 |
| `cafe indiranagar` | where Café, Indiranagar | D16 diacritics |
| `haldhi dance` | subEvent Haldi · what dance | D16 fuzzy |
| `whitebord` | what whiteboard | D16 fuzzy (distance 1) |
| `sent` | unmatched `sent`; **no** fuzzy correction | D16 guard |
| `2450 bill` | text `2450` · what bill (matches the CoolAir total `₹2,450`) | D16 digits |
| `dog` | terms `[]`, unmatched `[dog]` → state `UNRECOGNISED` | D14 |
| `photo of the` | terms `[]`, unmatched `[]` → `UNRECOGNISED`, shown as `status.empty` | D14 |
| `maybe` | terms `[]` (the hedge is consumed) | edgecase §3.1 |
| `cake cake` | what cake, once | edgecase §3.3 |
| `शादी` | unmatched `[शादी]` | edgecase §3.3 |
| `riya's bday` | event Riya's birthday | spec §8.2 |
| `Goa  SUNSET,  2022!!` | identical to `goa sunset 2022` | normalisation |

**Re-parse stability (D13).** A test drives the parse one keystroke at a time: `r`, `ro`, … `rohan wedding`. At `rohan ` there's one who-chip; at `rohan wedding` there's **exactly one** event chip and no who-chip. The same holds for `goa or gokarna` and `maybe 2022 goa`.

**Performance:** every row parses in < 5 ms. This is measured in Node over 1,000 runs, with p95 asserted at ≤ 2 ms as a proxy for a mid-range phone.

### 4.3 Matching (spec §8.6): at least one test per row
`who`, `where` (place name *and* city), `event` (base, label, and type-keyword expansion), `subEvent`, `what` (tag, and whole word in the caption), `words` (a token, and an exact title), `kind`, the four `when` kinds, `text`. Plus negatives:
- screenshots never match `where`;
- `cupcake` doesn't match `cake`.

### 4.4 Maybe windows and scores (spec §8.7): at least one test per row
Year ±1 and its scores; month ±2 **across a year boundary** (Dec 2024 → Oct 2024 – Feb 2025); `monthOnly` wrap (Dec ↔ Jan); range widened by 12; escalated closeness decay; the flat scores for `who`, `event`, `subEvent` (same vs. sibling), `where`, `words`, `what` (per value), `kind`; the all-maybe candidate set.

### 4.5 Ranking and state
- **Tie-breaks** (spec §8.9): score, then `takenAt` descending, then `id` ascending.
- **States:** EMPTY, UNRECOGNISED, ZERO, FITS and TOO_BROAD, each at the boundaries N = 0, 1, 24 and 25.

### 4.6 Hints, More details, and Check your guess (on a small fixture library with hand-computed outputs)
- **Hints:**
  - p, info, fit and weight match the hand calculation to 1e-9;
  - exclusions of c = N, c = 0 and existing sure values;
  - de-duplication by identical set, keeping facet priority;
  - ≤ 2 per facet and ≥ 2 facets when possible;
  - ordering score → c → label (D18);
  - "no split possible" leaves More only;
  - a hint matching an existing *maybe* chip promotes it rather than duplicating it.
- **More details:**
  - tab visibility (Words only when ≥ 30% of candidates have text);
  - ≤ 60 rows, sorted c → label;
  - the filter;
  - an empty filter gives `No matching details`;
  - the When tab lists events first, then months.
- **Check your guess:**
  - siblings for year, month, `monthOnly`, sub-event and occurrence, counted with the other sure terms;
  - the row is hidden when no sibling has a count ≥ 1;
  - priority, then first typed;
  - **only `typed`/`ai`-origin chips are guess-prone; after a replace, the chip isn't re-checked** (D18);
  - alternatives and maybe chips are exempt.

### 4.7 Rescue and compile
- **Rescue:**
  - K_t leave-one-out counts;
  - culprit priority, then smaller K, then later typed;
  - `timePhrase` at exactly 100%, at 60% and just under 60%;
  - singular agreement at K = 1;
  - single-term suggestions (siblings, Levenshtein ≥ 0.6);
  - `rescue.fewer` when no K ≥ 1;
  - automatic escalation when the maybe window still gives zero;
  - **a maybe-date culprit gets "Show closest in time"** (D19, `maybe 2018 goa`);
  - text culprits get Remove only.
- **Compile:** the regular-search string and the Ask Photos sentence for three examples (spec §16.1), including one with maybe details.

### 4.8 Equal interpretation (A2, the property that makes the test fair)
For **every** query in the sweep (§5.4): Today's search and Pinpoint with no interaction return **byte-identical result id lists**, the same order included. This is spec acceptance criterion 10, as a property test rather than one example.

### 4.9 AI parser golden set (run by hand at P5; not in CI)
`tests/ai/golden.json` holds **40** messy, hedged and Hinglish queries, each with expected terms. Examples:
- `shaadi wali dance shayad 2023` → event [Rohan's wedding, Kavya's wedding] · what dance · when 2023 (maybe)
- `the one where kabir and ananya were throwing snow at each other` → who Kabir · who Ananya · what snow
- `that bill when the ac guy came, feb or march i think` → what ac repair · what bill · when monthOnly [2, 3] (maybe)
- `dawai ka parcha from when i had bukhar` → what prescription (plus `bukhar` treated as leftover)
- `roadmap wala whiteboard` → words "ROADMAP 2024" · what whiteboard
- `sunset in goa not sure if 2021 or 22` → where Goa · what sunset · when [2021, 2022] (maybe)
- `aarav blowing candles` → who Aarav · what candles

**Pass bar:**
- **100%** of responses schema-valid and vocabulary-valid (anything else is rejected, so it's safe, but it must be rare);
- **≥ 90%** exactly match the expected terms after the union merge;
- **p95 latency ≤ 1.2 s** measured from India;
- the result is recorded in `DECISIONS.md` with the model name.

**Mocked route tests, which do run in CI:** timeout at 2.5 s, invalid output, kill switch, missing key, 429 handling, the 200-character cap, the rate limit at 60 per minute, **union merge** (the AI omits a local term and the term survives), **freshness** (a response after a manual edit is dropped), and **late after submit** (dropped in both versions).

### 4.10 Determinism and time zone (E7)
- **Byte-identical output across 100 runs** of the full sweep.
- **A static check:** no `Date.now`, `new Date()` without an argument, or `Math.random` in `lib/engine`, `lib/parse`, `data/` or `lib/task/schedule.ts`.
- **The whole L1 suite runs twice:** under `TZ=Asia/Kolkata` and under `TZ=America/Los_Angeles`, with identical results. Display formatting is asserted as "Sat, 18 Dec 2021 · 6:05 pm" in both.
- **Performance:** `runSearch` including hints, check and rescue has p95 ≤ 10 ms in Node over the sweep, as a proxy for the spec's < 30 ms on a phone.

---

## 5. L2: library and task evals

### 5.1 `validate-library` (in the build; blocks deploy)
- zod schema for every item.
- Spec §6.5 cluster minimums **and** their dated rules (for example, ≥ 30 cakes after T1's target, none in Dec 2022 for the Manali snow cluster).
- Target entries exist with the exact `takenAt`, people and place from spec §6.6.
- `ROADMAP` appears only on the T4 target; chat screenshots contain no `sent`, `forwarded` or `shared`.
- Every item has its full-size and thumbnail files; every thumbnail is ≤ 25 KB; `library.json` is ≤ 400 KB gzipped.
- Every stock item has a credit; every rendered document carries its footer text.
- The tagging rule: no people on close-up tags (`cake`, `bill`, `document` without `group`/`selfie`/`family`).
- The anti-rigging hash of tasks and targets (A4).

### 5.2 `validate-tasks` (in the build; blocks deploy; spec §16.2)
For every task in `tasks.json`, running headlessly through `runSearch`:
1. Each `failingQuery` in Today's search has target rank `null` or > 24.
2. Each `successQuery` (P0, C1) has rank ≤ 24.
3. The `pinpointPath` replayed step by step: every referenced hint, check sibling, More row or rescue action **exists at that step**, and the final rank is ≤ 24.
4. **Guardrail (A5):** for P0's and C1's success queries, Pinpoint shows the count **only**: state FITS, no check row, no hints. That's "no extra effort" as a test.

It prints a table (task · query or path · N · rank · pass) and exits non-zero on any failure.

### 5.3 Provenance of each task query (A1)

| Task | Failing query | Survey origin | Failure mode |
|---|---|---|---|
| T1 | `cake`, `birthday cake`, `chocolate cake` | R03 `cake` (Minimalist) | Generic word, target buried (H5) |
| T2 | `goa sunset 2022`, `goa beach 2022`, `beach sunset 2022` | R02 `goa beach 2022` (Guesser) | Wrong year rules it out (H2) |
| T3 | `ac repair bill march`, `ac repair march`, `ac bill march 2024` | R32 `ac repair bill march` (Guesser) | Wrong month (H2) |
| T4 | `whiteboard`, `office whiteboard`, `notes` | R28 `notes` (Minimalist) | Generic word; the distinctive detail (the title) is in the photo (H5) |
| T5 | `rohan wedding sangeet dance`, `sangeet dance`, `rohan sangeet` | R17 sangeet at Rohan's wedding (Guesser) | Wrong sub-event (H2) |
| T6 | `manali snow december 2022`, `manali december 2022`, `snow december 2022` | R10 `manali december 2022` (Guesser) | Wrong month (H2) |
| C1 | `prescription` (succeeds) | R20 `prescription` | Control: one distinctive document |

### 5.4 Reachability: the feature's own claim, automated
For every task and **every** failing query: starting from that query in Pinpoint, a breadth-first search over the actions Pinpoint *actually offers* checks for a route to target rank ≤ 24 within **≤ 2 actions**. The actions it searches over:
- tap a hint;
- tap a check sibling or "Make it a maybe";
- a rescue action;
- add a row from More.

**Pass:** 100% of failing queries. This proves every designed failure has a short, offered way out, not just the one scripted `pinpointPath`.

### 5.5 The query sweep (`npm run sweep` → `evals/sweep.md`, committed)
**Queries:**
- all 15 Assisted Typer queries from `analysis.md`'s appendix, verbatim (R02 … R37);
- the Fluent Describer anchors in Riya's world (`hawa mahal`, `rohan`, `prescription`);
- every task's failing and success queries and 5–8 **natural variants** per task (A6);
- the explore-mode examples;
- every `edgecase.md` query;
- a set of "executive curiosity" queries: `dog`, `passport`, `mom`, `diwali`, `last year`, `koramangala flat`, `screenshots`, `holi 2025`, `2450`.

**For each query, in both versions:**
- the terms and the parser used;
- N and state;
- the hints shown, with c;
- the check row;
- the rescue sentence and actions;
- the Today's rank and Pinpoint rank of the target (task queries only).

**It's committed on purpose.** A diff on it shows what a threshold, vocabulary or library change did to every response at once. This is Myntra's most useful eval habit.

**Review rubric** (reviewed by me, then the PM signs off; re-reviewed after each library rebuild):

| # | Criterion | Bar |
|---|---|---|
| R1 | **True.** Every count matches a recount. Automated. | 100% |
| R2 | **Recognisable.** Every hint label is something a person could recognise ("Aarav's birthday · Oct 2020", not "p0143" or "misc"). | 100% |
| R3 | **Well written.** Copy matches spec App. E: plurals, quotes, time phrases. | 100% |
| R4 | **Helpful.** For TOO_BROAD rows, at least one of the top 4 hints plausibly narrows toward what that query's author was looking for. For ZERO rows, the named culprit is the detail the author was least sure of. | ≥ 80% |
| R5 | **Quiet when it should be.** FITS rows with nothing guess-prone show nothing but the count. | 100% |

**R4 failures are fixed by changing weights or vocabulary**, then re-running the sweep and every gate. They're never fixed by special-casing a query (A3).

---

## 6. L3: fidelity (does it read as Google Photos iOS?)

### 6.1 Reference capture first
No shell screen is built before its screenshots are in `reference-capture.md` (architecture §14.1). Every value in `app/tokens.css` cites the capture section it came from.

### 6.2 Token and brand conformance
- Every colour in the app resolves to a token, and every token to a captured sample. A lint-style check forbids hex literals outside `tokens.css`.
- The typeface matches the capture (or its logged fallback); weights and sizes follow the captured type scale.
- The Google Photos pinwheel and wordmark render at their captured sizes and positions.
- Icons are Material Symbols Rounded, matching the captured glyph and weight on each surface.

### 6.3 Per-screen checklist, side by side with the screenshots

**Screens:**
1. Photos tab: the top, and scrolled.
2. Search landing.
3. Search while typing (Today's search).
4. Results (Today's search).
5. No results (Today's search).
6. The Ask-style bar.
7. The viewer, and its info sheet.
8. The account sheet.
9. Collections, and an album.

**For each screen, check:** section order · component presence · spacing rhythm · type scale · icon glyphs · copy · safe areas · status and tab bars.

**Each screen is rated by the PM:** **A**, indistinguishable at a glance; **B**, minor differences that only a side-by-side shows; **C**, visibly off.

**Bar:** A for screens 1, 2, 4 and 7, which are on the demo path; at least B for the rest; **no C anywhere**.

### 6.4 Pinpoint's own fidelity (the strictest checks)
- Chips, popover, sheets, snackbar and buttons are drawn in the captured Google Photos component language. **They should read as a feature Google shipped** (Myntra's "violet, never pink" lesson).
- *Maybe* is visually distinct **without colour**: a dashed border, `~`, and italics.
- The Pinpoint panel pushes the landing content down and never overlays it (spec §11.3).
- The Labs row in the account sheet matches the sheet's own row style.
- The AI-derived chip uses the sparkle treatment and no other decoration.

### 6.5 The squint test
Each demo-path screen at 25% zoom beside a real screenshot. If the eye can tell which is which in under two seconds, something structural is wrong, usually spacing or type weight.

### 6.6 The claude-in-chrome protocol (the end of every phase and sub-phase)
1. `tabs_context_mcp` → a new tab → the **production URL**. Resize to 390×844.
2. Walk the phase's flows. Screenshot every screen touched, and save each next to its reference in `evals/chrome/<phase>/`.
3. List the differences per screen (L3). Fix them, redeploy, and repeat until none are C-level.
4. `read_console_messages` filtered for errors: **zero** allowed.
5. On the demo-critical paths, record a GIF (`gif_creator`, with extra frames before and after):
   - `goa sunset 2022` → Rescue → maybe → found;
   - `cake` → hint → found;
   - `rohan wedding sangeet dance` → Haldi;
   - `whiteboard` → More → ROADMAP 2024;
   - the Today → Pinpoint reveal.
6. Record the findings in `evals/chrome/<phase>.md`. **No actions that trigger browser dialogs** (edgecase §12).

---

## 7. L4: demo integrity (Playwright, must be 100%)

Playwright runs **WebKit** (iPhone 13, 390×844, and iPhone SE) and **Chromium** (Pixel 7 and desktop 1440×900), against a local production build and, with `EVAL_BASE_URL`, against production with `--workers=1` (the Myntra lesson).

### 7.1 Spec acceptance criteria (§16.4), one spec each

| # | Criterion (as amended) | Notes |
|---|---|---|
| 1–2 | `cake` → chip, TOO_BROAD status, 2–4 hints with counts → tap `Aarav's birthday` → FITS with the check icon, **and no check row** (D18) | |
| 3–4 | `goa sunset 2022` → `status.zero`, rescue names "2022", "all from Dec 2021" → Make maybe → `~2022` dashed → the target within the first 24 after Show | |
| 5 | `rohan wedding sangeet dance` → a check row offering `Haldi` with a count ≥ 1 | |
| 6 | Any chip → Maybe → dashed, `~`, aria-label ends ", maybe" | |
| 7 | `whiteboard` → More → the Words tab lists `"ROADMAP 2024" · 1` | |
| 8 | N ≥ 1 → Enter shows results with no hint used | |
| 9 | Today's search: `goa sunset 2022` + Enter → `No results`, with no count, hints or rescue before searching | |
| 10 | The same query in both versions gives identical results (also the property test, §4.8) | |
| 11 | Task mode: a wrong pick → `toast.wrong`, and the attempt continues | |
| 12 | Task mode never shows "Pinpoint", "Today's search" or "baseline" (a DOM text scan at every step) | |
| 13 | No `OPENAI_API_KEY` → everything works; Under the hood shows "AI parser off" | *(was Anthropic)* |
| 14 | No `PIXABAY_API_KEY` (D21) → placeholder library; all validations pass | |
| 15 | At 390×844 the results screen shows 24 thumbnails without scrolling | |
| 16 | **Amended (D1, D2):** the disclaimer is present on `/about`, `/credits` and the consent screen; the Google Photos branding renders from local assets | |

### 7.2 The walkthrough as a test
The executive script (the steps in architecture §3.1, finalised in `walkthrough.md` at P7) runs as **one** Playwright spec, `walkthrough.spec.ts`, against production before every demo. Every step asserts the exact text on screen: counts, the rescue sentence, hint labels.

### 7.3 Route and tap coverage
- A crawl of every route and every tappable element: each resolves; no 404, no blank render, **no console error**.
- Every element marked `data-inert` (not built) has `tabindex=-1`, `pointer-events: none`, and no ripple.
- Cold loads of `/search?view=results`, `?v=garbage` and `/test` without `p` all land on a valid screen.
- Back navigation closes overlays in order: popover → sheet → viewer → view → tab.

### 7.4 Offline, cold open and error injection
- **Offline:** load, then `context.setOffline(true)`, then run the walkthrough spec. It passes, and the AI reports "off". Viewers of the demo targets show full-size images (prefetched); other images fall back to their thumbnail.
- **Cold open:** a fresh context, a throttled network profile (Fast 4G). First load under 3 s; no layout shift in the grid (CLS < 0.05).
- **Error injection:** in preview builds only, `window.__PINPOINT_FAULT__ = 'hints' | 'rescue' | 'engine'` is set through `addInitScript`. The Pinpoint panel disappears, and plain search and results still work. No error overlay; exactly one console **warning**.

### 7.5 Device and browser specifics
- **Time zone:** the walkthrough spec runs with `timezoneId: 'America/Los_Angeles'` and gives identical dates.
- **iOS attributes:** on the search input in **both** versions, `autocorrect=off`, `autocapitalize=off`, `spellcheck=false`, `enterkeyhint=search`, and a computed font size ≥ 16 px.
- **Safe areas:** the tab bar's bottom padding includes `env(safe-area-inset-bottom)` (asserted in the CSS) and is checked by eye on a notched iPhone.
- **Projector:** at a 1280×720 desktop viewport, the walkthrough still passes, and the 24-grid check is **expected to fail** there. That's documented and paired with the walkthrough's zoom instruction (edgecase §9).
- **Real devices,** by hand, before any showing: the PM's iPhone (Safari) and one Android phone (Chrome). The walkthrough and one full test session on each.

### 7.6 Budgets and hygiene
- JS ≤ 250 KB gzipped (a script over `.next/static`); `library.json` ≤ 400 KB gzipped; thumbnails ≤ 25 KB.
- Lighthouse (mobile) on `/search`: Accessibility ≥ 90, Performance ≥ 85.
- **Key leak:** no `sk-` prefix and no `OPENAI_API_KEY` value anywhere in `.next/static`; the build fails if one appears.
- `robots.txt` disallows all; every page carries `noindex, nofollow`.

### 7.7 Phone evals (added in P7; `edgecase.md` §10A)

The P0–P6 suite never saw a keyboard, a browser toolbar or a finger, and the PM's first run on an iPhone found five bugs there. This section closes that gap in two halves: what a browser test can prove about **the app's logic**, and what only a **real phone** can show.

#### 7.7.1 Automated: `tests/e2e/e8-phone.spec.ts` (WebKit iPhone 13, plus iPhone SE for the keyboard-fit rows)

**The simulated keyboard.** An init script replaces `window.visualViewport` with a controllable object (same fields and events as the real one: `height`, `width`, `offsetTop`, `scale`, `resize`/`scroll` listeners). A helper `keyboard(page, open, { stuckOffset })` sets `height = innerHeight − 336` (an iPhone keyboard with the predictive bar) and fires `resize`; closing restores the height and, with `stuckOffset`, leaves `offsetTop` shifted and the document scrolled, reproducing iOS's stale shift (`a.png`). Taps use `tap()` (real touch events, `hasTouch`), not mouse clicks.

| # | Assertion | `edgecase.md` |
|---|---|---|
| PH1 | Ask sheet (both versions): with the keyboard open, the bottom pill's bottom edge sits above the keyboard's top (within 16 pt), and its input is still the focused element. | §10A.2, K1 |
| PH2 | Pinpoint Ask sheet: the floating panel's top is inside the screen and its bottom is above the pill, with the keyboard open. | §10A.2 |
| PH3 | Closing the keyboard with a stale shift: the app re-aligns; the page scroll is back within the page's real range, the sheet's first row is on screen and the bottom pill sits at `safe-bottom + 12` from the bottom (no gap). | §10A.2, K2 (`a.png`) |
| PH4 | Search → Photos after typing, with a stale shift: the Photos header (avatar link) is on screen at the top on arrival. | §10A.2, K2 (`b.png`) |
| PH5 | Ask mode, Pinpoint results for `riya`: typing ` goa` letter by letter never shows the shimmer (`ask-shimmer` count stays 0 after each key), the pill stays above the keyboard, and `document.activeElement` is the same input throughout. | §10A.3, K3–K4 (bug 4) |
| PH6 | Classic Pinpoint results for `riya` scrolled to top: typing ` goa` keeps the header bar at the same y (± 1 pt) after every key, even as the grid shrinks. | §10A.3 |
| PH7 | Placeholders and glyph: Classic "Search your photos" + plain magnifier; Ask sheet "Search or ask", Ask results "Search or follow up", each with the sparkle glyph (`data-glyph="ask"`), in both versions. | §10A.4 (bug 1) |
| PH8 | The chat title follows the entry: Pinpoint Ask results for `goa sunset`; remove the Goa chip → title "Sunset"; type ` beach` in the pill → title "Sunset beach". Today: submit `cake`, follow up, clear, submit `goa` → title "Goa". | §10A.4 (bug 3) |
| PH9 | Lost tap by touch: type `rohan wedding sangeet dance ` with the keyboard open, then `tap()` Haldi → the chips become [Rohan's wedding, Haldi, dance]. | §10A.5 |
| PH10 | Viewer: a vertical drag on the photo moves the sheet with the finger (its top follows the pointer mid-drag); released past a third it opens, a short drag springs back; a drag down on the open sheet at scroll 0 closes it; a drag down on a scrolled sheet scrolls it and leaves it open. | §10A.6 (bug 2) |
| PH11 | Tap feedback and callouts: tiles and the viewer image carry `-webkit-touch-callout: none`; the tap highlight is transparent. | §10A.5 |
| PH12 | iPhone SE, keyboard open, Pinpoint sheet after `cake `: the status line and the first hint are inside the visible (keyboard-less) area. | §10A.7 |
| PH13 | With the visible area starting 120 pt below the layout's top (iOS Chrome's toolbars, a panned keyboard view), the Classic search bar is on screen, on the sheet and on results, in both versions. | §10A.2 (iOS Chrome) |
| PH14 | Pinpoint's Ask bar: `goa in december ` shows [Goa] "in" [December]; `goa maybe 2022 ` shows [Goa] [~2022] (no "maybe" text); the results title is "Goa maybe 2022". Classic Pinpoint shows chips only. | §10A.4 |

All fourteen run in `npm test` (local production build) and with `EVAL_BASE_URL` against production.

#### 7.7.2 By hand, on real phones (the PM; before the demo and before the first tester)

Run on the **PM's iPhone in Safari**, the **same iPhone in Chrome** (`a.png` and `b.png` were taken in a browser with bars at top and bottom), and **one Android phone in Chrome**. About 10 minutes each. Record each run in `evals/chrome/p7.md` under "Phone runs" (device, browser, pass / what went wrong, a screenshot of any failure).

1. Open the demo URL. Photos tab: the header (pinwheel, +, bell, avatar) is at the top; the tab bar sits just above the browser's bottom bar.
2. Tap 🔍. Tap the bar; type `goa sunset 2022`. The bar stays put; the keyboard doesn't cover the text. Tap **Search** on the keyboard.
3. On results: tap ‹, then ✕ (back to Photos). **The header is fully visible; no blank strip anywhere.** (`b.png`)
4. Switch Pinpoint on (avatar → Google Photos settings → Preferences → Gemini features → Pinpoint · Labs). Back to search; tap the bar; type `rohan wedding sangeet dance ` slowly. Tap **Haldi · 4** once: it lands the first time.
5. Close the keyboard (swipe the grid down, or tap Search). **Nothing is cut off at the top; no gap under anything.** (`a.png`)
6. Clear the bar, type `riya`, tap Show. On results, tap the bar and type ` goa`. **No loading skeleton; the bar doesn't move; one tap was enough to type.** (bug 4)
7. Turn Ask on (the toggle on results, Turn on). The bottom pill reads **"Search or follow up"** with the sparkle glyph. Tap it: it rides **on top of the keyboard**. Type ` beach`: the title follows. Remove a chip (Backspace twice): **the title drops that word.** (bugs 1, 3)
8. ‹ back to the sheet: the bottom bar reads **"Search or ask"** with the sparkle glyph; focus it; it sits on the keyboard; the panel above it is readable.
9. Open any photo. Drag up slowly: **the sheet follows the finger**; let go halfway: it opens. Drag the sheet down: it follows and closes. Open it, scroll its content, drag down: it scrolls first, then closes. (bug 2)
10. Long-press a thumbnail: no "Save image" menu. Rotate the phone: the rotate prompt; rotate back: everything aligned.
11. Add to Home Screen (iPhone only), open from the icon, repeat steps 2–5.
12. Ask on, Pinpoint on: type `goa in december`. The bar reads **[Goa] in [December]**; Show; the title reads the same words.

**If anything is hidden or misplaced** (especially in Chrome), open the same page with `?debug=viewport` added to the URL (it stays on for the tab), reproduce the problem and take a screenshot: the grey readout shows the viewport numbers the browser reports, which is what the fix needs.

**Pass:** every bold line holds on all three browsers. A failure is a DEMO-CRITICAL bug: fixed, re-tested by the automated row that should have caught it (add one if none did), and the step re-run on the phone.

#### 7.7.3 What stays untested

How the keyboard animates, the exact inset iOS reports on each model, the feel of a swipe, and Chrome iOS toolbar behaviour while scrolling. §7.7.2 is the only guard for these; it's why the PM's two real phones are in the E7 gate.


### 7.8 The search bar, keystroke by keystroke (added in P7; `edgecase.md` §10B)

`tests/e2e/e9-searchbar.spec.ts` (iPhone WebKit and desktop Chromium), driven by real key presses, plus the compose unit tests in `tests/unit/parse.test.ts` ("removing a chip").

| Cases | Proved by |
|---|---|
| SB1 SB2 SB4 SB6 SB7 | e9 "chips on a space; unknown words stay grey; re-parse; hedges; duplicates" |
| SB3 SB5 | e9 "a pause makes a chip; a half-typed word doesn't change the chips before it" |
| SB8 | e4 / sweep (pasted sentences parse at once); AI trigger in e5 |
| SB9 | by hand (a Hindi keyboard on the real-phone run, §7.7.2) |
| SB10 | e9 "at most 200 characters" |
| SB11 SB12 SB13 | e9 "the PM's sequence", three rounds; unit "the PM's Riya sequence" |
| SB14 SB15 SB16 | e9 "a grey word or bare hedges come back to the box; another key clears a selection" |
| SB17 SB18 | e9 + unit (hedge goes with its chip; certainty kept) |
| SB19 SB21 | e9 + unit (Check-replaced chip; hint chip) |
| SB20 | e9 (stubbed AI: removing one AI chip keeps the other) |
| SB22 SB23 SB24 | e9 "Clear empties everything; Undo restores exactly; typing dismisses Undo" |
| SB25 | e9 "Today's search shows only the words still there" |
| SB26 SB27 SB33 | e9 "the search button opens a fresh search; Back keeps the words" |
| SB28 | e5 "the same AI reading drives both versions"; e6 (reopenAI per attempt) |
| SB29 SB30 | e9 "Enter commits the word in the box; Enter at zero does nothing" (and keeps focus) |
| SB31 | e9 "Show tapped twice quickly opens one results page" |
| SB32 | e9 "the results bar follows the same rules" |
| SB34 SB35 SB36 | e9 "the sentence, a removed chip leaving it, a sentence word coming back" |

**Pass:** every row green in `npm test` and against production. **Bugs these found on first run:** the PM's Riya sequence (Backspace did nothing on a retyped chip); Enter at zero dropping the keyboard; a sentence word coming back as " in "; a Check-replaced chip that couldn't be removed.

---

## 8. L5: the evidence pipeline (must be 100% before the first tester)

The deck's central claim rests on these numbers. **The pipeline is tested end to end with synthetic participants** whose correct metrics are known in advance.

### 8.1 Schedule
`lib/task/schedule.ts` is checked for every p in 1–99:
- `g = p mod 4` maps to the spec §12.2 table;
- each version gets exactly 3 core tasks, and sets X and Y are complementary;
- the rotation is `p mod 3`;
- P0 is first in Block 1 and C1 last in Block 2.

A summary test confirms a balanced design: across p = 1–8, every task appears equally often in each version.

### 8.2 Timing, with a Playwright fake clock
- The memory moment is exactly 5 s; it **pauses while hidden** and restarts in full (D20).
- The distraction step caps at 20 s.
- Give up is disabled until 30 s.
- A timeout at 180 s ends the attempt; timing out while the viewer is open closes the viewer first.
- **Resume** after a reload restarts the current attempt at the memory moment and logs `task_restarted` (D20).
- Back inside `/test` is swallowed. **No `confirm()` anywhere** (a static check).

### 8.3 Synthetic participants → dashboard (the key L5 test)
A Playwright "bot" completes whole sessions with scripted behaviour. Its expected metrics are hand-computed in `tests/fixtures/expected-metrics.json`.

| Bot | Behaviour | Proves |
|---|---|---|
| p=1 | Follows every Pinpoint path; types the first failing query in Today's search, then scrolls and finds the target on screen 3 | First-search success is correct in both directions; `resultScreens` counts |
| p=2 | Makes one wrong pick per task, then finds it | `wrongPicks`; the attempt continues |
| p=3 | Gives up on one task before ever showing results; times out on another | `firstTargetRank = null` → failure; `outcome` values |
| p=4 | Reloads mid-task and resumes | `task_restarted`; no double counting |
| p=5 | Types a hedge in Today's search (`goa sunset maybe 2022`) | Equal interpretation in the logs (A2) |

**Then:**
1. Download each session's JSON.
2. Drop all five into `/dashboard`.
3. Assert every summary card, table cell and CSV value equals the expected file.
4. Assert **the dashboard's self-check** flags nothing (emitted = recomputed, edgecase §13).

### 8.4 Logging completeness
Every event type in spec §13.2 appears in at least one bot session, with its payload validated by zod. `terms_changed` is debounced at 500 ms. `results_shown.isFirst` is true exactly once per attempt.

### 8.5 Export channels
- **Webhook:** a mock endpoint receives POSTs at the end of each block and at the end of the session. `/api/log` returns 200 when the webhook fails or times out, and the client never waits on it.
- **Download:** the filename is `pinpoint_p{p}_{YYYYMMDD-HHmm}.json` and its contents parse back through the dashboard's schema.
- **Pilot:** before the first real tester, one person outside the segment runs a full session on an iPhone. Check the Sheet row appears, the iOS download hint is clear, and the dashboard reproduces the Sheet's numbers.

### 8.6 Dashboard edge cases (edgecase §13)
A malformed file is listed and skipped; duplicate files are de-duplicated; a duplicate participant number is flagged; incomplete sessions are flagged; n = 0 shows "—"; P0 is excluded; C1 is reported only as the guardrail; the charts are readable in greyscale (values on the bars, plus a pattern).

---

## 9. The study (Part 6): what's measured, and what counts as success

**Pre-registered** in `evals/targets.json` before the first tester (A7). These are the spec §14.2 targets, unchanged:

| Criterion | Target | Kind |
|---|---|---|
| **First-search success, T1–T6** (the stand-in for articulation rate) | Pinpoint ≥ 70%, **and** Pinpoint minus Today's ≥ +30 points | Primary |
| Found within 3 minutes | Pinpoint ≥ 90% | Business-metric stand-in |
| Median time to find (core tasks) | Pinpoint ≤ 60% of Today's | Secondary |
| C1 (control) | Equal success; median ≤ 5 s slower | **Guardrail** |
| Time to first results | Pinpoint's median ≤ 10 s slower | **Guardrail** |
| Ease (SEQ) | Pinpoint ≥ 5.5 / 7, and ≥ 1 point above Today's | Reported beside the primary, never instead of it |
| Preference | ≥ two thirds prefer Pinpoint | Reported, as above |

**Diagnostics** (leading indicators for the deck's metric framework): hint use, maybe use, rescue acceptance, check use, plus the typed first queries themselves.

**Reporting rules:**
- With 3–6 testers, **counts come first** ("5/6 first searches succeeded"); percentages are secondary.
- Findings are labelled **directional**.
- Every task × version cell shows its n.
- A missed target is reported as missed, with the diagnostic that explains it. It isn't re-scoped after the fact.

**Mapping to the production metric framework** (Part 7 of the brief; spec §14.3):
- first-search success → **articulation rate**;
- found within 3 minutes → the **business metric**;
- hint, maybe and rescue use → **leading indicators**;
- control-task time and time to first results → **guardrails**.

---

## 10. Gates

### Before every push to `main`
- `npm test`: typecheck → L1 → `validate-library` → `validate-tasks` (including reachability) → sweep regenerated with no unreviewed diff → L4 §7.1 and §7.3 on a local production build.
- `main` is always demo-able: if it doesn't run, it doesn't merge.

### Gates for each phase (named to match `implementationplan.md`)

| Eval | Phase | Must be green |
|---|---|---|
| **E0** | P0: scaffold, tokens and deploy | The build; the device frame at 375, 390, 768 and 1440 px; a push reaches production unattended; `robots` and `noindex`; the key-leak check wired in |
| **E1** | P1: library (placeholder) | §5.1 in full on the placeholder library; A4's hash committed |
| **E2** | P2: engine | L1 §4.1–§4.8 and §4.10 at 100%; §5.2–§5.4 on the placeholder library; the first sweep generated and reviewed for R1, R3 and R5 |
| **E3** | P3: shell | L3 §6.2–§6.3 for screens 1–9; the claude-in-chrome protocol (§6.6); the route crawl (§7.3) |
| **E4** | **P4: Pinpoint ★** | §7.1 criteria 1–10 and 15; §7.2 walkthrough (draft); §6.4 feature fidelity; the sweep's R2 and R4; error injection (§7.4); GIFs of every demo-critical path |
| **E5** | P5: real photos and AI | §5.1–§5.5 re-run on the real library; the PM's contact-sheet sign-off; §4.9 golden set passes; criteria 13–14; offline (§7.4) |
| **E6** | P6: test flow and dashboard | L5 §8.1–§8.6 at 100%; criteria 11–12; the pilot session |
| **E7** | P7: release | Everything below, including the phone evals (§7.7.1 automated, §7.7.2 by hand on the PM's iPhone in Safari and Chrome, and an Android phone) and the search-bar evals (§7.8) |

### Before the artefact is shown to anyone (E7)
- Every DEMO-CRITICAL item in `edgecase.md` §16 verified individually (the cross-reference in §12).
- L3 bar met (A on the demo-path screens, no C anywhere), signed by the PM.
- `walkthrough.spec.ts` green **against production**, in both time zones.
- Offline and cold-open green; real-device checks on an iPhone and an Android phone.
- Two rehearsed runs of `walkthrough.md` on the presentation hardware.
- A tagged release (`v1.0-demo`); no pushes to `main` after the rehearsal on demo day.

### Before the first tester
- Every TEST-CRITICAL item in `edgecase.md` §16 verified.
- L5 at 100%, the pilot done, `evals/targets.json` committed (A7), and the webhook confirmed live.

---

## 11. Tooling

| Command | Runs |
|---|---|
| `npm test` | typecheck → Vitest (L1, L5 unit) under both time zones → `validate-library` → `validate-tasks` → sweep check → Playwright (L4, L5) on a local production build |
| `npm run sweep` | Regenerates `evals/sweep.md` |
| `npm run validate` | `validate-library` + `validate-tasks` (also run inside `vercel build`) |
| `npm run eval:ai` | The golden set against the real model (by hand; costs a few cents) |
| `npm run e2e:prod` | Playwright against `EVAL_BASE_URL` with `--workers=1` |
| `npm run budgets` | Bundle size, library size, thumbnail sizes, key-leak grep |

The effort stays proportionate: nothing here needs infrastructure beyond Vitest, Playwright and a few Node scripts.

---

## 12. Cross-reference: every critical edge case → the eval that proves it

| `edgecase.md` §16 item | Proved by |
|---|---|
| Demo #1 `rohan wedding` re-parse | §4.2 re-parse stability; §7.1 criterion 5 |
| Demo #2 iOS autocorrect and zoom | §7.5 iOS attributes; real devices |
| Demo #3 the Today → Pinpoint reveal | §7.2 walkthrough; §4.8 equal interpretation |
| Demo #4 time-zone drift | §4.10; §7.5 time zone |
| Demo #5 maybe-date culprit | §4.7 (`maybe 2018 goa`) |
| Demo #6 check nagging and ping-pong | §4.6; §7.1 criteria 1–2 (no check row after a hint) |
| Demo #7 partial places and typos offline | §4.2 D16 rows; the sweep's curiosity queries |
| Demo #8 the AI deleting details, late reshuffles | §4.9 mocked union / late-after-submit tests |
| Demo #9 24 on one screen, the projector | §7.1 criterion 15; §7.5 projector |
| Demo #10 errors, dead taps, cold loads | §7.3; §7.4 error injection |
| Demo #11 honest "not found" | §4.2 `dog`; the sweep |
| Demo #12 rate limiting a room | §4.9 mocked rate-limit test |
| Demo #13 on a real phone (keyboard, viewport, taps, gestures, Ask words) | §7.7.1 PH1–PH12; §7.7.2 real phones |
| Test #1 equal interpretation | §4.8; §7.5; bot p=5 |
| Test #2 first-search metrics | §8.3 bots p=1–3 |
| Test #3 resume and visibility | §8.2 |
| Test #4 version names leaking | §7.1 criterion 12 |
| Test #5 iOS log loss | §8.5 (webhook, pilot) |
| Test #6 dashboard integrity | §8.3, §8.6 |
| Test #7 the library producing each task's failure | §5.1–§5.4 (in the build) |

---

## 13. What this cannot tell us

Stated plainly so it's never overclaimed in the deck.

- **Real autobiographical memory.** Testers remember *Riya's* photo from a 5-second memory moment plus a memory card, not their own life. That tests formulation under a controlled partial memory, which is the segment's failure point. It doesn't test recall itself.
- **Real library scale and real vision quality.** 460 items and authored tags are not 40,000 photos with imperfect understanding. The hint maths scales (it's per candidate set), but its usefulness at real scale is a hypothesis.
- **The survey is simulated** (`analysis.md` §9). The task queries are grounded in it (A1), and the interviews in Part 3 are what make that grounding real.
- **Small n.** 3–6 testers give direction, not significance.
- **Ask Photos** is compiled, not executed (architecture §18). "Works in either search" is shown by construction, not measured.
- **Learning effects** are reduced (counterbalancing, different task sets, practice), not eliminated.

**The prototype's claim stays narrow:**
- this is what it would look like inside Google Photos;
- every number it shows is true;
- on tasks drawn from what Assisted Typers actually typed, here is how first-search success compared.

---

## 14. Open

| Item | Forced by |
|---|---|
| R4's ≥ 80% bar: revisit after the first sweep on the real library | P5 |
| The golden set's ≥ 90% bar, which depends on the chosen model | P5 |
| Whether the sweep report ships as a deck appendix (the survey-query rows are strong evidence) | The deck |
| L3 grades for screens with no capture yet | P3 |
