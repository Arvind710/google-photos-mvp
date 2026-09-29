# Pinpoint: prototype build spec

| | |
|---|---|
| **Product** | Pinpoint: a search concept that helps people find a photo they only partly remember |
| **Written for** | Claude Code, which will build and deploy the prototype |
| **Written by** | The PM (case study: Google Photos, Core Experience) |
| **Version** | 1.0, 29 Sep 2026 |
| **Deploy by** | 4 Oct 2026, leaving time for user tests before the 7 Oct submission |
| **Related docs** | `05_assisted_typers_survey.md`, `06_assisted_typers_hypotheses.md`, `08_SIMULATED_analysis.md`, `09_solutions.md` |

---

## 0. How to use this document

- **MUST** means required. **SHOULD** means build it unless it blocks a MUST. **MAY** means only if time allows.
- **Build only what's written here.** If something isn't specified, use the defaults in §20. If a MUST turns out to be impossible, stop and ask the PM, and propose an alternative.
- **Log deviations.** Record every deviation or judgment call in `DECISIONS.md` at the repo root.
- **Use exact copy.** All user-facing text MUST come from Appendix E. Don't invent copy.
- **Match the numbers.** Every number in this document (thresholds, weights, sizes, counts) is deliberate. Use it exactly unless a validation script proves it wrong; in that case, log the change in `DECISIONS.md`.

### Glossary

| Term | Meaning |
|---|---|
| **Detail / term** | One thing the user remembers, as the search understands it: a person, place, event, sub-event (e.g. Haldi), date, thing, word in the photo, or kind (photo, screenshot, document). |
| **Sure / maybe** | Every term has a certainty. A *sure* term filters results. A *maybe* term only ranks them, or for dates filters to a widened window (§8.7). |
| **Candidate set (N)** | The items that match all *sure* terms and all date windows. N is its size. |
| **One screen** | The first **24** results. That's 4 columns × 6 rows of thumbnails on a 390×844 phone viewport. Constant `ONE_SCREEN = 24`. |
| **First search** | The first results screen shown in a task attempt, after the user presses Enter or "Show photos." |
| **First-search success** | The target photo's rank in the first search is ≤ 24. This is the prototype's stand-in for the **articulation rate**. |
| **Today's search** | The baseline condition: the same engine without Pinpoint's features (§10). Also called "condition A." |
| **Pinpoint** | The hero condition ("condition B"). |

---

## 1. Context

- **Business metric:** the percentage of users who successfully retrieve a photo they remember but can't precisely describe when they start searching.
- **Product outcome:** the articulation rate, meaning first searches that surface the photo within the first screen.
- **Target segment:** **Assisted Typers**. They remember a photo only partly and type easily, but their first search doesn't bring the photo up.
- **Provisional root cause** (from simulated data, `08_SIMULATED_analysis.md`): the search leaves people with a partial memory to decide on their own which of their remembered details will single out the photo, and how firmly to state each one. So they either:
  - **guess**, typing a detail they're unsure of as a fact, which rules the photo out (mostly dates: "goa beach 2022" when it was 2021); or
  - **type a generic word**, leaving out what they remember, which buries the photo ("cake," "bill," "notes").
- **Key insight:** people who succeed don't type *longer* searches. They include **one distinctive detail**: a person, a landmark, or a specific document.
- **Where the intelligence is.** Pinpoint does three jobs that need AI or algorithmic reasoning:
  1. **Understand the typed memory:** turn free text, including Hinglish and hedges like "maybe" or "2021 or 2022," into structured details, each with a certainty.
  2. **Know the library:** work out which of the details the user might remember would single out a photo in *this* library (information-theoretic hints).
  3. **Diagnose the miss:** when nothing matches, work out which detail is most likely wrong, and fix it in one tap.

**The prototype must prove this:** on representative retrieval tasks, Pinpoint raises first-search success compared with Today's search, without slowing down easy searches.

---

## 2. Product definition

**One line:** Pinpoint helps people who only partly remember a photo turn what they do remember into a first search that finds it.

**How it works.** As the user types, Pinpoint turns what they type into editable detail chips, each marked *sure* or *maybe*. It shows a live count of matching photos, then responds to one of three states:

| State | When | What Pinpoint does |
|---|---|---|
| **Too broad** | N > 24 | Suggests details from *this* library that would narrow the results (**Stand-out hints**, §9.4). |
| **Fits** | 1 ≤ N ≤ 24 | Confirms it fits on one screen. If the search includes a guess-prone detail (a date or a wedding function), shows the nearby alternatives (**Check your guess**, §9.6). |
| **Zero** | N = 0 | Says which detail is most likely wrong and offers to make it a maybe or remove it (**Rescue**, §9.7). |

**Design principles** (use these to settle any UI question not covered here)
1. **Recognition over recall.** Show options people can recognise, like names, events, titles and counts, instead of asking them to recall more.
2. **Never force a guess.** Any detail can be "maybe." Uncertainty is a first-class input.
3. **Show the library's shape.** Counts on everything, so people see what their words do.
4. **Never block.** The user can always search with what they've typed. Suggestions are optional.
5. **No extra effort.** Taps replace typing. Nothing appears when the search already fits on one screen and has no guess-prone detail.

---

## 3. What changed from the earlier Pinpoint idea (improvements)

