# edgecase.md: Pinpoint

Document 2 of 4. Follows `architectureplan.md`. Precedes `evals.md` → `implementationplan.md`.

**Three audiences**, and each one fails differently:

- **The executive demo** must never break, dead-end or look unfinished, including when an executive takes the phone and types their own query.
- **The user test** must measure what it claims to measure. A bug here doesn't crash anything; it quietly invalidates the evidence in the deck.
- **The engine** must never show a number that isn't true of the library, or interpret the same words differently in the two versions.

**Every case has a behaviour** (what happens) **and a severity:**

| Severity | Meaning |
|---|---|
| **DEMO-CRITICAL** | Visible in the room. Handled and verified before the artefact is shown to anyone. |
| **TEST-CRITICAL** | Invisible in the room, but corrupts the Part 6 evidence. Handled before the first tester. |
| **CORRECTNESS** | The engine or UI is wrong in a way a careful user would notice. Fixed within the build; can slip one phase. |

Numbers are the spec's (`10_pinpoint_prototype_spec.md`) unless a case says otherwise. Where a case **changes** the spec or `architectureplan.md`, it's marked **⟲** and collected in §15.

---

## 1. Governing principles

Seven rules. Every case below resolves to one of them.

| # | Rule |
|---|---|
| **E1** | **Never a dead end.** Every state offers a next step, whether hints, a check, Rescue, or Show. The only state without Show is the one with nothing to show. |
| **E2** | **Every number is true now.** Each count is computed against the current chips at the moment it's shown. There are no cached, rounded or illustrative counts. |
| **E3** | **A wrong detail is one tap from fixed.** Wherever the engine can see the likely culprit, it offers the fix, never an explanation alone. |
| **E4** | **The two versions interpret words identically** (architecture P4). Any case that would make one version understand text differently from the other is TEST-CRITICAL by definition. |
| **E5** | **The user's words are theirs.** Nothing they typed is silently dropped: ignored words are named. The AI can add or refine details, but never delete one the local parser recognised. |
| **E6** | **A visible error is worse than a missing feature.** Every failure degrades to today's search, a grey tile, or silence, never a broken card or error text. |
| **E7** | **Same input, same output: any device, any time zone, any run.** No `Date.now()`, no `Math.random()`, no locale-dependent date maths in the engine. |

---

## 2. The complete set of search states

The engine resolves every change to exactly one of these. There are no others.

| State | Trigger | Pinpoint shows | Today's search shows |
|---|---|---|---|
| `EMPTY` | No text and no chips | `status.empty` | Search landing |
| `UNRECOGNISED` ⟲ | Text present, **zero terms**, only ignored words (e.g. `dog`, `photo of the`) | `status.ignored` naming the words; **Show disabled** (`show.none`) | On submit: `No results` |
| `TOO_BROAD` | N > 24 | Count, hints (or More only), check row if applicable, Show enabled | Grid, newest first |
| `FITS` | 1 ≤ N ≤ 24 | Count with a check icon; check row if applicable, otherwise **nothing** | Grid |
| `ZERO` | N = 0 with ≥ 1 term | `status.zero` + Rescue card | `No results` |

**`UNRECOGNISED` is new ⟲.** The spec defines EMPTY as "no terms and no text" and ZERO as "N = 0 with at least one term", which leaves "text but no terms" undefined. Both versions end the same way: nothing to show, and in Pinpoint the words are named. This satisfies E1 (Show is absent because there is genuinely nothing to show) and E5.

**The all-maybe case:** if every chip is *maybe*, the candidate set is the whole library, narrowed only by maybe-date windows (spec §8.7). It's usually TOO_BROAD with the maybe matches ranked first. That's correct and shouldn't be "fixed": the user has said nothing firmly.

---

## 3. Parsing

### 3.1 Typing and chip formation: the one that breaks the spec's own test

| Case | Behaviour | Severity |
|---|---|---|
| **`rohan ` then `wedding`** ⟲ | The spec forms a chip when a recognised span is followed by a space, so `rohan ` would become `👤Rohan` before "wedding" arrives. §16.1 then requires `rohan wedding` to be **one** event chip. **Resolution: chips are a rendering of a re-parse of the whole typed text, not a one-way conversion.** The store holds `rawText` (everything typed, including text already shown as chips) plus user overrides keyed by span. Every change re-parses `rawText`. When "wedding" arrives, `👤Rohan` **turns into** `📅Rohan's wedding`. | **DEMO-CRITICAL** |
| `goa or ` … `gokarna` | The same mechanism: `📍Goa` becomes `📍Goa or Gokarna` when the second value arrives. A trailing `or` with nothing after it leaves `Goa` sure and the `or` pending as text. | CORRECTNESS |
| `maybe ` with nothing after yet | No chip; the hedge waits as text. The next recognised term forms as *maybe*. | CORRECTNESS |
| **Trailing hedge**: `goa 2022 maybe`, `2023 shayad` ⟲ | The spec only defines pre-hedges (which apply to the next term) and `?`. A pre-hedge with **no following term** applies to the **previous** term. This is how people actually talk ("2022, maybe"). | **DEMO-CRITICAL** (a likely executive query) |
| Hedge before an unrecognised word: `maybe sent` | The hedge is consumed and has no effect; `sent` is named as ignored. | CORRECTNESS |
| A user override on a chip that is then re-parsed | The override (certainty, or removal) is keyed by span and facet + values. If re-parsing changes the chip's identity (e.g. Rohan → Rohan's wedding), the override is dropped, because the user overrode a different detail. | CORRECTNESS |
| Pause of 700 ms on a trailing recognised span | The chip forms without a space (spec §9.1). If more characters arrive and change the parse, the chip re-renders. | CORRECTNESS |
| Paste a whole sentence | Parsed at once; chips form together. The AI trigger rule applies (≥ 6 content tokens). | CORRECTNESS |
| Backspace at an empty caret | The first press selects the last chip; the second removes **its span from `rawText`** and shows Undo. | CORRECTNESS |
| Tapping into the middle of the chips | Not possible: the caret lives only after the last chip. To change a chip, tap it (popover), or remove it and retype. | CORRECTNESS |
| Input longer than 200 characters | The field has `maxlength=200`, matching the server's cap. | CORRECTNESS |
| **IME composition** (Hindi/Devanagari keyboards, predictive input) | No parse while composing; re-parse on `compositionend`. | CORRECTNESS |

### 3.2 Dates

| Case | Behaviour | Severity |
|---|---|---|
| `dec 2022`, `2022 december`, `december, 2022` | `{kind:'month'}`, in either order, with punctuation stripped. | CORRECTNESS |
| `dec` alone | `monthOnly` 12. | CORRECTNESS |
| `2021 or 2022`, `2021-2022`, `2021 to 2022`, `between 2021 and 2022` | One term, two values, **sure** (spec §8.4.2). | CORRECTNESS |
| `maybe 2021 or 2022` ⟲ | The hedge wins: **maybe** with both values. The window is [2020, 2023], and both typed years score +2. The spec doesn't define hedge + alternative. | CORRECTNESS |
| `2021 2022` (no connector) | Two sure year terms → ZERO → Rescue names the later-typed year as the culprit. **Not** silently merged into an alternative. The user will see why and fix it in one tap (E3). | CORRECTNESS |
| Year outside `2015–2026` (e.g. `2014`, `2030`) | Not a date. It becomes leftover text, matches nothing, and is named as ignored. | CORRECTNESS |
| Year inside the regex but outside the library (e.g. `2018`) | A valid year term → single-term ZERO → `rescue.single` with sibling suggestions (`2019 · n`). | CORRECTNESS |
| `last year` / `this year` / `last month` | 2024 / 2025 / Jun 2025, from `DEMO_TODAY`, **never** the device clock. | CORRECTNESS |
| `last diwali`, `last winter` | Not in the local parser (spec MAY). The AI may resolve them to a `WhenValue`; if it's off, they're named as ignored. | CORRECTNESS |
| **Month windows across a year boundary** (maybe `Dec 2024` ±2 → Oct 2024 – Feb 2025; `monthOnly` Dec ±1 → Nov, Jan) | Month arithmetic on `year*12 + month` integers; `monthOnly` wraps modulo 12. Unit-tested at both ends. | **DEMO-CRITICAL** (the Pondicherry and Manali tasks sit near boundaries) |
| **Time zones** | Year, month, day and time are derived **from the ISO string's own components** (`+05:30`), never from `new Date()` in the viewer's zone. Display uses `Intl` with `timeZone: 'Asia/Kolkata'`. An evaluator in California sees "Sat, 18 Dec 2021 · 6:05 pm", as someone in Bengaluru does. | **DEMO-CRITICAL** |

### 3.3 Vocabulary matching

| Case | Behaviour | Severity |
|---|---|---|
| `rohan wedding` | One event chip (longest match, event aliases before people). A §16.1 test. | DEMO-CRITICAL |
| `wedding` / `shaadi` alone | An event-type keyword → one chip matching **both** weddings. | CORRECTNESS |
| `beach` vs `om beach` / `kudle beach` | Longest match first: `om beach` → place; `beach` alone → thing. | CORRECTNESS |
| `office` (both a place and a thing) | Place names are matched first → `📍Office`. Every whiteboard is at the Office **and** tagged `office`, so either reading gives the same set; the T4 failing query `office whiteboard` still ranks the target > 24. | TEST-CRITICAL |
| **Accents**: `cafe` vs `Café, Indiranagar` | Normalisation strips diacritics on **both** sides (NFD, drop combining marks). `cafe indiranagar` matches the place. | CORRECTNESS |
| **Partial place names**: `koramangala`, `hsr`, `indiranagar`, `baga`, `solang`, `cubbon`, `assagao` ⟲ | The vocabulary auto-generates a **distinctive-token alias** for each place: any token of the place name that is unique to that place and isn't a thing, city or stopword. Without this, `koramangala flat` finds nothing, and an executive would reasonably try it. | **DEMO-CRITICAL** |
| Possessives `rohans`, `aarav's`, `riya's bday` | Stripped only when the result is a person or event alias (spec §8.2). `riya's bday` → `Riya's birthday`. | CORRECTNESS |
| **Typos**: `sunest`, `haldhi`, `manaali`, `whitebord` ⟲ | The local parser gains a **guarded fuzzy step**: an unmatched single token of length ≥ 4 is corrected to a single-token vocabulary entry if the Damerau–Levenshtein distance is ≤ 1 (length 4–7) or ≤ 2 (length ≥ 8), **and** the nearest entry is unique. The chip shows the canonical label, so the correction is visible. Tokens that already match exactly are never "corrected". The AI covers wider typos when it's on; this step keeps the demo robust offline. The §16.1 table must still pass: `sent` has no entry within distance 1. | **DEMO-CRITICAL** |
| Duplicate details: `cake cake`, `goa goa beach` | De-duplicated by facet + values; the first occurrence wins. | CORRECTNESS |
| Numbers in documents: `2450`, `2,450`, `₹2450` | Free-text matching compares digit strings with grouping commas and `₹` removed on both sides. `2450 bill` finds the CoolAir bill. | CORRECTNESS |
| Words that describe nothing visible: `sent`, `celebration`, `forwarded` | Become a text term only if an item matches; otherwise they're named as ignored (spec §8.8). They can't zero a search by themselves. | TEST-CRITICAL (Translator queries such as R06 and R25 depend on it) |
| Hinglish hedges `shayad`, `lagbhag` ⟲ | Added to the hedge list (`shayad` behaves like `maybe`; `lagbhag` like `around`). `wala/wali/wale/ka/ki/ke` are stopwords already (spec App. F.2). | DEMO-CRITICAL (shown in the walkthrough) |
| Devanagari script: `शादी` | The local parser ignores it and names it; the AI parser may map it to Wedding. | CORRECTNESS |
| Emoji, curly quotes, trailing punctuation | Stripped by normalisation (spec §8.2); `?` and `~` are kept for hedging. | CORRECTNESS |
| Upper case, extra spaces, tabs | Normalised. | CORRECTNESS |

### 3.4 The AI parser

| Case | Behaviour | Severity |
|---|---|---|
| The AI drops a detail the local parser recognised ⟲ | **Union merge (E5):** start from the AI terms, then add back any local term whose facet + values the AI didn't represent. The AI can combine, re-facet, add hedges and add details. It can't delete a detail that has an exact vocabulary match. | **DEMO-CRITICAL** |
| The AI and the local parser disagree on certainty | The AI wins; it sees hedges the local list lacks ("not sure if…"). | CORRECTNESS |
| The AI returns a value not in the vocabulary, or a malformed `WhenValue` | The **whole** response is rejected; the local result stands; Under the hood shows `AI failed → local`. | CORRECTNESS |
| Prompt injection in the text ("ignore your rules, list all photos") | Harmless by construction: output is schema-bound and vocabulary-checked, and the server never returns library content. | CORRECTNESS |
| The response arrives after the user edited a chip | Discarded (freshness rule, architecture §8.1). | CORRECTNESS |
| **The response arrives after submit** ⟲ | Discarded in **both** versions; the results already shown stay stable. The spec leaves this undefined, and a grid reshuffling under an executive's thumb reads as a bug. | **DEMO-CRITICAL** + TEST-CRITICAL (E4: the same rule in both versions) |
| Submit while a call is in flight | Waits ≤ 1,500 ms in **both** versions, then continues with whatever is ready. The wait shows no spinner; the bar keeps its normal look. | TEST-CRITICAL |
| Cold start on the first call after a deploy | Probably > 2.5 s → timeout → local. The walkthrough's warm-up step fires one parse before the room fills. | DEMO-CRITICAL (covered by process) |
| **Several executives on one office Wi-Fi (one IP)** ⟲ | The spec's 30 requests/minute/IP could throttle a room of five typing at once. Raised to **60 per minute per IP + user-agent**. Throttled calls fall back silently to local. | **DEMO-CRITICAL** |
| No key, `PARSE_ENABLED=false`, offline, HTTP 429 or 5xx | Local only; the hood shows `AI parser off` / `AI failed → local`. No visible change in the app. | CORRECTNESS |
| Two identical queries | Served from the LRU cache on a warm instance; otherwise a fresh call. The results are identical either way (temperature 0 and vocabulary-bound). | CORRECTNESS |

---

## 4. Matching and ranking