1. **Typed words become editable chips,** each sure or maybe, not just suggestions below the box. This makes "maybe" usable on what people actually typed.
2. **A live count with a one-screen target** (≤ 24 is "fits on one screen"). It gives feedback before searching, which addresses H7 (failed searches don't teach) in the moment.
3. **Three states instead of one:** Too broad → hints; Fits → check your guess; Zero → rescue.
4. **"Check your guess"** shows nearby dates and sibling wedding functions, so recognition can correct a wrong recall *before* searching. This folds in lightweight versions of Life Anchors and Memory Check.
5. **A "More details" sheet** lists every value in a category, such as all whiteboard titles, for when the right detail is rare and wouldn't make the top hints.
6. **Hints are ranked** by expected information × how memorable the category is. They're de-duplicated, spread across categories, and labelled with counts.
7. **A fair comparison:** both conditions use the same engine and the same interpretation, so only Pinpoint's features differ.
8. **A built-in test harness** with memory moments, counterbalancing, logging and a results dashboard.
9. **An "Under the hood" drawer** shows evaluators the AI's working: parsed terms, hint scores and the rescue analysis.

---

## 4. Scope

| Priority | Feature |
|---|---|
| **MUST** | Demo library of about 460 items with metadata (§6) · Shared search engine with local parser (§8) · Pinpoint features: token input with sure/maybe chips, live count, three states, Stand-out hints, More details sheet, Check your guess, Rescue, results screen (§9) · Today's search baseline (§10) · Explore mode with condition toggle and example searches · Under the hood drawer (explore mode only) · Task mode with tutorial, memory moments, counterbalancing, timer, post-test questions (§12) · Logging + JSON download (§13) · Dashboard that reads session files (§14) · Task validation script (§16) · Deployed public URL (§18) · Credits and disclaimer pages |
| **SHOULD** | AI parser via `/api/parse` with local fallback (§8.5) · Real photos from Pexels plus rendered documents (§6.8); placeholder images are acceptable until then · Thumbnail previews in the More details sheet · Auto-POST of logs to a webhook (§13) |
| **MAY** | Relative dates ("last Diwali") beyond "last year / this year / last month" · Keyboard shortcuts on desktop · A tip about the maybe toggle the first time someone taps a hint |
| **WON'T** | Real Google Photos integration · Uploading users' own photos · Accounts or login · Ranking machine learning · Editing or sharing photos · Voice input · A desktop-specific layout (desktop shows the mobile layout centred) · Any Google logos or the Google Photos name in the UI |

---

## 5. Modes and routes

| Route | Who | What |
|---|---|---|
| `/` | Evaluators and the PM (**Explore mode**) | The persona's library with a search screen. A segmented toggle switches between **Today's search** and **Pinpoint**. Example searches sit under the search bar. An **Under the hood** button (Pinpoint only). Links to About and Credits. |
| `/test?p=<n>` | Test participants (**Task mode**) | Consent → persona intro → library tour → two blocks of tasks in the two conditions → post-test questions → download results. `n` is the participant number (1–99). If `p` is missing, ask for it on the first screen. |
| `/dashboard` | The PM | Drag and drop one or more session JSON files and see metrics (§14). No server storage. |
| `/about` | Anyone | The persona, what the prototype shows, and the disclaimer. |
| `/credits` | Anyone | Photo credits (photographer, Pexels link) for every stock photo. |

**Footer on every page:** see Appendix E, `footer.disclaimer`.

---

## 6. Demo library

### 6.1 Persona
- **Riya Sharma** (fictional), 26, product analyst in Bengaluru. Grew up in Jaipur; went to college in Pune from 2016 to 2020.
- Moved to Bengaluru in March 2021 (Koramangala flat), then to a new flat in HSR Layout in August 2023.
- Library covers **8 Feb 2019 – 23 Jun 2025**, about **460 items**.
- **Persona's "today" is `DEMO_TODAY = 2025-07-01`,** used for relative dates. All timestamps use Asia/Kolkata (+05:30).

### 6.2 People (face-group names)
`Riya`, `Mom`, `Dad`, `Meera` (sister), `Aarav` (Meera's son, born Oct 2019), `Kabir`, `Ananya`, `Rohan`, `Tanvi` (Rohan's wife), `Neha` (college friends), `Arjun`, `Sana` (colleagues), `Kavya` (cousin).

**Tagging rule:** tag a person only when their face would plausibly be visible in the photo. Close-ups of objects (a cake, a bill) have **no** people.

### 6.3 Places (`name`, `city`)

| Name | City |
|---|---|
| College campus | Pune |
| Hostel | Pune |
| FC Road | Pune |
| Parents' home | Jaipur |
| Meera's home | Jaipur |
| Hawa Mahal | Jaipur |
| Amer Fort | Jaipur |
| Sunder Bagh lawns | Jaipur |
| Koramangala flat | Bengaluru |
| HSR flat | Bengaluru |
| Office | Bengaluru |
| Café, Indiranagar | Bengaluru |
| Cubbon Park | Bengaluru |
| Baga Beach | Goa |
| Anjuna Beach | Goa |
| Assagao café | Goa |
| Solang Valley | Manali |
| Old Manali | Manali |
| Om Beach | Gokarna |
| Kudle Beach | Gokarna |
| Promenade Beach | Pondicherry |
| White Town | Pondicherry |

- **Documents** get the place where they were photographed: the flat Riya lived in at that date, or the office.
- **Screenshots** have `place: null`.

### 6.4 Events
Each event has a **base name** and a **label** for each occurrence, `"{base} · {Mon YYYY}"`, using the event's start date.

- **Base names:** College fest, Pune monsoon, College farewell, Riya's birthday, Aarav's birthday, Moving to Bengaluru, Kabir's birthday, Ananya's birthday, Neha's birthday, Sana's birthday, Goa trip, Diwali, Pune visit, Manali trip, Rohan's wedding, Moving flat, Gokarna trip, Sprint planning, Arjun's farewell, Pondicherry trip, Kavya's wedding, Holi.
- **Sub-events** (weddings only): `Haldi`, `Sangeet`, `Pheras`.
- **Event-type keywords** match every event whose base name contains the keyword:

| Keyword | Matches |
|---|---|
| birthday, bday | all birthdays |
| wedding, shaadi, marriage | both weddings |
| trip, vacation | all trips |
| farewell | both farewells |
| moving, move, shifting | both moves |

The full shot plan is in **Appendix A**. The document contents are in **Appendix B**.

### 6.5 Look-alike clusters

These make generic searches realistically hard. They're **minimums**; the validation script (§16.2) enforces them.

| Cluster | Minimum | Rule tied to a task |
|---|---|---|
| Cakes (`cake` tag) | 43 | ≥ 30 cakes dated **after** T1's target, and ≥ 24 chocolate cakes after it |
| Birthday cakes (a birthday event and `cake`) | 35 | ≥ 25 dated after T1's target |
| Whiteboards (`whiteboard` tag) | 27 | ≥ 24 dated after T4's target |
| Beach sunsets (`beach` and `sunset`) | 14 | None in 2022 (T2) |
| AC bills (`ac repair` tag) | 2 | One in Mar 2023 (the look-alike), one in Feb 2024 (the target) |
| Wedding photos | 52 | Rohan's wedding: Sangeet has ≥ 6 dance photos, Haldi has ≥ 4 |
| Manali snow | 10 | All dated Nov 2022; none in Dec (T6) |

**Rule for fixing a failed check:** if a validation check fails, **add more look-alike items dated after the target**. Never change a target item or a task.

### 6.6 Targets (one per task; full task cards in Appendix C)

| Task | Target item (shot id) | Taken | What the photo shows |
|---|---|---|---|
| P0 (practice) | `jaipur-2022/hawa-mahal/01` | 26 Oct 2022 | Hawa Mahal front façade |
| T1 | `aarav-bday-2020/cake/01` | 18 Oct 2020, 18:30 | Child blowing candles on a chocolate cake (people: Aarav) |
| T2 | `goa-2021/sunset/03` | 18 Dec 2021, 18:05 | Beach sunset with silhouettes (no people tags) |
| T3 | `bills/ac-repair-2024` | 12 Feb 2024 | CoolAir Services AC repair bill, ₹2,450 (document) |
| T4 | `sprint-2024-01/board/02` | 15 Jan 2024 | Whiteboard titled **ROADMAP 2024** |
| T5 | `rohan-wedding-2023/haldi/dance-02` | 10 Feb 2023 | Group dance in yellow at the Haldi (people: Rohan, Kabir, Ananya) |
| T6 | `manali-2022/snow/04` | 20 Nov 2022 | Friends in a snowball fight (people: Ananya, Kabir) |
| C1 (control) | `fever-2023/prescription` | 22 Aug 2023 | Prescription from Dr. S. Mehra (document) |

### 6.7 Content rules (MUST)
- **Stock photos:** only from Pexels, used under the Pexels license. Record the photographer and URL for `/credits`. Reject images with visible brand logos or readable real-world brand names.
- **Documents and screenshots are fictional and rendered.** Use fictional businesses only (Appendix B). No real brands, bank or UPI app names, government ID formats (**no Aadhaar/PAN-style cards**), emblems or logos. Every rendered document carries the small footer `Sample document — made for a prototype`.
- **Names are fictional.** Don't use anything that identifies real people.
- **Don't use Google trademarks.** The UI MUST NOT use Google logos, the Google Photos wordmark or pinwheel, or claim to be a Google product.

### 6.8 Build pipeline (build time, in `scripts/`)
1. **`plan/`**: the shot plan as JSON, generated from Appendix A. One entry per shot group: `{ shotGroupId, eventId, subEvent, dates, place, peopleOptions, count, source: {type:'pexels', query, orientation, mustInclude[], avoid[]} | {type:'render', template, fields[]}, isTarget?: {taskId, index} }`.
2. **`fetch-photos.ts`** (needs `PEXELS_API_KEY`):
   - For each Pexels shot group, search with `query`, `per_page=40`, the given `orientation`, and `locale=en-US`.
   - For each candidate, run the vision check (step 4). Accept candidates that pass `mustInclude` and aren't used elsewhere, until `count` are accepted. Try up to 40 candidates per group.
   - Save accepted Pexels IDs to `plan/selections.json` so rebuilds are deterministic.
   - Download `src.large2x`, then with `sharp` convert to WebP: full size with the long side at 1080 px and quality 78; thumbnail 256×256 centre-cropped at quality 70.
3. **`render-docs.ts`** (Playwright + HTML templates in `scripts/templates/`):
   - Render each document to PNG at the size in Appendix B.
   - For bills, prescriptions, notes and whiteboards, add a "photographed" look: rotate by a random −2° to +2° (seeded by id), add a soft drop shadow, and place on a plain table-colour background with light noise.
   - Screenshots render flat at 1080×2340 with no device frame.
   - Convert to WebP as in step 2.
4. **`caption.ts`** (needs `ANTHROPIC_API_KEY`, model `claude-haiku-4-5-20251001`):
   - For each stock photo, send the image with the captioning prompt (Appendix D.2).
   - It returns `{caption, things[], matchesShot, reason}`, where `things` come **only** from the canonical list (Appendix G).
   - Reject the photo if `matchesShot` is false or any `mustInclude` tag is missing.
   - Cache results in `plan/captions.json`.
   - Rendered documents skip captioning: their `things`, `text` and `caption` come from the template.
5. **`build-index.ts`**:
   - Assign `takenAt` within each shot group's date range. Spread items evenly, at times between 07:00 and 22:00, seeded.
   - Assign `people` (a subset of `peopleOptions` per shot, seeded, following the tagging rule in §6.2), `place`, `event`, `subEvent`, `kind`, `text` and `title`.
   - Sort by `takenAt` and assign ids `p0001…` in chronological order.
   - Build the vocabulary (§8.3) and write `app/src/data/library.json`.
   - Print cluster statistics.
6. **`validate-library.ts`**: checks the schema (zod), the §6.5 cluster minimums and the target rules. Exits non-zero on failure.
7. **`validate-tasks.ts`**: see §16.2.

**Placeholder mode** (when `PEXELS_API_KEY` is missing): generate an 800×800 PNG per stock shot. Use a flat background colour derived from the event id, and centre the label `"{event label} · {first 3 things}"` in 36 px text. Everything else works the same. The app MUST be fully usable in placeholder mode. Swap in real photos later by re-running the pipeline with the key.

### 6.9 Outputs
- `app/public/library/full/{id}.webp`
- `app/public/library/thumb/{id}.webp`
- `app/src/data/library.json` (≤ 400 KB gzipped)
- `app/src/data/tasks.json` (Appendix C in JSON form)
- `app/src/data/credits.json`

---

## 7. Data model (TypeScript; put it in `app/src/engine/types.ts`)

```ts
export type Facet = 'who' | 'where' | 'event' | 'subEvent' | 'when' | 'what' | 'words' | 'kind' | 'text';

export type WhenValue =
  | { kind: 'year'; year: number }
  | { kind: 'month'; year: number; month: number }      // month 1–12
  | { kind: 'monthOnly'; month: number }
  | { kind: 'range'; from: string; to: string };        // 'YYYY-MM', inclusive

export type Value = string | WhenValue;

export type Term = {
  id: string;                         // stable uuid
  facet: Facet;
  values: Value[];                    // OR within a term; usually one value
  certainty: 'sure' | 'maybe';
  label: string;                      // display text, e.g. "Goa", "Dec 2022", "2021 or 2022", "“ROADMAP 2024”"
  origin: 'typed' | 'ai' | 'hint' | 'more' | 'check' | 'rescue';
};

export type Item = {
  id: string;                         // "p0001"
  src: string;                        // "/library/full/p0001.webp"
  thumb: string;                      // "/library/thumb/p0001.webp"
  kind: 'photo' | 'screenshot' | 'document';
  takenAt: string;                    // ISO 8601 with +05:30
  place: { name: string; city: string } | null;
  people: string[];
  event: { id: string; base: string; label: string } | null;
  subEvent: 'Haldi' | 'Sangeet' | 'Pheras' | null;
  things: string[];                   // canonical tags (Appendix G), lowercase
  text: string[];                     // text lines visible in the image; [] if none
  title: string | null;               // text[0] for documents, whiteboards, notes; else null
  caption: string;                    // one sentence
  shotId: string;                     // e.g. "goa-2021/sunset/03"
  credit?: { source: 'pexels'; id: number; photographer: string; url: string };
};

export type Vocabulary = {
  people: string[];
  places: { name: string; city: string }[];
  cities: string[];
  events: { base: string; labels: string[] }[];
  eventTypes: Record<string, string[]>;   // keyword -> base names
  subEvents: string[];
  things: string[];
  words: string[];                        // uppercase tokens (length >= 3) from all text lines
  titles: string[];                       // all distinct titles
  kinds: string[];                        // ['photo','screenshot','document']
  synonyms: Record<string, string>;       // alias -> canonical (Appendix F)
};

export type Library = {
  version: string;
  demoToday: '2025-07-01';
  persona: { name: string; blurb: string };
  items: Item[];
  vocab: Vocabulary;
};

export type Task = {
  id: 'P0' | 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'C1';
  set: 'practice' | 'X' | 'Y' | 'control';
  title: string;
  targetShotId: string;
  card: string[];                      // memory card lines, shown as bullets
  failingQueries: string[];            // must fail in Today's search (validation)
  successQueries?: string[];           // must succeed in Today's search (control/practice)
  pinpointPath: PathStep[];            // must succeed in Pinpoint (validation)
};

export type PathStep =
  | { type: 'type'; text: string }
  | { type: 'tapHint'; label: string }
  | { type: 'moreAdd'; facet: Facet; label: string }
  | { type: 'check'; label: string }
  | { type: 'checkMaybe' }
  | { type: 'rescue'; action: 'maybe' | 'remove' }
  | { type: 'submit' };
```

---

## 8. Search engine (shared by both conditions)

Put it in `app/src/engine/`. It's pure TypeScript with no React, and fully unit-tested.

### 8.1 Pipeline
```
text ──► normalise ──► local parse ──► Term[] ──(optional AI parse, §8.5)──► Term[]
Term[] + library ──► match (sure filters + date windows) ──► candidates (N)
candidates + maybe terms ──► rank ──► ordered results
candidates ──► state (EMPTY / TOO_BROAD / FITS / ZERO) ──► hints / check / rescue   (Pinpoint only)
```

### 8.2 Normalisation
- Lowercase; convert Unicode quotes to ASCII; collapse whitespace.
- Keep `?`, `~` and `-`; strip other punctuation.
- Strip a trailing `'s` or `s` from a token **only if** the stripped form matches a person or event alias (`rohans` → `rohan`, `aarav's` → `aarav`).
- Remove stopwords (Appendix F.2).

### 8.3 Vocabulary
Built at index time from the library, plus the synonyms in Appendix F.1.
- **Multi-word phrases** (up to 4 tokens): place names; event base names; event aliases, auto-generated as `"{person} {wedding|birthday|bday|farewell}"` and possessive variants (`"rohans wedding"`, `"aarav's bday"`); multi-word things (`"ac repair"`, `"sticky notes"`); titles.
- **Single tokens:** people, cities, sub-events, event-type keywords, things, words, kinds, months, years.

### 8.4 Local parser (`parseLocal(text) → { terms: Term[], unmatched: string[] }`)
Deterministic, and each call MUST take < 5 ms. Steps:

1. **Hedge markers.**
   - Pre-hedges `maybe | probably | perhaps | around | approx | approximately | i think | like` set `certainty = 'maybe'` on the **next** term.
   - Post-hedge `?` attached to a token, or a following standalone `?`, sets maybe on the **previous** term.
   - A `~` prefix on a token sets maybe on that token's term.
   - Hedge words are consumed and never become terms.
2. **Dates.**
   - Years match `/\b20(1[5-9]|2[0-6])\b/`.
   - Months match names and abbreviations (`jan|january|…|sep|sept|september|…|dec|december`).
   - A month adjacent to a year (either order) becomes `{kind:'month'}`. A month alone becomes `{kind:'monthOnly'}`.
   - Alternatives such as `2021 or 2022`, `2021-2022`, `2021 to 2022` and `between 2021 and 2022` become one term with two values, OR'd. Its label is `"2021 or 2022"` and its certainty is **sure**, because the user has already stated the uncertainty explicitly.
   - Relative dates: `last year` → 2024, `this year` → 2025, `last month` → Jun 2025.
3. **Longest match first.** Match vocabulary phrases greedily, longest first, in this facet order:
   1. place names
   2. event aliases and base names
   3. titles
   4. multi-word things
   5. people
   6. cities
   7. sub-events
   8. event-type keywords
   9. things, including synonyms
   10. kinds
   11. words (a token of length ≥ 3 that exactly matches a vocabulary word)
4. **Alternatives in other facets.** `goa or gokarna` becomes one term, `where: [Goa, Gokarna]`.
5. **Leftovers.** Tokens of length ≥ 3 that aren't stopwords go to `unmatched`.
6. **Output.** Terms are ordered as they appeared in the text. Each term's label is the canonical value, e.g. `Rohan's wedding`, `Dec 2022`, `Goa`, `“ROADMAP 2024”`.

The local parser MUST return exactly the expected terms for every query in the §16.1 test table.

### 8.5 AI parser (`POST /api/parse`) — SHOULD
- **When to call it.** Call it only when the local parse has ≥ 1 `unmatched` token, or the text has ≥ 6 non-stopword tokens. Debounce to 700 ms after the last keystroke. On submit, if a call is pending, wait up to 1,500 ms, then fall back to the local result.
- **Request:** `{ text, demoToday, vocab: {people, places, cities, eventBases, eventLabels, subEvents, eventTypes, things, kinds, titles, topWords (≤300)} }`.
- **Server side:**
  - Call the Anthropic Messages API with model `process.env.PARSE_MODEL ?? 'claude-haiku-4-5-20251001'`, `temperature: 0`, `max_tokens: 500`, and the system prompt in Appendix D.1.
  - Validate the output against the zod schema: every value MUST exist in the vocabulary, or be a valid `WhenValue`.
  - Reject input longer than 200 characters.
  - Time out after 2,500 ms.
  - Keep an in-memory LRU cache of 500 entries, keyed by normalised text.
  - Rate-limit to 30 requests per minute per IP, on a best-effort basis.
- **Merging with the local result:**
  - If the AI result is valid and arrives before the user makes any manual chip edit (a certainty toggle, remove, or added hint) **after** the request was sent, it replaces the terms derived from the typed text.
  - Chips the user added via hints, More or Check are always kept.
  - Mark AI-derived chips with origin `'ai'`.
- **Failure handling.** On timeout, error, invalid output, or `PARSE_ENABLED=false`, silently use the local parse and record `parser: 'local'` in logs and Under the hood.
- **Fairness.** Both conditions MUST use the same parsing pipeline, local plus AI, so interpretation is equal.

### 8.6 Matching rules (an item matches a term if it matches **any** of the term's values)

| Facet | Rule |
|---|---|
| `who` | `item.people` includes the value. |
| `where` | The value equals `item.place.name` or `item.place.city`. |
| `event` | The value equals `item.event.base` or `item.event.label`. An event-type keyword expands to all base names it covers. |
| `subEvent` | `item.subEvent` equals the value. |
| `what` | `item.things` includes the canonical value, **or** the value appears as a whole word in `item.caption`. |
| `words` | Any line in `item.text` contains the value as a whole word, case-insensitive. A title value matches only if it equals `item.title`. |
| `kind` | `item.kind` equals the value. |
| `when` sure `year` | The item's year equals it. |
| `when` sure `month` | The item's year and month equal it. |
| `when` sure `monthOnly` | The item's month equals it, in any year. |
| `when` sure `range` | `from ≤ item's YYYY-MM ≤ to`. |
| `text` (free-text, §8.8) | The token appears as a whole word in the caption, things or text. |

### 8.7 Maybe semantics
Sure terms filter. **Maybe dates filter to a widened window and score by closeness. Every other maybe term only adds to the score.**

| Maybe term | Filter | Score added to an item |
|---|---|---|
| `when` year Y | Year in [Y−1, Y+1] | +2 if year = Y; +1 if within ±1 |
| `when` month M/Y | Within ±2 months of M/Y | +2 same month; +1.5 if ±1; +1 if ±2 |
| `when` monthOnly M | None | +1.5 if month = M; +0.75 if ±1 (wrapping Dec↔Jan) |
| `when` range [a, b] | Window widened by 12 months on each side | +2 inside [a, b]; +1 outside it but in the window |
| `when` (escalated, §9.7) | None | +2 × max(0, 1 − \|Δmonths\| / 24) |
| `who` | None | +3 |
| `event` | None | +3 |
| `subEvent` | None | +3 same sub-event; +1.5 another sub-event of the same event |
| `where` | None | +2 |
| `words` | None | +2 |
| `what` | None | +1 per matched value |
| `kind` | None | +1 |

- **If every term is maybe,** the candidate set is the whole library, narrowed by any maybe-date windows.

### 8.8 Free-text leftovers
- **Unmatched tokens** from the parse become free-text terms (`facet: 'text'`, sure) **only if** at least one library item matches them (§8.6).
- **Otherwise they're ignored.** Pinpoint shows them in the status line (`status.ignored`); Today's search ignores them silently.

### 8.8.1 Why a free-text leftover can't zero out a search
A word that matches nothing, like "sent" or "celebration," never removes every result by itself. This mirrors a search that understands words perfectly but can't use words that describe nothing visible.

### 8.9 Ranking
- **No maybe terms:** order by `takenAt` descending (newest first), then `id` ascending.
- **With maybe terms:** order by score descending, then `takenAt` descending, then `id` ascending.

### 8.10 Target rank
The target's rank is its 1-based position in the ordered results. It's `null` if the target isn't in the results. First-search success means rank ≤ 24.

### 8.11 Performance
- Matching, ranking, hints, check and rescue together take < 30 ms for 460 items on a mid-range phone.
- Precompute per-item lowercase fields and year-month integers at load.

---

## 9. Pinpoint behaviour

### 9.1 Token input (the search bar)
- **Chips inside the bar.** A single-line input that shows chips inline, followed by the text caret. Chips are created from the parse:
  - When a recognised span is followed by a space.
  - When the user pauses for 700 ms on a trailing recognised span.
  - When an AI parse result is merged in.
- **Unrecognised text stays text.** Hedge words disappear into the chip they modify.
- **Chip appearance:** facet icon + label.
  - **Sure:** solid 1 px border.
  - **Maybe:** dashed 1.5 px border, a `~` prefix, and the label in italics. The aria-label ends with ", maybe".
- **Tapping a chip** opens a popover with three options: **Sure**, **Maybe (around)**, **Remove**. The current option is checked. Changes apply instantly.
- **Keyboard:** Backspace at an empty caret selects the last chip; a second Backspace removes it. Enter submits.
- **Clear:** an ✕ button clears all chips and text.
- **Undo:** after any chip removal, show a snackbar `snackbar.undo` for 5 seconds.

### 9.2 States (recomputed on every change, debounced 150 ms)
- **EMPTY:** no terms and no text.
- **ZERO:** N = 0 with at least one term.
- **FITS:** 1 ≤ N ≤ 24.
- **TOO_BROAD:** N > 24.

### 9.3 Status line (below the bar; `aria-live="polite"`)
- **EMPTY:** `status.empty`
- **TOO_BROAD:** `status.tooBroad` (e.g. "43 photos match · too many for one screen")
- **FITS:** `status.fits`, shown with a check icon
- **ZERO:** `status.zero`
- **Ignored words** (any state): add a second line, `status.ignored`, listing ignored words.

### 9.4 Stand-out hints (state TOO_BROAD)

**Candidate values.** Over the current candidate set C (size N), for each facet:
- `who`: each person.
- `event`: each base name and each occurrence label.
- `subEvent`: each sub-event.
- `where`: each place name, plus each city if C spans more than one city.
- `words`: each title, and each uppercase token that appears in ≥ 2 items. Only if ≥ 30% of C has non-empty `text`.
- `what`: each thing present in ≥ 2 items of C.
- `kind`: each kind, only if C contains ≥ 2 kinds.
- `when`: a month-year bucket, only for items with no event.

**Exclude** any value already present as a sure term, and any value with `c = N` or `c = 0` (c = the number of items in C with that value).

**Score:**
```
p      = c / N
info   = -p * log2(p)
fit    = (c <= 24) ? 1.5 : 1.0
score  = weight[facet] * info * fit
```

**Facet weights:** `who 1.0 · event 1.0 · subEvent 0.9 · where 0.9 · words 0.9 · what 0.7 · kind 0.6 · when 0.5`.

**Remove duplicates.** If two values would give the identical resulting set, keep one by facet priority: `who > event > subEvent > where > words > what > kind > when`. If still tied, keep the higher score.

**Select up to 4 chips** by score:
- At most 2 per facet.
- At least 2 distinct facets when possible.
- Order by score descending, then c descending.

**Display:**
- Heading `hints.heading` ("Remember any of these?"), then the chips.
- Each chip reads `{icon} {label} · {c}`:
  - Event occurrences use their label ("Aarav's birthday · Oct 2020").
  - Words appear in curly quotes.
  - Kinds are pluralised ("Screenshots").
- After the chips, a text button `hints.more` opens the More details sheet (§9.5).

**Tapping a hint** adds it as a **sure** chip with origin `'hint'`. Everything recomputes.

**No split possible.** If no value qualifies, show only `hints.more`.

### 9.5 More details sheet (MUST)
- **Layout:** a bottom sheet covering 85% of the height.
- **Tabs:** `Who · When · Where · What · Words · Kind`. Hide empty tabs. Show the Words tab only when words qualify (§9.4).
- **Each row:** icon, label, count c (over the current candidates), up to 3 thumbnails of the newest candidates with that value (SHOULD), a **+** button (add as sure) and a **~** button (add as maybe).
- **Order and limits:** rows sorted by c descending, then label A–Z. Max 60 rows per tab.
- **Filtering:** a filter field at the top narrows rows by label substring.
- **The When tab** lists event occurrences first (by date, newest first), then month-year buckets.
- **Tapping + or ~** adds the chip, closes the sheet and recomputes.

### 9.6 Check your guess (states FITS and TOO_BROAD)

**Guess-prone terms** are sure terms in these facets, in priority order: `when` > `subEvent` > `event` (occurrence labels only). Pick the highest-priority one. If there are several, pick the one typed first.

**Siblings, each counted over items matching all *other* sure terms plus the sibling value:**

| Guess-prone term | Siblings |
|---|---|
| Year Y | Y−1 and Y+1 |
| Month M/Y | ±1 and ±2 months |
| MonthOnly M | M±1 and M±2 (any year) |
| Sub-event S | The other sub-events of the same event(s) as S |
| Event occurrence | The other occurrences of the same base event |

**Show:**
- Up to 3 siblings with count ≥ 1, sorted by count descending.
- Format: `check.lead` ("Not sure about “{term}”? Also:"), then sibling chips `{label} · {count}`, then a button `check.maybe` ("Make it a maybe").
- **If no sibling has a count ≥ 1, don't show the row.**

**Behaviour:**
- Tapping a sibling **replaces** the term's value; the term stays sure and its origin becomes `'check'`.
- `check.maybe` switches the term to maybe.

**Placement:**
- In FITS, the row sits directly under the status line.
- In TOO_BROAD, it sits under the hints.
- At most one check row at a time.

### 9.7 Rescue (state ZERO)

Let T be the set of sure terms, including dates.

**If |T| = 1:**
- Show `rescue.single` ("No photos match “{term}”.").
- Offer up to 3 suggestions, each with a count: siblings if the term is guess-prone; otherwise the closest vocabulary values in the same facet (normalised Levenshtein similarity ≥ 0.6).
- If there are none, show `rescue.fewer`.

**If |T| ≥ 2:**
1. For each term t, compute K_t = the number of items matching T without t.
2. Candidates are the terms with K_t ≥ 1.
3. Pick the culprit t* by facet priority: `when 4 · subEvent 3 · event 3 · where 2 · what 1.5 · words 1 · kind 1 · text 1 · who 0.5`. Break ties with the smaller K_t, then with the term typed later.
4. Show `rescue.lead`: "Without “{term}”, there {is|are} {K} {photo|photos}{timePhrase}."
   - **`timePhrase`:** only if t* is a `when` or `event` term. Find the most common month-year among the K items and its share s.
   - If s = 100%, use " — all from {Mon YYYY}".
   - If s ≥ 60%, use " — mostly from {Mon YYYY}".
   - Otherwise use no time phrase.
5. Show two buttons:
   - `rescue.maybe` ("Make “{term}” a maybe") for `when`, `subEvent`, `event`, `where` and `who`. It switches t* to maybe.
   - `rescue.remove` ("Remove “{term}”") for all facets. It deletes t*.
6. **Escalation.** If, after making a date term maybe, N is still 0 because the item falls outside the window, drop the window for that term. Score by closeness in time (the escalated row in §8.7) and show the note `rescue.closest`.
7. **If no term has K_t ≥ 1,** show `rescue.fewer`. Each chip in the bar gets a visible ✕.

### 9.8 Showing results
- **Button:** a primary button under the panel.
  - N ≥ 2: `show.many` ("Show {N} photos").
  - N = 1: `show.one` ("Show 1 photo").
  - N = 0: disabled, `show.none`.
- **Enter** does the same, except when N = 0.
- **Never block.** The button is enabled in TOO_BROAD.
- **What gets logged.** The first time results appear in a task attempt, log `results_shown` with `isFirst: true`, all terms, N, the target rank, and the parser used.

### 9.9 Results screen (Pinpoint)
- **Top:** the same token input, still editable, followed by the status line.
- **Refining here.** Any edit on this screen recomputes live, debounced 200 ms, with no need to press Show. Each settled change logs `results_shown` with `isFirst: false`.
- **Why line** (`results.why`): the chips joined with " · ", followed by "(~ = maybe)" if any maybe exists.
- **Grid:**
  - 4 columns, 2 px gaps, square centre-cropped thumbnails.
  - With no maybe terms, group into month-year date sections, newest first.
  - With maybe terms, show a flat grid under the label `results.best`.
- **Refinement row.** In TOO_BROAD, a compact row `results.narrow` sits above the grid with the same hint chips (max 4) and the More link. In FITS, show the check row if it applies.
- **Tapping a photo** opens the viewer (§11.5).
- **Layout requirement:** the grid MUST fit 24 thumbnails without scrolling on a 390×844 viewport below the header. Keep the header ≤ 200 px tall; collapse the hint row into one horizontally scrolling line.

### 9.10 Under the hood (Explore mode only; a drawer from the right, 90% width)

Sections, in this order:
1. **Parser:** `local` or `AI (model, latency ms)` or `AI failed → local`, plus the raw terms table (facet, values, certainty, origin, label).
2. **Counts:** N, and K_t for each sure term.
3. **State:** EMPTY, TOO_BROAD, FITS or ZERO.
4. **Hint scoring:** a table of every candidate value (facet, label, c, p, info, weight, fit, score, shown ✓), sorted by score.
5. **Check / Rescue:** the chosen term, siblings or culprit, their counts, and the timePhrase calculation.
6. **How this runs in each search.** Template-built, no AI:
   - **Regular search:** the sure keyword labels joined by spaces, plus `date: {range}` for sure dates. Maybe terms are listed as `soft: {labels}`, with the note `hood.softNote`.
   - **Ask Photos:** one sentence, built by the template in Appendix E (`hood.askTemplate`), with "maybe" before maybe terms. Example: "Sunset photos in Goa, maybe around 2022."

### 9.11 Worked examples (the numbers approximate the library plan; validation checks the real ones)
- **"cake"** → what: cake (sure) → N ≈ 43 → TOO_BROAD.
  - Hints (top 4 by score): `Aarav's birthday · 15` (event; it replaces the identical "Meera's home" set), `Riya's birthday · 12`, and two from other categories, such as a person or a café.
  - Tapping *Aarav's birthday* gives N = 15, FITS. The target is at rank 13–15 (newest first).
- **"goa sunset 2022"** → where: Goa, what: sunset, when: 2022 (all sure) → N = 0 → ZERO.
  - Rescue: K(2022) = 6, so it reads "Without “2022”, there are 6 photos — all from Dec 2021."
  - **Make “2022” a maybe** → window 2021–2023 → N = 6 → the target is on screen.
- **"rohan wedding sangeet dance"** → event: Rohan's wedding, subEvent: Sangeet, what: dance → N = 6 → FITS.
  - Check row: "Not sure about “Sangeet”? Also: Haldi · 4."
  - Tapping Haldi gives N = 4, with the target at rank ≤ 4.
- **"ac repair bill march"** → what: ac repair, what: bill, when: monthOnly 3 → N = 1 (the Mar 2023 look-alike) → FITS.
  - Check row: "Not sure about “March”? Also: Feb · 1."
  - Tapping Feb brings up the target.
- **"whiteboard"** → N = 27 → TOO_BROAD.
  - The hints show event occurrences and common titles (e.g. "RETRO").
  - More details → Words → “ROADMAP 2024” · 1 → + → the target.
- **"manali snow december 2022"** → N = 0 → rescue: "Without “Dec 2022”, there are 10 photos — all from Nov 2022."
  - Make it a maybe → window Oct 2022 – Feb 2023 → N = 10 → the target is on screen.

---

## 10. Today's search (baseline)

Same screens, same engine, same parser, same data. **Only these differences:**
- **Input:** a plain text input with placeholder `search.placeholder`. No chips, no live count, no status line, no hints, no More, no check row, no rescue, no Under the hood.
- **Submitting:** Enter or the search icon button runs the search. Typed hedges are honoured through the same parser, so perfect interpretation holds.
- **Results:** the query text at the top (editable; Enter re-runs it), the count `results.countPlain`, and the grid with the same ordering rules (§8.9). Zero results show `results.nonePlain`.
- **Viewer:** the same viewer.
- **Logging:** the same events, minus the Pinpoint-only ones.

---

## 11. Screens and visual spec

### 11.1 General
- **Layout:** mobile-first, in a centred frame up to 430 px wide. On desktop the frame has a subtle shadow on a neutral background.
- **Font:** Roboto from Google Fonts. Base 16 px; chips 14 px; status 13 px; nothing below 12 px.
- **Colours:** background `#FFFFFF`; text `#1F1F1F`; secondary text `#5F6368`; primary `#2563EB`; surface `#F1F3F4`; success `#1E8E3E`; border `#DADCE0`.
- **Don't rely on colour alone.** Every state also has an icon and text (check icon for fits, dashed border plus "~" for maybe).
- **Icons:** `lucide-react`.

| Facet | Icon |
|---|---|
| who | `User` |
| where | `MapPin` |
| event | `CalendarHeart` |
| subEvent | `PartyPopper` |
| when | `Calendar` |
| what | `Tag` |
| words | `Type` |
| kind | `FileText` |
| text | `Search` |

- **Sizes:** search bar 48 px tall with a 24 px radius; chips 32 px tall (hit area ≥ 44 px through padding); hint chips 36 px.
- **Accessibility:**
  - Everything reachable by keyboard.
  - Visible focus rings.
  - Chips and hints are buttons with aria-labels, e.g. "Add detail: Aarav's birthday, 15 photos".
  - Contrast meets WCAG AA.

### 11.2 Explore home (`/`)
- **Top bar:** "Pinpoint" wordmark (text only), a segmented control `Today's search | Pinpoint`, and an info icon linking to `/about`.
- **Below it:** the search bar (or plain input).
- **Example chips:** `explore.try` followed by: "cake", "goa sunset 2022", "whiteboard", "rohan wedding sangeet dance", "ac repair bill march", "manali snow december 2022". Tapping one fills the search and focuses it.
- **Below the examples:** the library timeline (all items, month sections, newest first, same grid) as the default view before any search.
- **In Pinpoint:** an "Under the hood" button, `hood.button`, sits in the top bar.

### 11.3 Search panel (Pinpoint, before results)
The token input, then the status line, then **one** of: hints (with More), the check row, or the rescue card. Then the Show button. The panel pushes the timeline down; it doesn't overlay it.

### 11.4 Results
As §9.9 (Pinpoint) and §10 (Today's search). A back arrow returns to the search panel with the current terms kept.

### 11.5 Viewer
- **Image:** full screen, object-fit contain, on a black background.
- **Bottom sheet:** date and time ("Sat, 18 Dec 2021 · 6:05 pm"), place, people chips, and the event label.
- **Buttons:** in task mode, **This is it** (`task.thisIsIt`) and **Back**; in explore mode, **Back**.
- **Swiping:** left and right move to adjacent results (SHOULD).

### 11.6 Task mode screens
Consent, persona intro, library tour, tutorial (before the first Pinpoint block), memory moment, distraction, memory card, search (condition), outcome toast, block-end ease question, final questions, thank-you and download. The copy for each is in Appendix E.

---

## 12. Task mode (the test harness)

### 12.1 Flow
1. **Participant number.** If `p` is missing, ask for it (1–99).
2. **Consent** (`consent.*`). Continue only after the checkbox is ticked.
3. **Persona intro** (`intro.*`).
4. **Library tour.** Show the timeline grid with `tour.lead`; the Continue button enables after 30 seconds. Log `tour_seconds`.
5. **Block 1.** Show `block.header` ("Version 1").
   - If the block's condition is Pinpoint, show the tutorial first (§12.4).
   - Then practice task P0 (Block 1 only), then its three tasks.
   - Then the ease question (`seq.question`, 1–7).
6. **Block 2.** Show `block.header` ("Version 2").
   - If the condition is Pinpoint and the tutorial hasn't been shown yet, show it.
   - Then three tasks, then C1 (control).
   - Then the ease question.
7. **Final questions:** preference (`pref.question`: Version 1 / Version 2 / No preference) and an optional comment.
8. **Thank-you screen.** A **Download results** button saves the JSON. If a webhook is configured, the session is also POSTed automatically.

### 12.2 Counterbalancing (`g = p mod 4`)

| g | Block 1 | Block 2 |
|---|---|---|
| 1 | Today's search · Set X | Pinpoint · Set Y |
| 2 | Pinpoint · Set X | Today's search · Set Y |
| 3 | Today's search · Set Y | Pinpoint · Set X |
| 0 | Pinpoint · Set Y | Today's search · Set X |

- **Set X** = {T1, T2, T5}. **Set Y** = {T3, T4, T6}. Each set has one generic-word task, one date-guess task and one other.
- **Order within a set:** rotate the list by `p mod 3`.
- **P0** runs at the start of Block 1 in Block 1's condition. **C1** runs at the end of Block 2 in Block 2's condition.
- **Labels:** participants only ever see "Version 1" and "Version 2."

### 12.3 One task attempt
1. **Memory moment** (`memory.lead`): show the target photo full screen for **5 seconds**, with a countdown ring. It can't be skipped.
2. **Distraction** (`distract.lead`): three simple addition questions (two-digit + two-digit, seeded) with number inputs, capped at 20 seconds in total. Wrong answers don't matter.
3. **Memory card** (`card.lead`): show the task's card lines as bullets, plus a **Start searching** button. The card stays reachable from a "What do I remember?" link on the search screen.
4. **Search:**
   - The assigned condition's search screen, starting empty.
   - A 180-second timer is visible (mm:ss) in the top-right corner.
   - The **Give up** button (`task.giveUp`) enables after 30 seconds.
5. **Picking a photo:**
   - Tapping **This is it** on the target ends the attempt as `found` and shows `toast.found`.
   - Tapping it on any other photo shows `toast.wrong`, logs a wrong pick, and the attempt continues.
6. **Timeout** ends the attempt as `timeout` and shows `toast.timeout`. **Give up** ends it as `gave_up`.

### 12.4 Tutorial (shown once, before the first Pinpoint block)
- **Three cards:** `tutorial.1`, `tutorial.2`, `tutorial.3`.
- **Then a guided try:** "Type **beach**." When the user types it, highlight the hints with `tutorial.try`.
- **Finish:** a Continue button ends the tutorial.
- Log `tutorial_done` with the duration.

---

## 13. Instrumentation

### 13.1 Event format
```ts
type LogEvent = { t: number /* ms since session start */; type: string; data: Record<string, unknown> };
```

### 13.2 Events and payloads (MUST)

| Type | Data |
|---|---|
| `session_start` | `{ participant, group, appVersion, libraryVersion, userAgent, viewport:{w,h}, startedAt }` |
| `tour_seconds` | `{ seconds }` |
| `tutorial_done` | `{ ms }` |
| `block_start` | `{ block: 1\|2, condition: 'A'\|'B' }` |
| `task_start` | `{ taskId, condition, block, index }` |
| `card_shown` / `search_started` | `{ taskId }` |
| `terms_changed` (B) | `{ terms: Term[], N, state }`, debounced 500 ms |
| `hints_shown` (B) | `{ chips: {facet,label,count}[], N }` |
| `hint_tapped` (B) | `{ facet, label, countBefore, countAfter }` |
| `more_opened` / `more_added` (B) | `{ tab }` / `{ facet, label, certainty, countAfter }` |
| `check_shown` / `check_used` (B) | `{ term, siblings }` / `{ action:'replace'\|'maybe', label, countAfter }` |
| `rescue_shown` / `rescue_action` (B) | `{ culprit:{facet,label}, K }` / `{ action:'maybe'\|'remove' }` |
| `chip_changed` (B) | `{ label, from, to }`, where to may be 'removed' |
| `results_shown` | `{ isFirst, query, terms, N, targetRank, parser: 'local'\|'ai' }` |
| `photo_opened` | `{ itemId, isTarget, rank }` |
| `pick` | `{ itemId, correct }` |
| `task_end` | `{ taskId, condition, outcome:'found'\|'gave_up'\|'timeout', timeMs, resultScreens, firstTargetRank, firstScreenSuccess, wrongPicks, msToFirstResults }` |
| `seq` | `{ block, condition, score }` |
| `preference` | `{ choice }` |
| `comment` | `{ text }` |
| `session_end` | `{ totalMs }` |

### 13.3 Storage and export
- **During the session:** keep events in memory and mirror them to `localStorage` under `pinpoint:{participant}:{startedAt}`.
- **At the end:**
  - The **Download results** button saves `pinpoint_p{participant}_{YYYYMMDD-HHmm}.json`, containing `{ meta, events }`.
  - If `LOG_WEBHOOK_URL` is set on the server, also `POST /api/log` with the full session. The server forwards it to the webhook (for example a Google Apps Script that writes to a Sheet) and returns 200 even if forwarding fails.
- **Privacy:** no names, emails or free-text identifiers beyond the optional comment. Show `consent.privacy` on the consent screen.

---

## 14. Metrics and success criteria

### 14.1 Definitions (computed per attempt from `task_end` and the first `results_shown`)

| Metric | Definition |
|---|---|
| **First-search success** (primary; the articulation-rate stand-in) | `firstTargetRank ≠ null && firstTargetRank ≤ 24` |
| Found within 3 minutes | `outcome = 'found'` |
| Time to find | `timeMs`, for found attempts only |
| Result screens per task | Count of `results_shown` |
| Wrong picks | Count of `pick.correct = false` |
| Time to first results | `msToFirstResults` |
| Hint use (B) | Share of TOO_BROAD attempts with ≥ 1 `hint_tapped` or `more_added` |
| Maybe use (B) | Share of attempts with ≥ 1 change to maybe (chip, check or rescue) |
| Rescue acceptance (B) | `rescue_action` count ÷ `rescue_shown` count |
| Check use (B) | `check_used` count ÷ `check_shown` count |
| Ease (SEQ) | Mean score per condition |
| Preference | Share choosing each version |

### 14.2 Success criteria for the prototype (directional; with 3–6 testers, report counts, not only percentages)

| Criterion | Target |
|---|---|
| First-search success, core tasks (T1–T6) | Pinpoint ≥ 70%; Pinpoint minus Today's ≥ +30 points |
| Found within 3 minutes | Pinpoint ≥ 90% |
| Median time to find, core tasks | Pinpoint ≤ 60% of Today's |
| Control task C1 (guardrail) | Pinpoint's success equals Today's; median time no more than 5 seconds slower |
| Time to first results (guardrail) | Pinpoint's median no more than 10 seconds slower than Today's |
| Ease (SEQ) | Pinpoint ≥ 5.5 of 7, and ≥ 1 point above Today's |
| Preference | ≥ two thirds prefer the Pinpoint version |

### 14.3 Dashboard (`/dashboard`)
- **Input:** drag and drop multiple session JSON files. They're parsed client-side and de-duplicated by participant and start time.
- **Views:**
  1. Summary cards per condition for every metric in §14.1, showing n.
  2. A per-task table: condition × task, with first-search success, found rate, median time and wrong picks.
  3. A per-participant table.
  4. Pinpoint diagnostics: hint use, maybe use, rescue and check use.
  5. Every first query typed, per task and condition, to quote in the deck.
- **Charts:** simple SVG bars comparing A and B for first-search success and median time, with values written on the bars. Don't rely on colour alone.
- **Exports:** **Export attempts CSV** and **Export summary CSV** buttons.

**Mapping to the production metric framework:**
- First-search success → articulation rate.
- Found within 3 minutes → the business metric (successful retrieval).
- Hint use, maybe use and rescue acceptance → leading indicators.
- Control-task time and time to first results → guardrails.

---

## 15. Architecture and stack

| Concern | Decision |
|---|---|
| App | Vite 5 + React 18 + TypeScript (strict) + Tailwind CSS 3 + react-router-dom 6 + lucide-react + zod |
| State | React context + `useReducer` for search state (terms, text, state, N, results); no external state library |
| Engine | Pure TypeScript in `app/src/engine/` (§8), tested with Vitest |
| Server | Vercel serverless functions (Node 20): `api/parse.ts`, `api/log.ts` |
| AI | `@anthropic-ai/sdk`; model from `PARSE_MODEL` (default `claude-haiku-4-5-20251001`) for parsing and build-time captioning |
| Build scripts | `tsx`; `sharp`; `playwright` (rendering documents + end-to-end tests); Pexels REST API |
| Hosting | Vercel (free tier); public URL |
| Package manager | pnpm |

### 15.1 Repository layout
```
pinpoint/
  DECISIONS.md
  README.md                       # how to build the library, run, test, deploy
  package.json  pnpm-workspace.yaml
  api/
    parse.ts
    log.ts
  app/
    index.html
    src/
      main.tsx  App.tsx  routes/
      engine/     types.ts normalise.ts vocab.ts parseLocal.ts parseAI.ts match.ts rank.ts
                  state.ts hints.ts check.ts rescue.ts compile.ts constants.ts
      components/ TokenInput.tsx Chip.tsx ChipPopover.tsx StatusLine.tsx HintRow.tsx MoreSheet.tsx
                  CheckRow.tsx RescueCard.tsx ShowButton.tsx ResultsGrid.tsx Viewer.tsx
                  UnderTheHood.tsx ConditionToggle.tsx Timeline.tsx
      task/       TaskRunner.tsx Consent.tsx Intro.tsx Tour.tsx Tutorial.tsx MemoryMoment.tsx
                  Distraction.tsx MemoryCard.tsx BlockEnd.tsx Final.tsx Timer.tsx logger.ts
      dashboard/  Dashboard.tsx metrics.ts charts.tsx csv.ts
      copy.ts     # all strings from Appendix E
      data/       library.json tasks.json credits.json
    public/library/{full,thumb}/
  scripts/
    plan/ (shot plan JSON, selections.json, captions.json)
    templates/ (document HTML/CSS)
    fetch-photos.ts render-docs.ts caption.ts build-index.ts validate-library.ts validate-tasks.ts
  tests/  (vitest unit tests; playwright e2e)
```

### 15.2 Environment variables

| Name | Where | Required | Default |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | server + build | For AI parsing and captioning | — |
| `PARSE_MODEL` | server + build | No | `claude-haiku-4-5-20251001` |
| `PARSE_ENABLED` | server | No | `true` |
| `PEXELS_API_KEY` | build | For real photos | — (placeholder mode) |
| `LOG_WEBHOOK_URL` | server | No | — (download only) |

Keys MUST never reach the client bundle.

### 15.3 Performance budgets
- First load under 3 seconds on "Fast 4G" throttling.
- JavaScript under 250 KB gzipped, excluding library.json.
- library.json ≤ 400 KB gzipped.
- Thumbnails ≤ 25 KB each, lazy-loaded; full images load only in the viewer.

### 15.4 Browser support
Latest Chrome on Android, Safari on iOS 17+, and desktop Chrome, Safari and Edge.

---

## 16. Testing and acceptance

### 16.1 Unit tests (MUST pass; Vitest)

| Input | Expected terms (facet: value, certainty) |
|---|---|
| `goa sunset 2022` | where: Goa (sure) · what: sunset (sure) · when: year 2022 (sure) |
| `maybe 2022 goa` | when: 2022 (**maybe**) · where: Goa (sure) |
| `goa 2022?` | where: Goa (sure) · when: 2022 (**maybe**) |
| `goa beach 2021 or 2022` | where: Goa · what: beach · when: [2021, 2022] (sure) |
| `rohans wedding sangeet dance` | event: Rohan's wedding · subEvent: Sangeet · what: dance |
| `rohan wedding` | event: Rohan's wedding (one chip, not a separate person) |
| `ac repair bill march` | what: ac repair · what: bill · when: monthOnly 3 |
| `manali snow dec 2022` | where: Manali · what: snow · when: month 2022-12 |
| `aarav's bday cake` | event: Aarav's birthday · what: cake |
| `photo of the cake` | what: cake |
| `coolair` | words: COOLAIR |
| `shaadi dance` | event: [Rohan's wedding, Kavya's wedding] · what: dance |
| `hawa mahal` | where: Hawa Mahal |
| `~dec 2022 manali` | when: 2022-12 (**maybe**) · where: Manali |
| `the photo rohan sent me` | who: Rohan · `unmatched: ['sent']` → ignored (matches nothing) |

**Also required:**
- **Matching:** each row in the §8.6 table has at least one test.
- **Maybe windows and scores:** each row in the §8.7 table has at least one test.
- **Ranking:** tie-breaking (§8.9).
- **Hints:** scoring, removing duplicates, facet limits and ordering, on a small fixture library with expected outputs.
- **Check:** sibling generation and the hide-when-empty rule.
- **Rescue:** culprit priority, K counts, `timePhrase` thresholds (100%, 60%) and escalation.
- **Compile:** the regular and Ask Photos strings for three examples.

### 16.2 Task validation (`pnpm validate:tasks`, MUST pass before deploy)

For each task in `tasks.json`, run the engine headlessly on the real library:
1. For every `failingQueries` entry in **Today's search**, the target's rank MUST be `null` or > 24.
2. For every `successQueries` entry (P0, C1), the target's rank MUST be ≤ 24.
3. Run `pinpointPath` step by step (type, tap a hint by label, add from More, check, rescue, submit). After the last step, the target's rank MUST be ≤ 24. Every referenced hint, check sibling or More row MUST exist at that step.

The script prints a table (task, query or path, N, target rank, pass/fail) and exits non-zero on any failure. **If it fails, apply the rule in §6.5.**

### 16.3 End-to-end (Playwright, MUST)
- **Task mode:** with `p=1`, complete P0 and one task in each condition using the validated paths. Assert that `task_end.outcome = 'found'` and that the downloaded JSON contains `results_shown` with `isFirst: true`.
- **Explore mode:** for "goa sunset 2022" → Rescue → Make maybe, assert that the target appears in the first 24 grid cells.

### 16.4 Acceptance criteria (Given / When / Then)

1. **Given** Pinpoint and an empty search, **when** the user types "cake" and a space, **then** a chip "cake" appears, the status reads "{N} photos match · too many for one screen" with N > 24, and 2–4 hint chips appear, each showing a count.
2. **Given** the "cake" state, **when** the user taps the hint "Aarav's birthday", **then** it becomes a sure chip, N ≤ 24, and the status shows the fits message with a check icon.
3. **Given** Pinpoint, **when** the user types "goa sunset 2022", **then** the status shows "No photos match all of these" and the rescue card names “2022” with "all from Dec 2021".
4. **Given** that rescue card, **when** the user taps "Make “2022” a maybe", **then** the chip turns dashed with "~2022", N ≥ 1, and the target is within the first 24 results after Show.
5. **Given** Pinpoint, **when** the user types "rohan wedding sangeet dance", **then** a check row appears offering "Haldi" with a count ≥ 1.
6. **Given** any chip, **when** the user taps it and chooses Maybe, **then** its border becomes dashed, its label gets a "~" prefix, and its aria-label ends with ", maybe".
7. **Given** TOO_BROAD, **when** the user taps "More details", **then** a sheet opens with tabs; the Words tab (for "whiteboard") lists “ROADMAP 2024” · 1.
8. **Given** any state with N ≥ 1, **when** the user presses Enter, **then** results show without requiring any hint to be used.
9. **Given** Today's search, **when** the user types "goa sunset 2022" and presses Enter, **then** "No results" appears, with no rescue, hints or count before searching.
10. **Given** the same typed query in both conditions with no Pinpoint interactions, **then** both conditions return identical result sets and order.
11. **Given** task mode, **when** a participant picks a wrong photo, **then** "That's not the one — keep looking." appears and the attempt continues.
12. **Given** task mode, **then** participants never see the words "Pinpoint," "Today's search" or "baseline," only "Version 1" and "Version 2."
13. **Given** no `ANTHROPIC_API_KEY`, **then** the app works fully on the local parser, and Under the hood shows "AI parser off".
14. **Given** no `PEXELS_API_KEY`, **then** the library builds in placeholder mode and all validations pass.
15. **Given** a 390×844 viewport on the results screen, **then** 24 thumbnails are visible without scrolling.
16. **Given** any page, **then** the footer disclaimer is visible, and no Google logo or Google Photos wordmark appears anywhere.

### 16.5 Manual QA checklist (run before sharing the link)
- [ ] All eight tasks complete on an iPhone (Safari) and an Android phone (Chrome).
- [ ] The downloaded JSON loads in `/dashboard` and the numbers look right.
- [ ] The memory moment can't be skipped; the timer and Give up work.
- [ ] No console errors; Lighthouse accessibility score ≥ 90.
- [ ] `/credits` lists every stock photo.

---

## 17. Build plan and definition of done

| Phase | Deliverable | Depends on |
|---|---|---|
| 0 | Repo, tooling, `types.ts`, `constants.ts`, `copy.ts`, CI (lint, typecheck, tests) | — |
| 1 | Shot plan JSON (Appendix A), templates (Appendix B), `build-index` in **placeholder mode**, `validate-library` passing | 0 |
| 2 | Engine: normalise, vocab, local parser, match, rank, state, hints, check, rescue, compile, with unit tests (§16.1) passing | 1 |
| 3 | `tasks.json` (Appendix C) + `validate-tasks` passing on the placeholder library | 2 |
| 4 | UI: explore mode, both conditions, More sheet, viewer, Under the hood; acceptance criteria 1–10 and 15–16 pass | 2 |
| 5 | Task mode, logging, download, dashboard; acceptance criteria 11–12 and the e2e tests pass | 4 |
| 6 | Real photos (Pexels + vision check), rendered documents, captions; re-run both validations | 1, 3 |
| 7 | `/api/parse` with AI and fallback; acceptance criterion 13 | 2 |
| 8 | Deploy to Vercel; manual QA (§16.5); give the PM the public URLs for `/`, `/test?p=1` and `/dashboard` | all |

**Definition of done:**
- Every MUST is built.
- §16.1–16.4 all pass.
- The public URL works on two real phones.
- `README.md` explains how to rebuild the library and run the tests.
- `DECISIONS.md` records every deviation.

---

## 18. Deployment
1. Build the library locally (fetch, render, caption, build-index) and **commit** its outputs (`library.json`, `tasks.json`, `credits.json`, images). Vercel never runs the fetch, render or caption scripts.
2. Create a Vercel project from the repo, with the framework preset set to Vite and the build command `pnpm build` (which runs `validate-library` and `validate-tasks` on the committed data before `vite build`).
3. Set the environment variables (§15.2) for Production.
4. Deploy, then run the manual QA (§16.5) against the production URL.
5. Share `/` for evaluators and `/test?p=<n>` for testers. Give each tester their own number: 1, 2, 3, …
6. **The footer disclaimer and the `/about` page MUST be live before sharing.**

---

## 19. Risks and mitigations (prototype level)

| Risk | Mitigation |
|---|---|
| Stock photos don't match the target descriptions | Vision check with `mustInclude`; pinned selections; the PM reviews the targets on `/about` → "Targets" (dev-only, behind `?dev=1`) |
| Today's search too easy or too hard | `validate-tasks` enforces the designed failure and success; fix per the §6.5 rule, never by editing targets |
| Learning effects between conditions | Different tasks per condition; four-group counterbalancing; practice task first |
| People can't find "maybe" | Tutorial card, visible "~" styling, and the check row and rescue offer it in context |
| Hint overload | Max 4 chips; hidden when the results fit and nothing is guess-prone |
| AI latency or cost | Local-first parser; debounce; 2.5 s timeout; cache; rate limit; `PARSE_ENABLED` kill switch |
| Testers on desktop | Mobile frame; `session_start` logs the viewport; ask testers to use a phone |
| Persona memory feels artificial | Library tour, memory moment and memory cards written the way people actually remember |
| Impersonation or trademark concerns | Neutral "Pinpoint" name, no Google marks, disclaimer on every page |
| Small sample | Report counts (e.g. 5/6), not only percentages; label findings as directional |

---

## 20. Defaults for anything unspecified
- **Time format:** "Sat, 18 Dec 2021 · 6:05 pm" (en-IN). Months as three letters ("Dec").
- **Timing:** debounces as specified; all other animations 150 ms ease-out.
- **Seeds:** `20260929` for anything random, like times, rotations, people subsets and arithmetic questions.
- **When the PM can't be reached,** choose the option that best keeps the two conditions equal, and log it in `DECISIONS.md`.
- **Copy for new states:** reuse the tone of Appendix E, keep it short, and log the new string in `DECISIONS.md`.

---

# Appendices

## Appendix A: Library shot plan (about 460 items)

`src` is either `pexels:"query"` or `render:template`. Counts are exact. **Bold** marks a target. "Dates" is the range `takenAt` is spread across. People are the options for tagging, following the rule in §6.2.

| Event id · label base | Dates | Place(s) | People options | Shot groups (count × content → src) |
|---|---|---|---|---|
| `college-fest-2019` · College fest | 8–10 Feb 2019 | College campus | Riya, Kabir, Ananya, Rohan | 4 × stage performance → pexels:"college fest stage performance india"; 3 × group dance → pexels:"students group dance stage"; 2 × crowd → pexels:"college festival crowd"; 3 × friends selfie → pexels:"friends selfie college" |
| `riya-bday-2019` · Riya's birthday | 14 Jun 2019 | Hostel | Riya, Kabir, Ananya | 2 × cake (non-chocolate) → pexels:"birthday cake candles"; 2 × friends → pexels:"friends birthday party indoor" |
| `pune-monsoon-2019` · Pune monsoon | 20–28 Jul 2019 | FC Road | Kabir, Ananya | 4 × rainy street → pexels:"rainy street india monsoon"; 2 × chai/street food → pexels:"chai street food india"; 2 × friends in rain → pexels:"friends umbrella rain" |
| — (no event) college notes | 2 Sep – 25 Nov 2019 | College campus | — | 6 × notebook notes → render:notebook (Appendix B.11) |
| `college-farewell-2020` · College farewell | 6 Mar 2020 | College campus | Kabir, Ananya, Rohan, Neha | 5 × group → pexels:"college farewell group photo"; 2 × stage → pexels:"stage speech college"; 2 × cake → pexels:"farewell cake"; 3 × selfies → pexels:"friends selfie smiling" |
| `riya-bday-2020` · Riya's birthday | 14 Jun 2020 | Parents' home | Mom, Dad, Meera, Riya | 2 × cake (1 chocolate) → pexels:"homemade birthday cake"; 2 × family → pexels:"indian family celebration home" |
| — lockdown at home | 1 Apr – 20 Dec 2020 | Parents' home | Mom, Dad | 8 × home food → pexels:"indian home cooked food"; 5 × terrace sunset → pexels:"rooftop sunset india"; 4 × family → pexels:"indian family home"; 3 × plants → pexels:"potted plants balcony" |
| `aarav-bday-2020` · Aarav's birthday | 18 Oct 2020 | Meera's home | Aarav, Meera, Mom, Dad, Riya | **1 × child blowing candles on chocolate cake (T1 target, index 01) → pexels:"child blowing candles chocolate cake"**; 2 × cake close-up (1 chocolate) → pexels:"chocolate birthday cake"; 1 × balloons/decor → pexels:"kids birthday decoration balloons"; 2 × family → pexels:"family birthday party indian" |
| `aarav-bday-2021` … `-2024` · Aarav's birthday | 18 Oct of each year | Meera's home | same | Per year: 3 × cake (≥ 2 chocolate; 1 with the child visible, tagged Aarav) → pexels:"kids birthday cake"; 1 × decor; 2 × family → **24 in total** |
| `move-blr-2021` · Moving to Bengaluru | 10–20 Mar 2021 | Koramangala flat | Riya | 6 × boxes, empty room, balcony view → pexels:"moving boxes apartment" / "empty apartment room" / "balcony city view" |
| `riya-bday-2021` … `-2024` · Riya's birthday | 14 Jun of each year | Café, Indiranagar or Koramangala/HSR flat | friends, colleagues | Per year: 2 × chocolate cake → pexels:"chocolate birthday cake cafe"; 2 × people → **16 in total** |
| `kabir-bday-2021` · Kabir's birthday | 3 Sep 2021 | Café, Indiranagar | Kabir, Ananya | 2 × chocolate cake; 1 × group |
| `ananya-bday-2022` · Ananya's birthday | 22 Jan 2022 | Koramangala flat | Ananya, Kabir | 2 × chocolate cake; 1 × group |
| `neha-bday-2023` · Neha's birthday | 9 May 2023 | Café, Indiranagar | Neha, Sana | 2 × chocolate cake; 1 × group |
| `sana-bday-2024` · Sana's birthday | 27 Mar 2024 | Office | Sana, Arjun | 2 × chocolate cake; 1 × group |
| `goa-2021` · Goa trip | 16–21 Dec 2021 | Baga Beach, Anjuna Beach, Assagao café | Kabir, Ananya, Neha | 10 × beach day → pexels:"goa beach"; **6 × beach sunset (T2 target = index 03, 18 Dec 2021, 18:05, Baga Beach, no people) → pexels:"beach sunset silhouettes"**; 6 × café food → pexels:"cafe food goa"; 5 × friends → pexels:"friends beach india"; 3 × night market → pexels:"night market lights" |
| `diwali-2022` · Diwali | 22–25 Oct 2022 | Parents' home | Mom, Dad, Meera, Aarav | 2 × rangoli → pexels:"rangoli diwali"; 2 × diyas → pexels:"diya lamps diwali"; 2 × family → pexels:"indian family diwali"; 1 × sweets → pexels:"indian sweets mithai" |
| — Jaipur sightseeing | 26 Oct 2022 | Hawa Mahal, Amer Fort | Meera, Aarav | **2 × Hawa Mahal (P0 target = index 01, front façade) → pexels:"hawa mahal jaipur"**; 1 × Amer Fort → pexels:"amer fort jaipur" |
| `pune-visit-2022` · Pune visit | 15–17 Jul 2022 | FC Road | Kabir | 5 × rain → pexels:"monsoon rain street"; 3 × street → pexels:"pune street" |
| `manali-2022` · Manali trip | 18–23 Nov 2022 | Solang Valley, Old Manali | Kabir, Ananya | **10 × snow (T6 target = index 04, 20 Nov 2022, Solang Valley, people Ananya + Kabir, snowball fight) → pexels:"friends snow mountains"**; 5 × mountains → pexels:"manali mountains"; 3 × café → pexels:"mountain cafe"; 2 × friends → pexels:"friends winter jackets" |
| `rohan-wedding-2023` · Rohan's wedding | Haldi 10 Feb, Sangeet 11 Feb, Pheras 12 Feb 2023 | Sunder Bagh lawns | Rohan, Tanvi, Kabir, Ananya, Riya | **Haldi (14): 4 × group dance in yellow (T5 target = dance-02) → pexels:"haldi ceremony dance"**; 6 × rituals → pexels:"haldi ceremony"; 4 × group. **Sangeet (16):** 6 × dance → pexels:"sangeet dance"; 4 × stage → pexels:"indian wedding stage lights"; 6 × group. **Pheras (10):** 4 × mandap → pexels:"indian wedding mandap"; 3 × couple → pexels:"indian wedding couple"; 3 × group |
| — AC service (look-alike) | 14 Mar 2023 | Koramangala flat | — | 1 × bill → render:bill_breezecool (B.2) |
| `move-hsr-2023` · Moving flat | 5–12 Aug 2023 | HSR flat | Riya | 6 × boxes and new room → pexels:"moving boxes" / "new apartment" |
| — fever | 22–24 Aug 2023 | HSR flat | — | **1 × prescription (C1 target) → render:prescription_mehra (B.8)**; 2 × medicine strips → pexels:"medicine tablets strip"; 1 × thermometer → pexels:"digital thermometer" |
| `gokarna-2023` · Gokarna trip | 13–16 Oct 2023 | Om Beach, Kudle Beach | Neha, Sana | 10 × beach → pexels:"gokarna beach"; 4 × beach sunset → pexels:"sunset beach cliffs"; 4 × friends |
| `diwali-2023` · Diwali | 11–13 Nov 2023 | Parents' home | family | 7 (same mix as 2022) |
| `sprint-*` · Sprint planning | 9 sessions: 15 Jan, 10 Apr, 8 Jul, 16 Sep, 12 Nov 2024; 13 Jan, 10 Mar, 12 May, 23 Jun 2025 | Office | Arjun, Sana | 3 × whiteboard per session → render:whiteboard (B.10); **T4 target = the Jan 2024 session, board 02, titled "ROADMAP 2024"** |
| — AC repair (target) | 12 Feb 2024 | HSR flat | — | **1 × bill → render:bill_coolair (B.1) (T3 target)** |
| — skin clinic | 18 Jan 2024 | HSR flat | — | 1 × prescription → render:prescription_rao (B.8) |
| — dental | 9 Mar 2022 | Koramangala flat | — | 1 × prescription → render:prescription_smile (B.8) |
| `arjun-farewell-2024` · Arjun's farewell | 26 Jul 2024 | Office | Arjun, Sana, Riya | 2 × cake (1 chocolate) → pexels:"office farewell cake"; 4 × group → pexels:"office team photo"; 2 × card → pexels:"farewell card" |
| `pondy-2024` · Pondicherry trip | 20–23 Dec 2024 | Promenade Beach, White Town | Kabir, Neha | 8 × beach → pexels:"pondicherry beach"; 4 × beach sunset → pexels:"sunset sea promenade"; 4 × street → pexels:"colonial street yellow houses" |
| `kavya-wedding-2024` · Kavya's wedding | Haldi 6 Dec, Sangeet 6 Dec (evening), Pheras 7 Dec 2024 | Parents' home (Jaipur) | Kavya, Mom, Meera | Haldi 5 (2 dance); Sangeet 5 (3 dance); Pheras 2 |
| `diwali-2024` · Diwali | 30 Oct – 1 Nov 2024 | Parents' home | family | 7 |
| `holi-2025` · Holi | 14 Mar 2025 | HSR flat | Sana, Arjun | 8 × holi colours → pexels:"holi colors friends" |
| — bills (non-target) | spread 2023–2025 | Flat at that date | — | 12 × electricity → render:bill_citypower (B.3); 7 × grocery → render:bill_freshmart (B.4); 5 × restaurant → render:bill_restaurant (B.5); 1 × phone store → render:bill_phonehub (B.6); 3 × pharmacy → render:bill_sharma (B.7) |
| — handwritten lists | 2021–2025 | Flat at that date | — | 4 × list → render:list (B.12), including "Packing list — Goa" dated 14 Dec 2021 |
| — screenshots | spread 2021–2025 | null | — | 10 × payment → render:ss_payquick (B.13); 8 × chat → render:ss_chatbox (B.13); 4 × e-ticket → render:ss_ticket (B.13); 2 × weather → render:ss_weather (B.13) |
| — everyday | spread 2021–2025 | Bengaluru places | Riya, friends | 15 × food → pexels:"indian food restaurant"; 10 × selfies → pexels:"young woman selfie"; 6 × office desk / team lunch → pexels:"office desk laptop" / "team lunch"; 6 × Cubbon Park → pexels:"park trees morning"; 8 × flat sunsets → pexels:"city sunset balcony"; 6 × café desserts (4 of them chocolate cakes, tagged `cake` + `chocolate`) → pexels:"chocolate cake slice cafe" / "pastry cafe dessert", dated 2023–2025 |

**Required tags:** every cake shot MUST include `cake`; chocolate ones also `chocolate`; birthday cakes also `candles` where visible. Whiteboards: `whiteboard`, `notes`, `sticky notes` (if present). Beach sunsets: `beach`, `sunset`, `sea`. Snow: `snow`, `mountain`. Bills: `bill`, `receipt`, plus `ac repair` for the two AC bills.

## Appendix B: Documents (rendered; fictional; every one has the footer `Sample document — made for a prototype`)

- **B.1 `bill_coolair`** (1080×1440) · **T3 target** · lines, in order:
  `CoolAir Services` / `AC Repair & Gas Refill` / `Invoice No: CA-2024-0212` / `Date: 12 Feb 2024` / `Customer: Riya S.` / `HSR Layout, Bengaluru` / `Gas refill (1.5 T split AC) — ₹1,800` / `Service charge — ₹650` / `Total — ₹2,450` / `Paid via PayQuick`.
  - title = `CoolAir Services`
  - things = bill, receipt, ac repair, document
- **B.2 `bill_breezecool`** (1080×1440): `Breeze Cool AC Service` / `Date: 14 Mar 2023` / `Koramangala, Bengaluru` / `AC servicing — ₹799` / `Filter cleaning — ₹300` / `Total — ₹1,099`.
  - things = bill, receipt, ac repair, document
- **B.3 `bill_citypower`** × 12 (1080×1440): `City Power Distribution` / `Electricity bill — {Mon YYYY}` / `Units used: {120–260}` / `Amount due: ₹{900–2,400}`.
  - Months: Jan, Mar, May, Jul, Sep, Nov 2024; Jan, Feb, Mar, Apr, May, Jun 2025.
  - things = bill, electricity, document
- **B.4 `bill_freshmart`** × 7: `FreshMart` / 5–8 grocery lines / `Total — ₹{…}`.
  - Dates: May 2023, Oct 2023, Jan 2024, Jun 2024, Dec 2024, Mar 2025, Jun 2025.
- **B.5 `bill_restaurant`** × 5: rotate `Spice Route Kitchen`, `Café Monsoon`, `Tandoor Tales`; 3–5 dish lines and a total.
  - Dates: 2023–2025.
- **B.6 `bill_phonehub`** × 1: `PhoneHub` / `Screen guard — ₹499` / `Back cover — ₹699` / `Total — ₹1,198`, dated 2 Sep 2024.
- **B.7 `bill_sharma`** × 3: `Sharma Medicos` / 2–3 medicine lines / total.
  - Dates: 23 Aug 2023, 19 Jan 2024, 5 Nov 2024.
- **B.8 Prescriptions** (1080×1440):
  - `prescription_mehra` · **C1 target**: `Dr. S. Mehra, MBBS — Family Clinic` / `Date: 22 Aug 2023` / `Patient: Riya S., 24` / `Complaint: Fever, body ache` / `Rx: Paracetamol 650 mg — 1 tab thrice daily × 3 days` / `ORS as needed` / `Review if fever persists`. things = prescription, medicine, document.
  - `prescription_rao`: `Dr. A. Rao — Skin Clinic`, 18 Jan 2024, a skin-cream line.
  - `prescription_smile`: `Smile Dental Care`, 9 Mar 2022, a mouthwash line.
- **B.9** Medicine strips are Pexels photos (Appendix A), not rendered.
- **B.10 `whiteboard`** (1440×1080): an off-white board with a marker font ("Permanent Marker"). The title goes in large letters across the top, followed by 3–6 bullet lines and 2–4 coloured sticky notes. Titles, in order, for each session:

| Session | Board 01 | Board 02 | Board 03 |
|---|---|---|---|
| Jan 2024 | SPRINT 12 GOALS | **ROADMAP 2024** (lines: Q1 Search revamp · Q2 Onboarding v2 · Q3 Payments · Q4 Offline mode) | RISKS |
| Apr 2024 | SPRINT 18 GOALS | RETRO | BACKLOG |
| Jul 2024 | SPRINT 24 GOALS | RETRO | OKRs Q3 |
| Sep 2024 | SPRINT 28 GOALS | RETRO | BUGS |
| Nov 2024 | SPRINT 32 GOALS | RETRO | Q1 PLAN |
| Jan 2025 | SPRINT 36 GOALS | RETRO | HIRING |
| Mar 2025 | SPRINT 40 GOALS | RETRO | BACKLOG |
| May 2025 | SPRINT 44 GOALS | RETRO | OKRs Q3 |
| Jun 2025 | SPRINT 46 GOALS | RETRO | LAUNCH CHECKLIST |

  **"ROADMAP" MUST appear only on the T4 target.** things = whiteboard, notes, sticky notes, office.
- **B.11 `notebook`** × 6 (1080×1440): ruled paper in a handwriting font ("Kalam"). Titles: `Operating Systems — Unit 3`, `DBMS: Normalisation`, `Computer Networks — TCP/IP`, `Maths: Probability`, `Compiler Design notes`, `Software Engineering — SDLC`. things = notes, notebook, document.
- **B.12 `list`** × 4: `Groceries`, `Packing list — Goa` (14 Dec 2021), `To-do`, `Gift ideas`. things = notes, list, document.
- **B.13 Screenshots** (1080×2340, flat):
  - `ss_payquick` × 10: `PayQuick` / `Payment successful` / `₹{amount}` / `To: {fictional payee}` / `{date}`.
  - `ss_chatbox` × 8: a fictional chat app, "ChatBox," with 4–6 bubbles of harmless plans ("Dinner at 8?"). Bubbles MUST NOT contain the words "sent," "forwarded" or "shared," so the §16.1 test stays deterministic.
  - `ss_ticket` × 4:
    - `SkyJet` e-ticket, BLR → GOI, 16 Dec 2021.
    - `SkyJet` e-ticket, DEL → KUU, 18 Nov 2022.
    - `RailYatra` e-ticket, Bengaluru → Pune, 14 Jul 2022.
    - `SkyJet` e-ticket, BLR → JAI, 9 Feb 2023.
  - `ss_weather` × 2: "Manali −2°C, snow" (20 Nov 2022); "Bengaluru 24°C, rain" (Jul 2024).
  - kind = screenshot; things = screenshot + payment | chat | ticket | weather.

## Appendix C: Task cards (exact text; the memory card shows as bullets)

| Id | Set | Title | Memory card lines | failingQueries (Today's) | successQueries | pinpointPath |
|---|---|---|---|---|---|---|
| P0 | practice | A family outing | "You took this on a family outing in Jaipur." · "You remember a pink building with lots of small windows." | — | "hawa mahal", "hawa mahal jaipur" | type "hawa mahal" → submit |
| T1 | X | Birthday cake | "It's from your nephew Aarav's birthday at your sister Meera's place." · "A chocolate cake with candles." · "You don't remember which birthday it was." | "cake", "birthday cake", "chocolate cake" | — | type "cake" → tapHint "Aarav's birthday" → submit |
| T2 | X | Goa sunset | "A sunset on the beach during your Goa trip with college friends." · "You're fairly sure it was 2022." | "goa sunset 2022", "goa beach 2022", "beach sunset 2022" | — | type "goa sunset 2022" → rescue maybe → submit |
| T3 | Y | AC repair bill | "The bill from when the AC repair person came to your flat." · "You think it was in March." | "ac repair bill march", "ac repair march", "ac bill march 2024" | — | type "ac repair bill march" → check "Feb" → submit |
| T4 | Y | Planning whiteboard | "A whiteboard from one of the planning meetings at work." · "The board had a big title across the top." · "You don't remember when it was." | "whiteboard", "office whiteboard", "notes" | — | type "whiteboard" → moreAdd words "“ROADMAP 2024”" → submit |
| T5 | X | Wedding dance | "The group dance at your friend Rohan's wedding." · "You think it was at the sangeet." | "rohan wedding sangeet dance", "sangeet dance", "rohan sangeet" | — | type "rohan wedding sangeet dance" → check "Haldi" → submit |
| T6 | Y | Snow in Manali | "Playing in the snow on your Manali trip with Ananya and Kabir." · "You think it was December 2022." | "manali snow december 2022", "manali december 2022", "snow december 2022" | — | type "manali snow december 2022" → rescue maybe → submit |
| C1 | control | Prescription | "The prescription from when you had a fever, soon after you moved into your new flat." | — | "prescription", "fever prescription" | type "prescription" → submit |

## Appendix D: AI prompts

### D.1 Parse (server; `temperature: 0`)
**System prompt (exact):**
```
You turn a person's photo-search text into structured search terms for THEIR OWN photo library.
Use ONLY values from the provided vocabulary. Never invent people, places, events, titles or things.
Facets: who, where, event, subEvent, when, what, words, kind.
Rules:
1. Certainty is "maybe" when the person hedges about that detail ("maybe", "I think", "probably", "around", "not sure", "?", "or something").
2. Two alternatives for the same facet ("2021 or 2022", "Goa or Gokarna") → ONE term with both values, certainty "sure".
3. Dates: {"kind":"year","year":2022} | {"kind":"month","year":2022,"month":12} | {"kind":"monthOnly","month":3} | {"kind":"range","from":"2021-01","to":"2022-12"}. Resolve "last year", "this year", "last month" using demoToday.
4. Understand Hinglish and Indian English (e.g. "shaadi" = wedding, "dawai" = medicine, "wali" is filler).
5. Words that describe things a photo cannot show (who sent it, why it was taken, feelings) are NOT terms: put them in "unmatched".
6. Output JSON only, matching the schema. No prose.
```
**User message:** `{"text": "...", "demoToday": "2025-07-01", "vocab": {...}}`

**Output schema (zod):**
```ts
{ terms: { facet: Facet; values: (string | WhenValue)[]; certainty: 'sure'|'maybe'; label: string }[]; unmatched: string[] }
```

### D.2 Captioning (build time; images only)
```
You label one photo for a photo-library prototype.
Return JSON: {"caption": string (≤ 20 words, plain), "things": string[] (ONLY from the canonical list provided, 3–8 items), "matchesShot": boolean, "reason": string (≤ 15 words)}.
"matchesShot" is true only if the photo clearly shows: {shot description}. Must include all of: {mustInclude}. Must not include: {avoid}.
Do not name or guess the identity of any person.
```

## Appendix E: Copy (exact strings; put all of them in `copy.ts`)

| Key | Text |
|---|---|
| `footer.disclaimer` | Concept prototype for a product case study. Not affiliated with or endorsed by Google. Photos: Pexels. Documents are fictional samples. |
| `search.placeholder` | Search your photos |
| `status.empty` | Type anything you remember — who, where, what, or roughly when. |
| `status.tooBroad` | {N} photos match · too many for one screen |
| `status.fits` | {N} photos match · fits on one screen (when N = 1: "1 photo matches · fits on one screen") |
| `status.zero` | No photos match all of these |
| `status.ignored` | Not found in any photo: {words} |
| `hints.heading` | Remember any of these? |
| `hints.more` | More details |
| `check.lead` | Not sure about “{term}”? Also: |
| `check.maybe` | Make it a maybe |
| `rescue.lead` | Without “{term}”, there {is\|are} {K} {photo\|photos}{timePhrase}. |
| `rescue.maybe` | Make “{term}” a maybe |
| `rescue.remove` | Remove “{term}” |
| `rescue.single` | No photos match “{term}”. |
| `rescue.fewer` | Try fewer details — tap ✕ on a detail to remove it. |
| `rescue.closest` | Showing the closest matches in time |
| `show.many` | Show {N} photos |
| `show.one` | Show 1 photo |
| `show.none` | No photos to show |
| `chip.sure` | Sure |
| `chip.maybe` | Maybe (around) |
| `chip.remove` | Remove |
| `snackbar.undo` | Detail removed · Undo |
| `results.why` | Matching {chips} |
| `results.best` | Best matches first |
| `results.narrow` | Narrow it: |
| `results.countPlain` | {N} results |
| `results.nonePlain` | No results |
| `explore.try` | Try: |
| `hood.button` | Under the hood |
| `hood.softNote` | Regular search can't use soft details today; Pinpoint would pass them as a date window or ranking hint. |
| `hood.askTemplate` | "{what} photos{ with {who}}{ at/in {where}}{ during {event/subEvent}}{ in/around {when}}." — prefix "maybe " before each maybe detail |
| `consent.title` | Help test a photo-search idea |
| `consent.body` | You'll try to find a few photos in a sample photo library using two versions of search. It takes about 15 minutes. There are no right or wrong answers — we're testing the search, not you. |
| `consent.privacy` | We record only what you tap and type in this test, plus timing. No name, email or personal photos are collected. |
| `consent.check` | I'm happy to take part |
| `intro.title` | Meet Riya |
| `intro.body` | For this test, imagine you're Riya, 26, living in Bengaluru. This is Riya's photo library: about 460 photos from 2019 to mid-2025 — college in Pune, family in Jaipur, trips, weddings, work, and lots of bills and screenshots. |
| `tour.lead` | Take a quick look through Riya's photos, like you would your own. You can continue in 30 seconds. |
| `block.header` | Version {1\|2} |
| `tutorial.1` | Type what you remember. Each detail becomes a chip. Not sure about one? Tap it and choose "Maybe". |
| `tutorial.2` | You'll see how many photos match. If it's too many, you'll get suggestions from your own library — tap any you remember. |
| `tutorial.3` | If nothing matches, you'll see which detail is probably wrong, and fix it in one tap. |
| `tutorial.try` | These suggestions come from Riya's own photos. Tap one you remember, or just search. |
| `memory.lead` | Here's a moment from Riya's life. Look carefully — it will disappear in 5 seconds. |
| `distract.lead` | Quick break before you search. |
| `card.lead` | Some time later, you want this photo again. Here's what you remember: |
| `task.start` | Start searching |
| `task.whatDoIRemember` | What do I remember? |
| `task.thisIsIt` | This is it |
| `task.giveUp` | Give up |
| `toast.found` | Found it! |
| `toast.wrong` | That's not the one — keep looking. |
| `toast.timeout` | Time's up — let's move on. |
| `seq.question` | Overall, how easy or difficult was it to find the photos in this version? (1 = very difficult, 7 = very easy) |
| `pref.question` | Which version would you rather use to find your own photos? |
| `pref.options` | Version 1 · Version 2 · No preference |
| `final.comment` | Anything else you'd like to tell us? (optional) |
| `final.thanks` | Thank you! Please tap "Download results" and send the file to the researcher. |
| `final.download` | Download results |

## Appendix F: Synonyms and stopwords

**F.1 Synonyms (alias → canonical)**
- **Things:**
  - bill ← invoice, receipt, bills
  - notes ← note, whiteboard notes, board
  - whiteboard ← white board
  - prescription ← prescriptions, dawai, doctor note
  - medicine ← meds, tablets, tablet, dawai
  - cake ← cakes
  - chocolate ← choco
  - beach ← beaches, sea side, seaside
  - sunset ← sunsets, evening sky
  - snow ← snowfall, snowy
  - dance ← dancing, dances
  - food ← khana
  - screenshot ← ss, screen shot
  - selfie ← selfies
  - ac repair ← ac service, ac servicing, ac bill, aircon
  - rangoli ← rangolis
  - diya ← diyas, lamps
- **People:**
  - Mom ← mom, mummy, maa, mother
  - Dad ← dad, papa, father
- **Event-type keywords:**
  - wedding ← shaadi, marriage, wedding
  - birthday ← bday, b'day
  - trip ← vacation, holiday
  - moving ← shifting, move
- **Places:**
  - Bengaluru ← bangalore, blr
  - Pondicherry ← pondy, puducherry
- **Sub-events:** Haldi ← haldi; Sangeet ← sangeet, sangit; Pheras ← pheras, phere, mandap

**F.2 Stopwords**
`a an the of in on at to for from with and my our me i we was were is are it that this those these one ones photo photos pic pics picture pictures image images show find search look looking where when did do wala wali wale ka ki ke`

## Appendix G: Canonical "things" tags (captioning MUST choose only from these)

`group, selfie, portrait, child, family, couple, crowd, friends, dance, stage, performance, cake, chocolate, candles, balloons, decoration, gift, card, food, thali, street food, chai, coffee, dessert, sweets, fruit, beach, sea, sand, sunset, sunrise, mountain, snow, rain, umbrella, street, market, night, lights, cafe, restaurant, office, desk, laptop, whiteboard, sticky notes, notes, notebook, list, home, terrace, balcony, room, boxes, plant, flowers, fort, palace, monument, park, tree, sky, rangoli, diya, holi colors, haldi, yellow, mandap, garland, stage lights, bill, receipt, ac repair, electricity, prescription, medicine, thermometer, document, screenshot, payment, chat, ticket, weather, city, car`