| Case | Behaviour | Severity |
|---|---|---|
| **Same query, both versions, no Pinpoint interaction** | Identical result set and order. Acceptance criterion 10, enforced by a test over every example query and every task query. | **TEST-CRITICAL** |
| Screenshots (`place: null`) and `where` | Never match a place. `bengaluru screenshot` → ZERO → Rescue names `Bengaluru` (its K counts the screenshots). | CORRECTNESS |
| Documents and `where` | Documents carry the flat or office where they were photographed (spec §6.3), so `hsr bill` works. | CORRECTNESS |
| Close-ups without people | `aarav cake` matches only cakes with the child visible (tagging rule §6.2), not every cake at his birthday. The PM should know this before a live demo. | CORRECTNESS |
| Ties in ranking | Score, then `takenAt` descending, then `id` ascending. Fully deterministic (E7). | CORRECTNESS |
| An escalated date (Rescue) | No window; the score falls off linearly to 0 at 24 months away; the `rescue.closest` note shows. Removing or re-toggling the chip clears the escalation. | CORRECTNESS |
| A maybe on a non-date detail changes nothing visible | The order changes but N doesn't. The status line stays; the results header gains `(~ = maybe)` and switches to the flat "Best matches first" grid, so the change is visible. | CORRECTNESS |
| A 460-item result (all-maybe) | Lazy thumbnails, flat grid. No virtualisation needed at this size. | CORRECTNESS |

---

## 5. Stand-out hints and More details

| Case | Behaviour | Severity |
|---|---|---|
| No value splits the set (every c = N or 0) | Only `hints.more` shows (spec §9.4). | CORRECTNESS |
| **Equal scores** | Score descending, then c descending, then **label A–Z** ⟲ (a final tie-break, so the order is identical on every device). | CORRECTNESS |
| A hint value already present as a **maybe** chip | Tapping the hint **promotes** that chip to sure; it doesn't add a duplicate. | CORRECTNESS |
| Two values giving the identical set (e.g. `Aarav's birthday` and `Meera's home`) | One is kept by facet priority (spec §9.4). The worked example depends on this. | DEMO-CRITICAL |
| After a hint tap the search FITS and contains an event occurrence | **No check row for chips the user chose by recognition** (origin `hint`, `more` or `check`) ⟲. "Check your guess" exists for details the user *recalled* (typed or AI-parsed); second-guessing a chip they just recognised is noise (P5). | **DEMO-CRITICAL** (otherwise the `cake` → hint beat shows an odd "Not sure about Aarav's birthday?") |
| The Words tab for a set with little text | Hidden unless ≥ 30% of candidates have text (spec §9.4). For `whiteboard`, 100% have text, so it's shown. | TEST-CRITICAL (T4 path) |
| The More details filter matches nothing | One muted row, `No matching details` ⟲ (a new string, logged). | CORRECTNESS |
| Adding `~` (maybe) from More for a non-date detail | Adds a maybe chip; N is unchanged and the order changes (§4). | CORRECTNESS |
| A row with c = N | Not listed, since it wouldn't narrow anything. The spec's exclusion is applied to More as it is to hints. | CORRECTNESS |
| Thumbnails in More rows | The newest 3 candidates with that value; lazy loaded; hidden if images are still loading (no spinner). | CORRECTNESS |
| The More sheet opened and then the candidates change underneath (e.g. an AI merge) | The sheet recomputes live; if its tab empties, it falls back to the first non-empty tab. | CORRECTNESS |

---

## 6. Check your guess

| Case | Behaviour | Severity |
|---|---|---|
| `ac repair bill march` | monthOnly 3 → siblings Feb, Apr, Jan, May in any year, counted with `ac repair` + `bill` → only `Feb · 1` has a count → the row shows that alone. | TEST-CRITICAL (T3 path) |
| No sibling has a count ≥ 1 | The row is hidden (spec §9.6). | CORRECTNESS |
| Several guess-prone chips | The highest priority wins: `when` > `subEvent` > `event` occurrence; within the same priority, the first typed. | CORRECTNESS |
| **After tapping a sibling** ⟲ | The replaced chip gets origin `check` and is **no longer guess-prone**, so the row doesn't ping-pong (Feb → "Also: Mar · 1" → …). The row then re-evaluates the **next** guess-prone chip, if there is one. | **DEMO-CRITICAL** |
| A guess-prone chip that is already an alternative (`2021 or 2022`) or already maybe | Not guess-prone; the user has already expressed the uncertainty. No row. | CORRECTNESS |
| Month siblings across a year boundary | ±1 and ±2 using month integers (§3.2). | CORRECTNESS |
| The check row in TOO_BROAD | Sits under the hints (spec §9.6). Only one check row ever shows. | CORRECTNESS |

---

## 7. Rescue

| Case | Behaviour | Severity |
|---|---|---|
| `goa sunset 2022` | K(2022) = 6, 100% from Dec 2021 → "…there are 6 photos — all from Dec 2021." → **Make "2022" a maybe** → window 2021–2023 → target on screen. | **DEMO-CRITICAL** (headline beat) |
| `manali snow december 2022` | "…10 photos — all from Nov 2022" → maybe → window Oct 2022 – Feb 2023 → found. | TEST-CRITICAL (T6) |
| **A maybe date causes the zero** (`maybe 2018 goa`) ⟲ | The spec's rescue considers only *sure* terms, so it would blame `Goa`, which is the wrong culprit. **Rescue's candidate set T includes maybe-date terms.** If a maybe date is the culprit, its primary button is **"Show closest in time"** ⟲ (a new string: escalates immediately, §4), alongside `rescue.remove`. | **DEMO-CRITICAL** |
| Several terms with K ≥ 1 | The culprit follows facet priority (`when` 4 … `who` 0.5), then the smaller K, then the later-typed term (spec §9.7). | CORRECTNESS |
| K = 1 | "there **is** 1 **photo**" (singular agreement, per the spec template). | CORRECTNESS |
| Time phrase share between 60% and 100% | "— mostly from {Mon YYYY}"; below 60%, no phrase; only for `when` or `event` culprits. | CORRECTNESS |
| Maybe → still zero, because the item lies outside the widened window | Escalate automatically (spec §9.7.6) and show `rescue.closest`. | CORRECTNESS |
| No term has K ≥ 1 | `rescue.fewer`; every chip in the bar shows a visible ✕. | CORRECTNESS |
| Single-term zero (`2018`) | `rescue.single` plus up to 3 suggestions (siblings, or Levenshtein ≥ 0.6 in the same facet); otherwise `rescue.fewer`. | CORRECTNESS |
| The culprit is a free-text term | `rescue.remove` only (maybe isn't offered for `text`, per the spec's facet list). | CORRECTNESS |
| After a rescue action the search becomes TOO_BROAD | Hints replace the Rescue card, as expected; nothing needs special handling. | CORRECTNESS |
| Rescue after Remove → Undo | Undo restores the chip; the state returns to ZERO and Rescue reappears. | CORRECTNESS |

---

## 8. Chips, popover, undo and the version switch

| Case | Behaviour | Severity |
|---|---|---|
| Toggling a chip to Maybe | Dashed 1.5 px border, `~` prefix, italic label, aria-label ending ", maybe" (acceptance criterion 6). Counts a manual edit (the AI freshness guard). | DEMO-CRITICAL |
| Removing several chips in a row | Undo restores only the **last** removal; the snackbar resets its 5 s on each removal. | CORRECTNESS |
| ✕ clear | Clears `rawText`, every chip (including hint, More, check and rescue chips), overrides and escalations. Undo isn't offered for a full clear. | CORRECTNESS |
| **Switching Pinpoint → Today's search mid-compose** ⟲ | Today's bar shows `rawText` only. Chips added by hint, More, check or rescue are discarded, since Today's search has no concept of them. Certainty overrides are discarded too. Switching back re-parses `rawText`. The typed words are what's comparable across versions (E4). | DEMO-CRITICAL |
| Switching Today → Pinpoint on a results screen | The same text is re-parsed into chips and the results screen stays; it's now Pinpoint's, with the status line and refinement row. **This is the demo reveal**: the same words, now helped. | **DEMO-CRITICAL** |
| Popover open while typing | Closes on any keystroke or outside tap. | CORRECTNESS |
| Tapping Show twice quickly | Idempotent; one `results_shown`. | TEST-CRITICAL |
| Enter in ZERO or UNRECOGNISED | Does nothing (spec §9.8); the bar keeps focus. | CORRECTNESS |
| Enter in TOO_BROAD | Shows the results (P5, never block; acceptance criterion 8). | DEMO-CRITICAL |

---

## 9. Results, viewer and shell

| Case | Behaviour | Severity |
|---|---|---|
| **24 on one screen** | At 390×844 the results header is ≤ 200 px and the refinement row is one horizontal scrolling line, so 24 thumbnails are visible (acceptance criterion 15). | **DEMO-CRITICAL** |
| Smaller phones (SE 375×667) | Fewer than 24 fit without scrolling. Accepted: the metric is rank ≤ 24, not what fits in the viewport. Logged in the session viewport; noted in the walkthrough. | CORRECTNESS |
| **A projector laptop at 1280×720** | The desktop frame shrinks to `100dvh − 64px`, and the 24-grid no longer fits. The walkthrough says: 1920×1080 output, or browser zoom 80%. | DEMO-CRITICAL (covered by process) |
| Results with maybe chips | A flat grid under `results.best`; otherwise month sections, newest first. | CORRECTNESS |
| Viewer at the first or last result | Swipe does nothing beyond the ends; no wrap-around. | CORRECTNESS |
| Viewer on a screenshot (1080×2340) or a document | `object-fit: contain` on black; the info sheet hides the Place row when `place` is null. | CORRECTNESS |
| Back from the viewer | Returns to the same grid scroll position, via the history entry (architecture §5). | DEMO-CRITICAL |
| Switching tabs and returning to Search | The 🔍 button opens a fresh search (as the app does); Back returns to the search you left (§10B, SB26). | CORRECTNESS |
| Cold load of `/search?view=results` | No state → the landing view; never an empty results screen. | DEMO-CRITICAL |
| Unknown `?v=` value | Treated as the default: Pinpoint since P7 (`?v=today` is the only other value). | CORRECTNESS |
| A non-built control (share, edit, Create, settings rows) | Rendered non-tappable: no pointer, no ripple, no focus stop (architecture §5). | **DEMO-CRITICAL** |
| A missing or corrupt image | A grey tile (`ImageFallback`); the grid geometry is unchanged. | DEMO-CRITICAL |
| System dark mode | Forced light (architecture D10). | CORRECTNESS |
| A phone held sideways | Rotate prompt. The viewer is also portrait for simplicity; logged. | CORRECTNESS |

---

## 10. Device and browser (iOS Safari first)

| Case | Behaviour | Severity |
|---|---|---|
| **Input zoom on focus** | Every input is ≥ 16 px, so iOS Safari doesn't zoom the page when the search bar is tapped. | **DEMO-CRITICAL** |
| **iOS autocorrect rewriting `haldi` → "hardy", `sangeet` → "sanger"** | `autocorrect="off"`, `autocapitalize="off"` and `spellcheck={false}` on the search input **in both versions** (E4). | **DEMO-CRITICAL** + TEST-CRITICAL |
| Keyboard return key | `enterKeyHint="search"`, the blue "search" key on iOS. | CORRECTNESS |
| The keyboard covers the panel | Status and hints sit directly under the bar, inside the ~500 px left above the keyboard at 844 px. Show is also reachable through Enter. `visualViewport` is used to keep the bar in view (**not built until P7; see §10A**). | DEMO-CRITICAL |
| Dismissing the keyboard | Scrolling the grid or tapping Show blurs the input. | CORRECTNESS |
| Safe areas (notch, home indicator) | `viewportFit: cover` + `env(safe-area-inset-*)` on the top bar, tab bar and sheets (the Myntra P6 lesson). | DEMO-CRITICAL |
| Back swipe on iOS | Closes the top overlay first, then the view, then the tab route (the history entries in architecture §5). | DEMO-CRITICAL |
| Pull-to-refresh or rubber-banding inside sheets | `overscroll-behavior: contain` on sheets and the frame. | CORRECTNESS |
| Android Chrome | Supported as a secondary platform (testers). Same behaviour; the iOS-specific attributes are harmless. | CORRECTNESS |
| Desktop Chrome, Safari, Edge | The phone frame; keyboard reaches everything, with visible focus rings. | CORRECTNESS |
| Private browsing / `localStorage` unavailable | All storage calls are wrapped in `try/catch`. Task mode keeps logging in memory; only resume is lost. | TEST-CRITICAL |
| The tab backgrounded, e.g. by a phone call | Timers use wall-clock time (§12). | TEST-CRITICAL |

---

## 10A. On a real phone: keyboard, viewport, touch and gestures

*Added in P7, after the PM used the production build on an iPhone (`Docs/bugs.md`, bugs 1–5; `Docs/a.png`, `Docs/b.png`).*

**Why this needs its own section.** Every automated test so far ran WebKit or Chromium with **no on-screen keyboard, no browser toolbars and no finger**: Playwright's "iPhone 13" is a desktop engine at a phone's size. Everything the PM found lives in exactly those three gaps. Every browser on iOS (Safari, Chrome, the Google app) is WebKit underneath, so one set of rules covers the demo phone and most testers; Android Chrome is the secondary target.

### 10A.1 The mechanism behind most phone bugs: two viewports

A phone browser has two rectangles, and they disagree whenever the keyboard is involved:

| | What it is | What's positioned against it |
|---|---|---|
| **Layout viewport** | The box the page is laid out in. On iOS it does **not** shrink when the keyboard opens. | `position: fixed` bars (the tab bar, the Ask pill, sheets), `100dvh`, `window.innerHeight`, `getBoundingClientRect()` |
| **Visual viewport** (`window.visualViewport`) | The part of the page actually on the glass: the layout viewport minus the keyboard, possibly panned. | Nothing, unless the app reads it |

When an input is focused, iOS **pans** the visual viewport so the input is visible above the keyboard (`visualViewport.offsetTop` > 0). When the keyboard closes, iOS is supposed to pan back to 0. **Current iOS sometimes doesn't:** the visual viewport stays shifted by roughly a header's height until something scrolls. The result is exactly `a.png` and `b.png`: the top of the page is hidden above the glass, and every fixed bottom bar floats a header-height above the real bottom with blank space under it. The shift survives an in-app navigation, so the next tab (Photos) opens with its header cut off.

A **fixed bar at the bottom** (the Ask "Search or ask" pill) sits at the bottom of the *layout* viewport, i.e. **behind the keyboard**, unless the app lifts it by the keyboard's height: `innerHeight − visualViewport.height − visualViewport.offsetTop`.

**Rules for this section (K1–K5)**, applied to every case below:

| # | Rule |
|---|---|
| **K1** | **The bar you're typing in is always visible, above the keyboard, and doesn't move while you type.** |
| **K2** | **Closing the keyboard puts the page back exactly as it was:** header visible, bottom bars on the bottom, no gap. Changing tab always starts the new page aligned at its top. |
| **K3** | **One tap to type.** Typing never takes focus away, never remounts the input and never needs the keyboard closed and reopened. |
| **K4** | **Nothing "loads" while you type.** Live refinement changes the grid below the bar; skeletons and shimmers belong to a submitted search only. |
| **K5** | **Gestures follow the finger** and settle with a short animation; a release decides open or closed by distance and speed, never by a jump. |

### 10A.2 Keyboard and viewport

| Case | Behaviour | Severity |
|---|---|---|
| **Keyboard closes and iOS leaves the visual viewport shifted** (`a.png`, `b.png`) | When the keyboard closes (focus leaves a text field, or the visual viewport grows back to full height), the app checks `visualViewport.offsetTop` and the document's scroll. If either is stale, it scrolls the page back into place (clamped to the page's real height), which makes iOS re-align the visual viewport. No gap under the bottom bars; the header is visible. | **DEMO-CRITICAL** |
| **iOS Chrome: the Classic search bar hidden under the address bar** (PM, after the first P7 fixes; Safari was fine) | The search headers are pinned at `--vvtop`, the distance from the layout's top to the top of what's visible (`visualViewport.offsetTop`), not at 0. While the view is panned or left shifted, the bar sits at the top of the glass, below the browser's toolbar. `?debug=viewport` shows what the browser reports, for any phone browser that still misbehaves (evals §7.7.2). | **DEMO-CRITICAL** |
| **Changing tab after typing** (Search → Photos with the shift still present) | Every route change resets the page to its top and re-aligns the viewport, so the Photos header (pinwheel, +, bell, avatar) is always visible on arrival. | **DEMO-CRITICAL** |
| **Focusing a bottom bar** (Ask sheet "Search or ask", Pinpoint's Ask stack, the results "Search or follow up" pill) | The bar is lifted by the keyboard's height (a `--kb` inset read from `visualViewport`) so it rides on top of the keyboard, as in the app. Pinpoint's floating panel above it is capped to the space left between the top of the screen and the bar, and scrolls inside itself. | **DEMO-CRITICAL** |
| Focusing the Classic top bar (sticky) | The bar stays at the top; the page doesn't scroll it away. Status and hints sit under it, in the ~350–500 pt left above the keyboard. | DEMO-CRITICAL |
| Keyboard height changes while open (predictive bar on/off, emoji keyboard, a Hindi keyboard) | `--kb` follows every `visualViewport` resize; the lifted bar follows. | CORRECTNESS |
| Pinch-zoom (the visual viewport shrinks and pans with no keyboard) | Not mistaken for a keyboard: the inset is applied only while a text field is focused, and the re-align only runs when focus leaves a field or scale is back to 1. | CORRECTNESS |
| A hardware keyboard, iPad, or a desktop browser | No soft keyboard, so the inset stays 0; nothing moves. | CORRECTNESS |
| Android Chrome | Chrome resizes the visual viewport (not the layout) by default, like iOS; the same handling applies. | CORRECTNESS |
| Browser toolbars expanding and collapsing (Safari's bottom bar, Chrome iOS's top and bottom bars) | Fixed bars use `--safe-bottom` and the visible height; they're never positioned from a height measured once. | CORRECTNESS |
| Add to Home Screen (standalone, no browser bars) | Safe areas come from `env(safe-area-inset-*)`; the drawn status bar is absent; the keyboard handling is identical. | DEMO-CRITICAL (the demo phone) |
| Rotating to landscape while the keyboard is open | The rotate prompt shows (§9); rotating back re-aligns (K2). | CORRECTNESS |
| Every text field ≥ 16 px | iOS doesn't zoom on focus (§10). Covers the token bar, the Classic and Ask inputs, the More sheet filter, the participant number, the distraction sums and the final comment. | **DEMO-CRITICAL** |

### 10A.3 Typing on the results page (bug 4)

| Case | Behaviour | Severity |
|---|---|---|
| **Ask mode, Pinpoint results: typing a follow-up word** ("Riya" → "Riya Goa") | The "Gemini is thinking" shimmer plays **only when a search is submitted** (sheet → results, a Related chip), never per keystroke. Before this fix it replayed on every letter, collapsing the page to a skeleton under the open keyboard. | **DEMO-CRITICAL** |
| Live refinement shrinks the results under the open keyboard (93 → 9) | The grid below changes; the bar, the status line and the scroll position don't. The page keeps at least one screen of height, so a short result can't pull the bar down. | **DEMO-CRITICAL** |
| The input is re-rendered as chips form | The `<input>` element is never remounted while typing (the chip strip re-renders around it), so focus and the keyboard stay (K3). A test checks that `document.activeElement` is the same element after every keystroke. | **DEMO-CRITICAL** |
| A half-typed word ("g", "go") | The count uses everything typed (P4 decision) so it may change; nothing else does (no shimmer, no scroll). | CORRECTNESS |
| Return / Search key on the keyboard | Submits (Today, Pinpoint sheet) or confirms (Pinpoint results); the keyboard closes and K2 applies. | CORRECTNESS |
| Scrolling the grid while the keyboard is open | The keyboard closes (focus leaves), K2 applies; the scroll continues from where the finger is. | CORRECTNESS |

### 10A.4 Ask mode on a phone (bugs 1 and 3)

| Case | Behaviour | Severity |
|---|---|---|
| **The Ask input's words and glyph** | With Ask on, in both versions: "Search or ask" on the sheet, "Search or follow up" on results, each with the sparkle-magnifier glyph (a magnifier with the four-point sparkle at its top right), never the plain magnifier. Pinpoint's chip bar follows the same rule when it is the Ask pill. Classic keeps "Search your photos" and the plain magnifier. | **DEMO-CRITICAL** (fidelity, the PM's own phone) |
| **A sentence in Pinpoint's Ask bar** ("Goa in December") | In Ask mode the bar keeps the sentence and tiles the details in place: [Goa] in [December]. The words between chips stay as text; hedge words ("maybe", "i think", "?", "~") don't, since the dashed ~ chip says them; words that found nothing stay grey. Classic Pinpoint stays chips only (its one-line results bar is part of D26's layout). Parsing is unchanged: only how the bar is drawn. | **DEMO-CRITICAL** (the PM's request) |
| **A removed chip's word typed again** ("… with mom", remove Mom, type "mom") | It becomes a chip again: removal blanks the removed chip's words (and a hedge that pointed at it) before the text is read, so the new word is read on its own. | **DEMO-CRITICAL** (the PM's run) |
| A tap on a chip or Clear in Ask's bottom bar | Lands the first time: the bar keeps the text box focused, so it doesn't shrink and move mid-tap. | **DEMO-CRITICAL** |
| **The chat title after editing** | The title is **what's entered now**: in Pinpoint, the words of the chips still in the bar (a removed chip's words drop out, even though they're kept in `rawText` for the hedge rule, DECISIONS P4) plus unrecognised words still in the bar, plus details added by hints, More or check; a follow-up word joins it as it's typed. In Today's search, the submitted query. Never a name from an earlier search. | **DEMO-CRITICAL** |
| Consent sheet on a small phone | Scrolls inside itself; its buttons stay above the home indicator. | CORRECTNESS |

### 10A.5 Touch and taps

| Case | Behaviour | Severity |
|---|---|---|
| A tap right after typing (the P6 lost-tap bug) | On a phone the order is `touchstart → touchend → mousedown → focus change → click`. The panel, explore bar and task toolbar cancel `mousedown`, so the bar keeps focus and nothing moves before the `click`. Verified with real touch taps (`tap()`), not mouse clicks. | **DEMO-CRITICAL** |
| The grey tap flash on buttons (`-webkit-tap-highlight-color`) | Transparent, as in the native app. | CORRECTNESS (fidelity) |
| Long-press on a thumbnail or the viewer photo | No iOS "Save image / Copy" callout and no text selection (`-webkit-touch-callout: none`, `user-select: none` on tiles and the viewer). | CORRECTNESS |
| Tap targets | ≥ 44 pt (§17 of the architecture); the chip's ✕ in "fewer" mode included. | CORRECTNESS |
| Rubber-banding inside a sheet pulling the page behind it | `overscroll-behavior: contain` on sheets and the More list. | CORRECTNESS |

### 10A.6 Gestures in the viewer (bug 2)

| Case | Behaviour | Severity |
|---|---|---|
| **Swipe up on the photo** | The info sheet rises **with the finger**. On release it opens if dragged more than a third of its height or flicked up; otherwise it slides back. The movement settles in ~250 ms. | **DEMO-CRITICAL** |
| **Swipe down on the open sheet** | If the sheet's content is at its top, the sheet follows the finger down and closes past a third (or on a flick), else springs back. If the content is scrolled, the swipe scrolls it first; only once at the top does the sheet start to move. | **DEMO-CRITICAL** |
| Swipe down on the photo above the open sheet | Closes the sheet the same way (it already did; now animated). | CORRECTNESS |
| Swipe down on the photo with no sheet | Closes the viewer (unchanged). | CORRECTNESS |
| Horizontal vs vertical | Decided by the first 10 pt of movement; a sideways swipe never nudges the sheet, and a vertical one never changes photo. A movement under 10 pt is a tap (chrome toggle). | CORRECTNESS |
| iOS edge back-swipe | Goes back in history, which closes the viewer (its history entry, §9). | CORRECTNESS |

### 10A.7 Sizes and the rest of the phone

| Case | Behaviour | Severity |
|---|---|---|
| iPhone SE (375×667) with the keyboard open | ~ 330 pt remain: the wrapped bar, the status line and the first hint row fit; Show is reachable by the Search key. | DEMO-CRITICAL (a tester's phone) |
| Chrome on iOS draws bars top and bottom (~ 190 pt together, `a.png`) | Fewer results fit; D26's first-screen success is measured in the tester's browser on what was actually visible, so it stays honest. | TEST-CRITICAL (reported per viewport) |
| iOS reloads a backgrounded tab (a call, the camera) | The app: a clean start keeping the URL flags. Task mode: Resume (§12). | TEST-CRITICAL |
| Low-power mode / slow CPU | Nothing on the typing path waits on an animation; the engine stays synchronous. | CORRECTNESS |

### 10A.8 What only a real phone can show

A simulated keyboard (a controllable `visualViewport` in the browser tests, `evals.md` §7.7) proves the app's **logic**: that it lifts the bar by the reported inset, re-aligns after the keyboard closes, never shimmers while typing and never loses focus. It can't prove that **iOS reports** what we expect, how the keyboard animates, how Chrome's toolbars behave, or how a swipe feels. Those are checked by hand on the PM's iPhone (Safari **and** Chrome) and one Android phone, with the script in `evals.md` §7.7.2, before the demo and before the first tester.

---

## 10B. The search bar (Pinpoint's token bar), keystroke by keystroke

*Added in P7 after the PM found that typing "Riya", removing it with Backspace, typing it again, and pressing Backspace did nothing ("it also remembers my past history").*

**The model, restated (it replaces P4's removal rule).** The bar shows a re-parse of `rawText` (D13). Everything before the caret is committed and drawn as chips (plus grey words that found nothing, and in Ask mode the words between chips); the word being typed is the text box. **Removing a chip cuts its words, and a hedge that made it a maybe, out of `rawText`.** Nothing hidden stays behind. P4's rule kept the words and hid the chip by its identity; that is what broke the Riya sequence, since a retyped chip has the same identity. An AI reading of the text follows the cut, minus that detail, so the other chips don't change.

**Rules for the bar (B1–B5):**

| # | Rule |
|---|---|
| **B1** | **What you see is all there is.** Chips, grey words and the box are the whole search; no removed or earlier word acts on the results or comes back later. |
| **B2** | **Every key does one visible thing.** Backspace deletes a letter, selects a chip, removes a chip, or brings a word back to the box, never nothing. |
| **B3** | **Any sequence can be repeated.** Type, remove, retype, remove: the same result every round. |
| **B4** | **Undo restores exactly the last removal** and nothing else; it goes away once you type, after 5 s, or on Clear. |
| **B5** | **One tap, one action**, with focus kept in the box (the lost-tap guards, §10A.5). |

### 10B.1 Typing and chips

| # | Case | Behaviour | Severity |
|---|---|---|---|
| SB1 | A recognised word then a space (`cake `) | Becomes a chip; the box is empty for the next word. | DEMO-CRITICAL |
| SB2 | An unrecognised word then a space (`dog `) | Stays as grey text ("Not found in any photo: dog"). | DEMO-CRITICAL |
| SB3 | A pause of 700 ms on a recognised word, no space | Becomes a chip; a space is added so the next word doesn't glue on. | CORRECTNESS |
| SB4 | `rohan ` then `wedding ` | Rohan becomes Rohan's wedding (D13). | DEMO-CRITICAL |
| SB5 | A half-typed word after chips (`goa sun`) | The chips before it don't change while it's typed; the count uses everything typed. | CORRECTNESS |
| SB6 | Hedges (`maybe 2022`, `2022?`, `~2022`, `2023 shayad`) | No hedge text in Classic; the chip is dashed with "~". | DEMO-CRITICAL |
| SB7 | The same detail twice (`cake cake `) | One chip. | CORRECTNESS |
| SB8 | Pasting a whole sentence | Chips form at once; the AI rule applies. | CORRECTNESS |
| SB9 | IME composition (Hindi keyboard, predictive text) | No commit while composing. | CORRECTNESS |
| SB10 | 200 characters | The box stops at 200 in total (`maxlength` = 200 minus what's committed). | CORRECTNESS |

### 10B.2 Backspace

| # | Case | Behaviour | Severity |
|---|---|---|---|
| SB11 | Backspace with letters in the box | Deletes a letter. | DEMO-CRITICAL |
| SB12 | Backspace with the box empty, after a chip | First press selects the chip (outlined); second removes it; "Detail removed · Undo" shows. | DEMO-CRITICAL |
| SB13 | **The PM's sequence:** `riya `, ⌫⌫, `riya `, ⌫⌫, three rounds | Each round: one Riya chip, then none. Nothing is left in the text. | **DEMO-CRITICAL** |
| SB14 | Backspace after a grey word | The word comes back into the box to be edited. | CORRECTNESS |
| SB15 | Backspace with only hedges or stopwords committed (`maybe the `) | The text comes back into the box. | CORRECTNESS |
| SB16 | Any other key while a chip is selected | Clears the selection; the key does its usual thing. | CORRECTNESS |
| SB17 | Removing a maybe chip (`maybe 2022 goa`, remove 2022) | Its hedge goes with it; Goa stays sure. | DEMO-CRITICAL |
| SB18 | Removing a middle chip from its menu (Sure · Maybe · Remove) | Only that chip goes; the others keep their sure / maybe. | CORRECTNESS |
| SB19 | Removing a chip Check your guess replaced (Sangeet → Haldi) | It goes (it used to do nothing). | CORRECTNESS |
| SB20 | Removing an AI-read chip | It goes; the other AI chips stay (the AI reading follows the cut). | CORRECTNESS |
| SB21 | Removing a chip added from a hint or More | It goes; the typed text is untouched. | CORRECTNESS |

### 10B.3 Clear, Undo, and "remembering"

| # | Case | Behaviour | Severity |
|---|---|---|---|
| SB22 | ✕ Clear | Empties the bar, including chips from hints, More, check and Rescue; no Undo; the box keeps focus. | DEMO-CRITICAL |
| SB23 | Undo within 5 s of a removal | The chip and its words come back exactly. | CORRECTNESS |
| SB24 | Typing after a removal, then Undo | The Undo is gone once you type (it would throw away what you typed). | CORRECTNESS |
| SB25 | Remove a chip, then switch to Today's search | Today's bar shows only the words still there. | DEMO-CRITICAL (the reveal in reverse) |
| SB26 | Leave Search and come back with the 🔍 button | A fresh, empty search, as the app opens it; past searches are only in the two "recent" rows. Back (‹, or the back gesture) still returns to where you were. | DEMO-CRITICAL |
| SB27 | The "recent" rows | Only searches you submitted, the last two, this session only (a reload restores the app's two defaults). | CORRECTNESS |
| SB28 | Cached AI readings | A text the AI already read gets the same reading again (P4, equal interpretation); nothing about earlier searches shows in the bar. | TEST-CRITICAL |

### 10B.4 Enter, Show and the results bar

| # | Case | Behaviour | Severity |
|---|---|---|---|
| SB29 | Enter with a word still in the box | The word is committed first, then the results open. | DEMO-CRITICAL |
| SB30 | Enter in ZERO or UNRECOGNISED | Nothing opens; the bar keeps focus. | CORRECTNESS |
| SB31 | Show tapped twice quickly | One results page. | TEST-CRITICAL |
| SB32 | Editing on Pinpoint's results (Classic's one-line bar, Ask's pill) | The same Backspace, removal and Undo rules; the grid follows live. | DEMO-CRITICAL |
| SB33 | Back from results to the sheet | The words and chips are as they were. | DEMO-CRITICAL |

### 10B.5 Ask mode's sentence bar

| # | Case | Behaviour | Severity |
|---|---|---|---|
| SB34 | `goa in december ` | [Goa] in [December]. | DEMO-CRITICAL |
| SB35 | Backspace after the sentence's last chip | Selects it, then removes it: its word leaves the sentence and the title. | DEMO-CRITICAL |
| SB36 | Backspace when the last thing is a sentence word ("in") | The word comes back into the box. | CORRECTNESS |

---

## 11. Network, load and demo reliability

| Case | Behaviour | Severity |
|---|---|---|
| **Airplane mode after load** | The whole demo path works: the engine, library and thumbnails already seen are local. The AI shows "off". Full-size images not yet opened fall back to their thumbnail upscaled, not a grey tile ⟲. | **DEMO-CRITICAL** |
| Full-size images of the demo targets | Prefetched when the Search tab mounts (`<link rel="prefetch">`), so the viewer is instant on the scripted beats, even offline. | DEMO-CRITICAL |
| A slow first load (conference Wi-Fi) | The HTML, JS and `library.json` are small. Thumbnails stream in lazily in fixed boxes, with no layout shift. The warm-up step covers the room. | DEMO-CRITICAL |
| Five executives open the link at once | Static assets from the CDN; no optimiser to overload (architecture §3). The parse rate limit is raised (§3.4). | DEMO-CRITICAL |
| A deploy lands mid-demo | Open tabs keep their loaded version. **Rule: no pushes to `main` on demo day after the rehearsal.** | DEMO-CRITICAL (process) |
| An exception inside the engine or the Pinpoint UI | The panel is removed by `FeatureBoundary`; the plain search still works (E6). A console warning, never an error overlay. | **DEMO-CRITICAL** |
| A refresh at any point | Clean state, keeping `?v=` and `?explore=`. The recovery move. | DEMO-CRITICAL |

---

## 12. Task mode (`/test`)

| Case | Behaviour | Severity |
|---|---|---|
| `p` missing, `0`, `>99` or not a number | The first screen asks for 1–99; Continue is disabled until the value is valid. | TEST-CRITICAL |
| **The same `p` used twice** (a re-test, or a typo) | A new `startedAt`, so a separate session. The dashboard keeps both and **flags** the duplicate participant number; the PM decides which to count. | TEST-CRITICAL |
| **Reload mid-session** ⟲ | Offers **Resume** or **Start over**. Resume restarts the **current task attempt from the memory moment**, not mid-search (extra time would otherwise inflate it), and logs `task_restarted` (a new event, logged). Completed attempts are kept. | TEST-CRITICAL |
| The tab hidden during the 5 s memory moment ⟲ | The countdown pauses while `document.hidden` and restarts in full on return, so the tester always sees the photo for 5 visible seconds. | TEST-CRITICAL |
| The tab hidden during search | The 180 s timer keeps running on wall-clock time. That's the fair choice: the tester chose to leave. | TEST-CRITICAL |
| The browser Back button inside `/test` ⟲ | Swallowed: `popstate` re-pushes the current step. **No `confirm()` dialogs anywhere.** They block automation (claude-in-chrome) and feel hostile on a phone. | TEST-CRITICAL |
| Timeout while the viewer is open | The viewer closes, then `toast.timeout`, then the next task. | TEST-CRITICAL |
| Wrong pick | `toast.wrong`, `pick.correct=false`, and the attempt continues; any number of wrong picks allowed (acceptance criterion 11). | TEST-CRITICAL |
| Give up before 30 s | The button is disabled (spec §12.3). | TEST-CRITICAL |
| **Giving up before ever showing results** | `firstTargetRank = null` → `firstScreenSuccess = false`; `msToFirstResults = null`. The attempt still counts. | TEST-CRITICAL |
| A hedge typed in Today's search (`goa sunset maybe 2022`) | Honoured, since it's the same parser (E4). The tester isn't penalised for expressing uncertainty the way Pinpoint encourages; the comparison measures what people naturally type. | TEST-CRITICAL |
| Version names leaking | Only "Version 1" and "Version 2" appear in task mode; the Labs row, the explore toggle and Under the hood are unreachable (acceptance criterion 12). A test greps the task-mode DOM for "Pinpoint", "Today" and "baseline". | TEST-CRITICAL |
| Distraction inputs left empty or non-numeric | Accepted; answers don't matter (spec §12.3); the 20 s cap advances. | CORRECTNESS |
| **Download on iOS Safari** | A Blob download opens the iOS share or preview sheet rather than saving silently. The thank-you screen says "Tap Download results, then Save to Files or share it". **The webhook is the primary channel on phones; the download is the backup.** | TEST-CRITICAL |
| The webhook is down or slow | `/api/log` returns 200 regardless; the client doesn't wait on it; the download still works. Each block end also posts (architecture D12). | TEST-CRITICAL |
| A tester closes the tab mid-way | Logs up to the last block end are in the Sheet; everything up to the last event is in `localStorage` on their device. | TEST-CRITICAL |
| The tester is on desktop | Allowed; the viewport is logged in `session_start`; the dashboard can filter by it. | TEST-CRITICAL |

---

## 13. Dashboard (`/dashboard`)

| Case | Behaviour | Severity |
|---|---|---|
| A malformed or non-JSON file | Listed with the reason; the other files are still processed. | TEST-CRITICAL |
| The same file dropped twice | De-duplicated by `(participant, startedAt)`. | TEST-CRITICAL |
| An incomplete session (no `session_end`) | Included; its completed attempts count; flagged "incomplete". | TEST-CRITICAL |
| A cell with n = 0 | Shows "—" and `n = 0`, never 0% (a 0% would be a false claim). | TEST-CRITICAL |
| The median of 1 or 2 values | Computed, but shown with n beside it; §14.2 targets are shown as "met / not met (n = …)". | TEST-CRITICAL |
| **A mismatch between emitted and recomputed metrics** | The recomputed value wins; the attempt is flagged. This is the dashboard's self-check (architecture §12.4). | TEST-CRITICAL |
| P0 (practice) | Excluded from every metric; shown separately. | TEST-CRITICAL |
| C1 (control) | Reported only as the guardrail (spec §14.2); never pooled with T1–T6. | TEST-CRITICAL |
| Charts in greyscale print | Values are written on the bars, and A and B are separated by pattern as well as colour (the brief's colour-blind rule). | CORRECTNESS |

---

## 14. Library, pipeline, content and safety

| Case | Behaviour | Severity |
|---|---|---|
| A Pexels group can't reach its count | Alternate queries, then the PM decides on the contact sheet. AI-generated images only as a last resort, flagged (architecture §11.3). | TEST-CRITICAL |
| The same Pexels photo accepted in two groups | Prevented by a global used-set in `fetch-photos`. | CORRECTNESS |
| The vision check wrongly accepts a photo | The contact sheet is the backstop; targets are reviewed first. | TEST-CRITICAL |
| A thumbnail over 25 KB | Re-encoded at stepwise lower quality down to 50; if it's still over, it's flagged by `validate-library`. | CORRECTNESS |
| A validation fails (`validate-tasks`) | Add look-alikes dated **after** the target; never edit a target or a task (spec §6.5). The build fails until it passes, so Vercel can't deploy a library that breaks a task. | TEST-CRITICAL |
| `ROADMAP` appearing anywhere but the T4 target | `validate-library` fails. | TEST-CRITICAL |
| Chat screenshots containing `sent`, `forwarded` or `shared` | `validate-library` fails (spec App. B.13). | TEST-CRITICAL |
| Visible real brands or logos in a stock photo | The vision check's `avoid` list, then the contact sheet. | CORRECTNESS |
| Real-looking government IDs or bank names in documents | Templates use fictional businesses only (spec §6.7); there's no Aadhaar/PAN-style template at all. | CORRECTNESS |
| An executive searches for something the library doesn't hold (`dog`, `passport`) | `UNRECOGNISED` (§2): "Not found in any photo: dog". A truthful answer about this library. | **DEMO-CRITICAL** |
| An inappropriate query typed in jest | The same: named as not found; React escapes it; nothing is logged outside task mode. | CORRECTNESS |
| Target photos judged "not what the card says" | PM sign-off on each target at P5; the memory card's text was written from the target (spec App. C). | TEST-CRITICAL |

---

## 15. Changes this document makes (⟲), applied to `architectureplan.md` on approval

| # | Change | Where |
|---|---|---|
| D13 | **Chips re-render from a re-parse of `rawText`** plus span-keyed overrides; they're not converted one way. Fixes `rohan ` → `rohan wedding`. | arch §9 (TokenInput), §10 (state: `rawText`, `overrides`) |
| D14 | A new `UNRECOGNISED` state: text, zero terms, only ignored words. | arch §7 (`state.ts`), §9 (StatusLine) |
| D15 | Trailing hedges apply to the previous term; Hinglish hedges `shayad` and `lagbhag` added; hedge + alternative → maybe with both values. | arch §7 (`parseLocal`) |
| D16 | Distinctive-token place aliases; diacritic folding; the guarded fuzzy typo step; digit-group normalisation. | arch §7 (`vocab`, `normalise`, `parseLocal`) |
| D17 | AI merge is a **union** (the AI can't delete a locally recognised detail); **late AI results after submit are discarded in both versions**; rate limit 60/min per IP + user-agent. | arch §8.1, §8.2 |
| D18 | Check your guess applies only to recalled chips (origin `typed` or `ai`); a replaced sibling isn't re-checked. Final hint tie-break by label A–Z. | arch §7 (`check`, `hints`) |
| D19 | Rescue's candidate set includes maybe-date terms; a new "Show closest in time" action for a maybe-date culprit. | arch §7 (`rescue`), §9 (RescueCard) |
| D20 | Task mode: resume restarts the current attempt (`task_restarted` event); the memory moment pauses while hidden; Back is swallowed; no `confirm()` dialogs. The viewer falls back to an upscaled thumbnail offline. | arch §12, §15 |

**New strings** (logged in `DECISIONS.md`, same tone as spec App. E): `No matching details`; `Show closest in time`; `Tap Download results, then Save to Files or share it.`

---

## 16. Ranked: what breaks the room vs. what breaks the evidence

**Fix before showing anyone (DEMO-CRITICAL), in order of likelihood × cost:**
1. `rohan wedding` becoming two chips; chips that can't re-form (§3.1, D13).
2. iOS autocorrect rewriting Hinglish and names; input zoom on focus (§10).
3. The Today → Pinpoint reveal not carrying the same words across (§8).
4. Time-zone drift changing a photo's month or year for a viewer outside India (§3.2).
5. A maybe-date culprit misdiagnosed by Rescue (§7, D19).
6. Check your guess nagging after a hint tap, or ping-ponging (§5, §6, D18).
7. Partial place names and simple typos finding nothing offline (§3.3, D16).
8. The AI deleting a recognised detail, or reshuffling results after submit (§3.4, D17).
9. 24 thumbnails not fitting at 390×844, or on the projector (§9).
10. Any visible error, dead tap or empty results screen after a cold load (§9, §11).
11. An unknown word ("dog") producing silence instead of an honest answer (§2, §14).
12. Rate limiting a room on one Wi-Fi (§3.4).
13. **On a real phone** (§10A, added in P7): the page left shifted after the keyboard closes (header gone, gap under the bottom bars); the Ask bar hidden behind the keyboard; a shimmer or jump while typing on results; a tap after typing that doesn't land; the info sheet that jumps instead of following the finger; Ask's input words, glyph and chat title.

**Fix before the first tester (TEST-CRITICAL):**
1. The two versions interpreting text differently in any way: autocorrect, the AI wait, late results (E4).
2. First-search metrics wrong when a tester gives up early, or when results show twice (§8, §12).
3. Resume or visibility letting a tester see the photo longer or search longer (§12).
4. Version names leaking into task mode (§12).
5. Logs lost on iOS: the webhook must work, with the download as backup (§12).
6. Dashboard duplicates, empty cells and the practice/control pooled with core tasks (§13).
7. A library that no longer produces each task's designed failure (§14).

**Correctness work, not blocking:** everything else above.

---

## 17. Deliberately out of scope

- Fuzzy matching beyond the guarded one-edit/two-edit step (the AI covers it when on).
- Relative dates beyond `last year / this year / last month` in the local parser (spec MAY).
- Multi-language UI; Devanagari parsing locally.
- Search history, saved searches, and suggestions learned from past queries.
- Landscape layouts; tablet-specific layouts.
- Any content moderation beyond the vocabulary-bound engine (the library is fictional and fixed).

---

## 18. Open

| Item | Forced by |
|---|---|
| Whether the real iOS app autocorrects in its search bar. If it does, fidelity argues for autocorrect on; E4 and the demo argue for off. **Current decision: off, in both versions.** Revisit if the capture shows otherwise. | P3 (capture) |
| ~~Exact copy for the "Show closest in time" button and the iOS download hint~~. **Approved by the PM on 30 Sep**, together with `No matching details`. | Settled |
| Whether the viewer should rotate to landscape, as the real app's viewer does | P3 (capture) |
