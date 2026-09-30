# implementationplan.md: Pinpoint

Document 4 of 4, the last before code. Follows `architectureplan.md` → `edgecase.md` → `evals.md`.

**Deadlines (from the brief):**

| Date | What |
|---|---|
| **Wed 30 Sep** | Planning finished (today) |
| **Sun 4 Oct** | Public URL deployed and working, leaving time for user tests |
| **Sun 4 Oct – Tue 6 Oct** | User tests: at least 3 Assisted Typers (Part 6) |
| **Wed 7 Oct, 3:59:00 pm IST** | Submission: deck (PDF) and links. Nothing is accepted after this, even by a few seconds |

**The build can't use the whole window.** The deck (10 slides), the Part 6 write-up and the metric framework all need 5–7 Oct. So this plan aims to have **Pinpoint demo-able by the end of Fri 2 Oct** and **release-ready by the afternoon of Sun 4 Oct**.

---

## 1. Rules that govern every phase

| # | Rule |
|---|---|
| **I1** | **Every phase ends deployed.** Push to `main`, Vercel builds, and the production URL works. No phase ends on a local branch. |
| **I2** | **Every phase ends with its eval green.** Each phase names an eval from `evals.md` §10. A phase is done when that eval passes, not when the code exists. |
| **I3** | **`main` is always demo-able.** From P4 on there is always something worth showing. If a change breaks the rehearsed path, it doesn't merge. |
| **I4** | **Every phase and sub-phase ends with a claude-in-chrome check** on the production URL at 390×844, following `evals.md` §6.6: screenshots beside the references, zero console errors, and GIFs on the demo-critical paths. Findings are recorded in `evals/chrome/<phase>.md`. |
| **I5** | **Record every decision.** Deviations go in `DECISIONS.md`, working context in `CLAUDE.md`, and each phase is tagged (`p0-scaffold` … `v1.0-demo`), so there is always a known-good commit to roll back to. |
| **I6** | **Ask; don't guess the shell.** No shell screen is built before its screenshots are in `reference-capture.md`. If a screen turns out ambiguous mid-build, I ask for another screenshot rather than reconstruct it. |
| **I7** | **Simplest thing that holds** (architecture P7). If something here can be done more simply without touching the demo path or the test's validity, do it and log it. |

---

## 2. Sequence and dependency

```
P0 scaffold ──▶ P1 library (placeholder) ──▶ P2 engine ──▶ P4 Pinpoint ★ DEMO-ABLE
     │                 │                                   ▲       │
     │                 └──▶ P5a photo pipeline (runs in the background: fetch · vision · contact sheet)
     │                                                     │       ▼
     └── screenshots requested ──▶ P3 shell ───────────────┘   P5b real library + AI parser
                                                                   │
                                                                   ▼
                                                               P6 test flow · logs · dashboard
                                                                   │
                                                                   ▼
                                                               P7 hardening · walkthrough · release
```

**The ordering is deliberate.**
- **The money shot comes fourth, not last.** After P4, the Search tab with working Pinpoint exists on a faithful shell and can be shown to anyone. Everything after that is realism, evidence and safety.
- **Two things run in parallel with the build**, because both depend on the PM or on slow network work:
  - the **iOS screenshots**, requested at P0 and needed by P3;
  - the **photo pipeline**, which starts in P1 and is reviewed by the PM at the end of P4.
- **The engine is built before the shell.** P2 needs no screenshots, so it fills the time while the captures arrive.

### Schedule

| Phase | Target | Effort | Tag |
|---|---|---|---|
| P0 Scaffold and pipeline | Wed 30 Sep (evening) | 0.25 day | `p0-scaffold` |
| P1 Library, placeholder mode | Thu 1 Oct (morning) | 0.5 day | `p1-library` |
| P5a Photo pipeline, in the background | Thu 1 Oct → Fri 2 Oct | runs alongside | — |
| P2 Engine | Thu 1 Oct (afternoon → night) | 0.75 day | `p2-engine` |
| P3 Google Photos shell | Fri 2 Oct (morning) | 0.5 day | `p3-shell` |
| **P4 Pinpoint ★** | **Fri 2 Oct (afternoon → night)** | **0.75 day** | **`p4-demoable`** |
| P5b Real library and AI parser | Sat 3 Oct (morning) | 0.5 day | `p5-real` |
| P6 Test flow, logs, dashboard | Sat 3 Oct (afternoon → night) | 0.75 day | `p6-harness` |
| P7 Hardening and release | Sun 4 Oct (morning → 3 pm) | 0.5 day | `v1.0-demo` |
| Pilot, then user tests | Sun 4 Oct (evening) → Tue 6 Oct | — | — |
| Deck | Mon 5 Oct → Wed 7 Oct (noon) | — | — |

**Slack:** there's none built into the build days. The descope ladder (§12) is the slack, and it's decided at **the end of Fri 2 Oct**, not on Sunday.

---

## 3. What the PM supplies, and when (the critical path runs through these)

| # | Input | Needed by | Blocks |
|---|---|---|---|
| 1 | ~~GitHub repo name and Vercel project name~~. **Settled 30 Sep:** repo `Arvind710/google-photos-mvp` (private), Vercel project `google-photos-mvp` → **https://google-photos-pinpoint.vercel.app**. The URL goes into the deck once and never changes. | P0 | Everything |
| 2 | **`OPENAI_API_KEY`** from a separate project with a **$10 hard monthly budget limit**, and **`PIXABAY_API_KEY`** (free, instant; D21: Pexels paused new keys) | Start of P1 | P5a, P5b |
| 3 | **iOS screenshots, batch 1:** the Photos tab (top, and scrolled with date headers), Search landing, search while typing, results, no results, the Ask Photos bar and its states | **Noon Thu 1 Oct** | P3 |
| 4 | **iOS screenshots, batch 2:** the viewer, the info sheet swiped up, the account sheet, Collections and one album, any filter chips on results | Evening Thu 1 Oct | P3 |
| 5 | **Contact-sheet review**: approve or swap every target photo, then skim the rest (about 45 min) | Night Fri 2 Oct | P5b |
| 6 | **Google Apps Script deploy**: I supply `Code.gs` and step-by-step instructions (about 10 min in the PM's Google account) → `LOG_WEBHOOK_URL` | Sat 3 Oct | P6 |
| 7 | **L3 fidelity grades** for each screen (A/B/C, `evals.md` §6.3) | P3 and P4 exits | P7 |
| 8 | **One pilot person** outside the segment, on an iPhone | Sun 4 Oct (afternoon) | User tests |
| 9 | **At least 3 Assisted Typers recruited and scheduled** for 4–6 Oct, using the screener in the segmentation tree's survey version, with Q7 → "Assisted Typer" | **Start recruiting now** | Part 6 |

If an input is late, the phases that need it wait, and the phases that don't are pulled forward. P2 needs nothing from the PM, which is why it sits where it does.

---

## 4. P0: scaffold and deployment pipeline

**Goal:** a live, empty Google Photos-shaped URL with the deploy loop proven before any feature work.

**Work**
- `git init` in this folder (`Docs/` already here). Private GitHub repo via `gh` (authenticated as `Arvind710`). Vercel project linked with the Vercel CLI (installed; Node 24, npm 11).
- Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4; Vitest and Playwright wired into `npm test`. Versions and configs come from the Myntra repo: `package.json`, `vitest.config.mts`, and `playwright.config.ts` with the `EVAL_BASE_URL` and one-worker notes.
- **Carried over from Myntra and adapted:** `DeviceFrame.tsx`, `device-frame.css`, `QrHandoff.tsx`, `qr-code.ts`, `ImageFallback.tsx`, and the `ErrorBoundary` → `FeatureBoundary` pattern. The rotate-prompt copy is reworded for Google Photos.
- `app/tokens.css` with **provisional** tokens. Every value is marked `/* provisional until reference-capture */`.
- `layout.tsx`:
  - `robots: noindex, nofollow`, and `viewportFit: cover`;
  - forced light colour scheme;
  - self-hosted font through `next/font`, which is provisional.
- `public/robots.txt` disallowing everything.
- `lib/copy.ts` with every string from spec Appendix E, plus the three approved new strings.
- `lib/engine/types.ts` (spec §7 verbatim, plus the architecture §6 additions) and `lib/engine/constants.ts`.
- **Build checks wired in from day one:**
  - the key-leak grep over `.next/static`;
  - the static ban on `Date.now` and `Math.random` in `lib/engine` and `data/`;
  - the anti-rigging grep (`evals.md` A3, which passes trivially until there's code to check).
- `CLAUDE.md`: a reading order (the spec → the four docs → `reference-capture.md`), a phase table, commands, and the production URL.
- `DECISIONS.md` seeded with D1–D20 from `architectureplan.md` §20.
- `README.md`: build, run, test and deploy.
- **Screenshot request, batch 1, goes to the PM** (§3, item 3).

**Definition of done:** a push to `main` produces the working production URL unattended, showing the device frame and an empty tab bar.

> **✅ Eval E0** (`evals.md` §10): build green · device frame correct at 375, 390, 768 and 1440 px · a push reaches production unattended · `robots` and `noindex` present · key-leak and clock checks wired in.
> **claude-in-chrome:** open production, check the frame at desktop and at 390×844, zero console errors.

**Risk:** low. **Cut option:** none; this is the foundation.

---

## 5. P1: the library in placeholder mode

**Goal:** Riya's whole world, typed, validated and committed, before anything reads it. The engine and the shell never wait on real photos.

**Work**
- **`scripts/plan/shots.json`**, authored from spec Appendix A (about 460 items across about 100 shot groups). For each group:
  - event, sub-event, dates, place, people options, count;
  - source (a Pexels query with `mustInclude`/`avoid` and **2–3 alternate queries**, or a render template with fields);
  - target markers.
- **Document and screenshot contents** from spec Appendix B, as template **field data**:
  - every text line and title for bills, prescriptions, whiteboards (all 27 titles in the Appendix B.10 order), notebooks, lists, PayQuick, ChatBox, tickets and weather;
  - the placeholder image comes later. The engine only reads the text, so the text is complete now.
- **`data/tasks.json`** from spec Appendix C: cards, failing and success queries, Pinpoint paths.
- **`scripts/build-index.ts`**, seeded with `20260929`:
  - `takenAt` values spread between 07:00 and 22:00, with the targets' exact times;
  - people subsets following the tagging rule;
  - places (documents take the flat where Riya lived on that date), events and labels, sub-events, kinds, `things`, `text` and `title`;
  - ids `p0001…` in chronological order;
  - the vocabulary, including the **distinctive-token place aliases** (D16);
  - the `people` and `albums` arrays (architecture §6).
- **Placeholder images:** an 800×800 PNG per stock shot (a colour derived from the event id, with the label and first three things), plus text-on-card placeholders for documents. Full-size and thumbnail WebP files come from `sharp`.
- **`scripts/validate-library.ts`** as in `evals.md` §5.1: zod, the §6.5 clusters and their dated rules, targets, `ROADMAP` only on T4, no `sent`/`forwarded`/`shared` in chats, files, sizes, the tagging rule, and the **anti-rigging hash** of `tasks.json` and the targets (A4).
- **P5a starts here, in the background** (see §9): the first `fetch-photos` run is kicked off as soon as the Pexels key arrives.

**Definition of done:** `npm run validate` passes on the placeholder library, and the cluster statistics printed by `build-index` match spec §6.5.

> **✅ Eval E1:** `evals.md` §5.1 in full · the A4 hash committed · `library.json` ≤ 400 KB gzipped.
> **claude-in-chrome:** a temporary debug grid of all items at `/?dev=1` (removed in P3), to eyeball dates and labels.

**Risk:** medium. This is where a cluster rule turns out to be unreachable with the shot plan as written. If so, **add look-alikes dated after the target** (spec §6.5), never edit a target or a task, and log it.
**Cut option:** none. Everything reads this.

---

## 6. P2: the engine

**Goal:** `lib/engine` complete, pure, deterministic and provably correct, and the task validation passing.

**Work, in order:**
1. `normalise`, with diacritic folding and digit-group normalisation.
2. `vocab` (read at runtime from the built library).
3. `parseLocal`:
   - hedges, including trailing hedges, `shayad`/`lagbhag`, and hedge + alternative (D15);
   - dates, alternatives, longest match first;
   - the guarded fuzzy step (D16).
4. `match`, `rank` and `state` (including `UNRECOGNISED`, D14).
5. `hints`, `more` and `check` (the recalled-only rule and the label tie-break, D18).
6. `rescue`: maybe-date culprits and escalation (D19).
7. `compile`, and the `runSearch` façade with its fault guard.
8. `lib/parse/client.ts` for the **re-parse model**: `rawText` + span-keyed overrides + `added` → terms (D13), plus the local-only path; the AI hook is stubbed until P5b.

**Tests and scripts:**
- **Unit tests,** written alongside each module: `evals.md` §4.1–§4.8 and §4.10, and the fixture library for hints, check and rescue with hand-computed expected values.
- **`scripts/validate-tasks.ts`:** failing, success and path replays, **reachability within ≤ 2 actions** (§5.4), and the P0/C1 guardrail (§5.2.4).
- **`scripts/sweep.ts`:** generates `evals/sweep.md` from the query list in `evals.md` §5.5.

**Constraint:** no React import anywhere in `lib/engine` or `lib/parse`. That's what keeps every eval cheap.

**Definition of done:** L1 is 100% green in both time zones; `validate-tasks` passes, reachability included; the first sweep is generated and reviewed.

> **✅ Eval E2:** `evals.md` §4.1–§4.8, §4.10 · §5.2–§5.4 on the placeholder library · sweep reviewed for R1, R3 and R5.
> **claude-in-chrome:** a bare dev page (`/?dev=1`) with a text box printing `runSearch` output for the explore examples. The point is to see the numbers in a browser, not in Node only.

**Risk: the highest in the build.** This is where the spec's worked examples meet the real library (`Aarav's birthday · 15`, K(2022) = 6, Haldi · 4). If a number differs, the **library is fixed first** (the §6.5 rule). The **spec's thresholds are fixed second, and only with a logged reason** (spec §0).
**Cut option:** none. This is the feature.

---

## 7. P3: the Google Photos shell

**Goal:** Riya's library in a clone the audience can't tell from the real iOS app, with plain search (Today's search) working end to end.

**Precondition:** screenshot batches 1 and 2 are in. `Docs/reference-capture.md` is written first: observed layout, spacing, type, colours, icons and copy for each screen, and **the real tokens replace the provisional ones**.

**Sub-phases** (each ends with a deploy and a claude-in-chrome check):

| Sub-phase | Work |
|---|---|
| **P3a: Photos tab** | Top bar (pinwheel, wordmark, avatar), Memories carousel if the capture shows one (cut-able), a timeline grid of about 460 items with month and date headers (newest first, lazy thumbnails in fixed boxes), and the tab bar with safe areas. Tapping a photo opens the viewer. |
| **P3b: Search tab and viewer** | Search landing built from the library (People row with avatars, Places, Things, Documents, Screenshots, as the capture shows) and the Ask-style bar. **Today's search:** a plain input (iOS attributes, ≥ 16 px, `enterKeyHint`), typing suggestions if the capture shows them (D8), results screen, No results. The viewer: full screen, swipe, info sheet, history-entry back. The view state machine (landing / compose / results) with `?view=`. |
| **P3c: Collections and account sheet** | Albums derived from events, with an album page reusing the grid. The account sheet with the **Labs "Pinpoint" row wired to the store**, which in P3 only switches the version flag. `data-inert` on every non-built control. `?v=`, `?explore=1`. Remove the `/?dev=1` pages. |

**Definition of done:** Today's search works end to end on a faithful shell: type, Enter, results, viewer, back. The route crawl is clean.

> **✅ Eval E3:** `evals.md` §6.2–§6.3 for screens 1–9, graded by the PM (A on screens 1, 2, 4 and 7) · §7.3 route and tap crawl · §7.5 iOS attributes · acceptance criterion 9 (Today's `goa sunset 2022` → No results).
> **claude-in-chrome:** the full §6.6 protocol for each sub-phase. Side-by-side screenshots against the references are the working loop: screenshot, list differences, fix, redeploy, repeat.

**Risk:** medium-high. Fidelity is the primary success criterion (architecture P1), and this is where it's won or lost.
**Cut option:** the Memories carousel, then Collections depth (albums visual only). **Never cut:** the Photos grid, the Search tab, the results screen or the viewer.

---

## 8. P4: Pinpoint in the Search tab ★ the artefact becomes demo-able

**Goal:** the capability, inside the real-looking app, working on every demo path and on any query an executive types.

**Sub-phases:**

| Sub-phase | Work |
|---|---|
| **P4a: Token input and status** | `TokenInput` on the re-parse model (D13): chips morph as you type; Backspace selects and then removes; ✕ clears; Undo snackbar. `Chip` sure vs. maybe (dashed, `~`, italic, aria-label). `ChipPopover`. `StatusLine` for all five states, with the ignored-words line. `ShowButton`. `PinpointPanel` pushes the landing content down. |
| **P4b: Hints and More details** | `HintRow` (≤ 4 chips with counts, hint-promotes-maybe) and `MoreSheet` (tabs, filter, rows with + and ~, thumbnails, `No matching details`). |
| **P4c: Check and Rescue** | `CheckRow` (siblings, "Make it a maybe", recalled-only) and `RescueCard` (lead sentence and time phrase, maybe/remove, **Show closest in time**, escalation note, `rescue.fewer` with ✕ on chips). |
| **P4d: Results, toggles, Under the hood** | The Pinpoint results screen: live refinement (200 ms), the "Why" line, a one-line refinement row, month-grouped vs. flat "Best matches first", **24 on one screen at 390×844**. The Labs toggle and `?v=` switch the whole search. The explore-only segmented toggle and example chips. The **Today → Pinpoint reveal** keeps `rawText`. `UnderTheHood` (parser, counts and K_t, state, hint-score table, check/rescue working, the compiled regular and Ask queries). `FeatureBoundary` and the preview-only fault hook. |

**Definition of done:** every step of the executive walkthrough (architecture §3) works on production, and so does a stranger's query.

> **✅ Eval E4:** `evals.md` §7.1 criteria 1–10 and 15 · §7.2 walkthrough spec (draft) · §6.4 feature fidelity · sweep R2 and R4 reviewed · §7.4 error injection · **GIFs** of every demo-critical path (§6.6.5).
> **claude-in-chrome:** the §6.6 protocol for each sub-phase, plus a "stranger" pass: 15 unscripted queries from the sweep's curiosity list, typed live.

**Milestone:** tag `p4-demoable`. **From here the artefact can be shown to anyone**, on placeholder photos.

**Risk:** medium. The token input is the most intricate component, and it's where the re-parse model has to feel natural rather than jumpy (chips morphing). If morphing reads badly, soften it with a 150 ms cross-fade, logged. Don't switch to a one-way chip model, which breaks `rohan wedding`.
**Cut option:** More-sheet thumbnails (SHOULD); the example chips in explore mode. **Never cut:** chips, maybe, the count, hints, More (Words tab), check, Rescue, the reveal.

---

## 9. P5: real photos, documents and the AI parser

### P5a: the photo pipeline, in the background from P1

Runs alongside P1–P4 as scripts, touching no app code:
- `fetch-photos.ts`: Pexels search with `per_page=40`; alternate queries when needed; a global used-set; ids pinned in `plan/selections.json`.
- `vision-check.ts`: OpenAI vision (`VISION_MODEL`); accept or reject plus a reason only; cached in `plan/vision.json`.
- `people-avatars.ts`: one portrait per person.
- `review-sheet.ts`: a static HTML contact sheet with the **targets first**, then each group with its tags. Its reject and replace loop runs until every group is full.
- `render-docs.ts`: Playwright renders every Appendix B template. Bills, notes and whiteboards get the "photographed" treatment (a seeded ±2° rotation, a shadow, a table background); screenshots are flat at 1080×2340. Each carries the footer `Sample document — made for a prototype`.

**PM checkpoint (§3, item 5), night of Fri 2 Oct:** the contact sheet is reviewed. Targets are approved one by one. Gaps (haldi, sangeet, children with cakes) are decided: another query, a substitute, or an AI-generated image as a flagged last resort.

### P5b: integration (Sat 3 Oct, morning)

- Re-run `build-index` with the real images and rendered documents. `validate-library`, `validate-tasks` and reachability all re-run on the real library, and the **sweep diff is reviewed** (R1–R5).
- `/credits` generated from `credits.json`.
- **`/api/parse`** (architecture §8.2, as amended):
  - OpenAI Structured Outputs, validated with zod against the vocabulary;
  - the union merge, freshness guard, and discard of late-after-submit results (D17);
  - 2.5 s timeout, LRU cache, 60/min per IP + user-agent, `PARSE_ENABLED`, and the 200-character cap.
- **Model selection:** a latency smoke test from India on 2–3 current small OpenAI models. Pick the fastest that passes the golden set. Record the model, its p95 and the spend in `DECISIONS.md`.
- **Golden set** (`evals.md` §4.9): 40 queries. Run by hand; the bar is ≥ 90% exact and 100% valid.
- Prefetch the demo targets' full-size images; fall back to the thumbnail offline (D20).
- Set the Vercel env vars: `OPENAI_API_KEY`, `PARSE_MODEL`, `VISION_MODEL`, `PARSE_ENABLED`.

**Definition of done:** the demo URL shows Riya's real-looking library. No placeholder is left anywhere on the deployed URL (architecture §11.2).

> **✅ Eval E5:** `evals.md` §5.1–§5.5 re-run on the real library · the PM's contact-sheet sign-off · §4.9 golden set · criteria 13–14 · §7.4 offline and cold open.
> **claude-in-chrome:** the full walkthrough on production with real photos; a GIF of the Hinglish/AI beat; an airplane-mode run (AI "off", everything else works).

**Risk:** medium. There are two: Pexels gaps in Indian-specific scenes, and target photos that don't match the memory cards. Both are caught by the contact sheet a day before they matter.
**Cut option:** the AI parser. The local parser already covers every task and every demo beat except the Hinglish one, which can be done with `shayad` locally. **Never cut:** real photos on the demo URL.

---

## 10. P6: the test flow, logging and dashboard

**Goal:** a `/test?p=n` link that a tester completes on their own phone in about 15 minutes, producing trustworthy numbers without anyone watching.

**Sub-phases:**

| Sub-phase | Work |
|---|---|
| **P6a: The flow** | The `TaskRunner` state machine (architecture §12.1): participant number, consent, persona intro, 30 s tour, tutorial (3 cards plus the guided "beach" try), memory moment (5 s, can't be skipped, **pauses while hidden**), distraction step (seeded, 20 s cap), memory card, search with the 180 s timer, Give up after 30 s, "What do I remember?", "This is it" in the viewer, the found/wrong/timeout toasts, block-end SEQ, preference and comment, thank-you. `schedule.ts` (the g = p mod 4 table, rotation, P0/C1 placement). **Version names never shown.** Back is swallowed; there are no `confirm()` calls. |
| **P6b: Logging and export** | `logger.ts` covers every event in spec §13.2, plus `task_restarted`. Metrics computed at emit time. A `localStorage` mirror (wrapped in try/catch), with Resume that restarts the current attempt (D20). Download plus the iOS hint. `/api/log`, forwarding at each block end and at the end of the session (D12). `scripts/webhook/Code.gs` and its setup steps; the PM deploys it (§3, item 6) → `LOG_WEBHOOK_URL`. |
| **P6c: Dashboard** | Drag and drop, zod, de-duplication and flags, summary cards per version, a version × task table, a per-participant table, Pinpoint diagnostics, first queries, SVG bars (values and pattern), CSV exports, and **§14.2 targets read from `evals/targets.json`** (committed now, per A7). |

**Definition of done:** the five synthetic bot sessions (`evals.md` §8.3) run end to end, and the dashboard reproduces their expected metrics exactly.

> **✅ Eval E6:** `evals.md` §8.1–§8.6 at 100% · criteria 11–12.
> **claude-in-chrome:** one complete human-speed session on production at 390×844 (as participant 99, excluded later), checking every screen's copy against Appendix E; the webhook row arrives in the Sheet.

**Risk:** medium. There are many screens, but they're simple. The risk is subtle metric bugs, which the bots exist to catch.
**Cut option:** the dashboard charts (keep the tables), then the webhook (keep the download; ask testers to send the file). **Never cut:** counterbalancing, the memory moment, first-search logging, the download.

---

## 11. P7: hardening and release

**Goal:** a known-good, tagged, rehearsed artefact, and a URL that goes into the deck once.

**Work**
- Verify every **DEMO-CRITICAL** and **TEST-CRITICAL** item in `edgecase.md` §16 individually, using the cross-reference in `evals.md` §12.
- The device matrix: WebKit iPhone 13 and SE, Chromium Pixel 7, desktop at 1440 and 1280. Both time zones. Offline. Cold open on Fast 4G. The budgets (`npm run budgets`) and Lighthouse.
- **Real devices:** the PM's iPhone in Safari and one Android phone in Chrome. The full walkthrough, plus one full test session on each.
- Write **`Docs/walkthrough.md`**, the executive script in Myntra's format:
  - before the room: warm-up, the 1920×1080 or 80% zoom instruction, and the rule of no pushes after the rehearsal;
  - the beats, with exact expected on-screen text;
  - the three moments that make the argument;
  - "if someone takes the phone";
  - what is deliberately not live;
  - `?explore=1` and `?hood=1`.
- Finalise `walkthrough.spec.ts` against production in both time zones.
- Confirm `robots` and `noindex`, and decide on Vercel Deployment Protection. `README.md` and `CLAUDE.md` brought up to date.
- **Pilot session** (§3, item 8): one person outside the segment on an iPhone. Check the Sheet row, the dashboard numbers and the clarity of the iOS download hint. Fix what it finds.
- Tag **`v1.0-demo`**. Hand the PM the three URLs:
  - `/` (with `?v=pinpoint` and `?explore=1` variants);
  - `/test?p=<n>`;
  - `/dashboard`.

> **✅ Eval E7, the release gate:** everything under "Before the artefact is shown to anyone" and "Before the first tester" in `evals.md` §10.
> **claude-in-chrome:** the final walkthrough on production with GIFs of all five demo-critical paths, kept for the deck.

**After release:**
- `main` is frozen, except for fixes to defects found by testers. Each fix gets the full `npm test` run and a re-tag (`v1.0.1`).
- On demo day, **no pushes after the rehearsal**.

---

## 12. The descope ladder

If the schedule slips, cut **in this order** and stop as soon as you're back on track. **Decide at the end of Fri 2 Oct**, not on Sunday.

| # | Cut | Cost |
|---|---|---|
| 1 | The Memories carousel on the Photos tab | Low: the grid carries the tab |
| 2 | Collections depth (albums visual only, no album page) | Low: not on the demo path |
| 3 | More-sheet thumbnails (a SHOULD) | Low: the counts carry the rows |
| 4 | Dashboard charts (keep the tables and CSV) | Low: charts can be drawn in the deck from the CSV |
| 5 | The webhook (keep the download; testers send the file) | Medium: more friction on iOS, and data loss if someone forgets |
| 6 | Typing suggestions in Today's search (D8) | Medium: the baseline looks slightly less real |
| 7 | The AI parser (local only) | Medium: loses the "AI understands messy input" beat. The Hinglish beat survives with `shayad` locally |

**Never cut:**
- the engine;
- chips and maybe, the live count, hints, More (Words), check, Rescue;
- the Today → Pinpoint reveal;
- real photos on the demo URL;
- shell fidelity on the demo-path screens;
- counterbalancing, the memory moment and first-search logging;
- every DEMO-CRITICAL and TEST-CRITICAL item.

The last line is the point: everything that protects the room and the evidence stays, whatever else goes.

---

## 13. How each change is made (the working loop)

1. **Write the tests first** for engine work: the expected values come from the spec, `edgecase.md` or `evals.md`, never from running the code.
2. **Build on `main` in small commits** while it's green; use a branch (and its preview URL) for anything risky, such as the token input.
3. **`npm test` locally**, then push. Vercel runs `validate-library` and `validate-tasks` before `next build`, so a library that breaks a task **can't deploy**.
4. **Check production with claude-in-chrome** (I4). Fix, redeploy, re-check.
5. **Record it:** `DECISIONS.md` for any deviation; `CLAUDE.md` phase table; `evals/chrome/<phase>.md`.
6. **Tag at phase exit.** Commit messages say what changed and why, in plain words, and end with the co-author line.

---

## 14. Decisions still open, and when each is forced

| Item | Source | Forced by |
|---|---|---|
| ~~The repo and Vercel project names~~. Settled 30 Sep: `google-photos-mvp` | §3, item 1 | Settled |
| ~~Typeface, tokens, the exact placement of the Ask bar and typing suggestions, the info-sheet fields~~. Settled at P3: Google Sans, the captured palette, both search modes as captured, info sheet per capture §7 | `architectureplan.md` §23 | Settled |
| ~~Whether the real app autocorrects in search~~. Settled: off in both versions | `edgecase.md` §18 | Settled |
| ~~Whether the viewer rotates to landscape~~. Settled: no; a phone held sideways gets the rotate prompt | `edgecase.md` §18 | Settled |
| ~~The Memories carousel: live or cut~~. Settled: live | `architectureplan.md` §23 | Settled |
| ~~`PARSE_MODEL` / `VISION_MODEL`, and whether the client sends the vocabulary or the server holds it~~. Settled at P5: gpt-4.1-mini for both; the server holds the vocabulary (`DECISIONS.md`, P5a/P5b) | `architectureplan.md` §23 | Settled |
| ~~Pexels gaps (haldi, sangeet, children with cakes)~~. Settled: Pixabay plus PM-approved AI images (D21); contact sheet approved 1 Oct | `architectureplan.md` §11.3 | Settled |
| ~~The golden set's ≥ 90% bar~~. Settled at P5b: met (95% and 100% exact, 40/40 valid) | `evals.md` §14 | Settled |
| R4's ≥ 80% bar (sweep helpfulness), not yet formally reviewed on the real library | `evals.md` §14 | **P7** |
| ~~How first-search success is reported~~. Settled 1 Oct: the D26 first-screen rule is the headline; rank ≤ 24 (the spec's definition) is a secondary column (`DECISIONS.md`, P6) | spec §14.1, D26 | Settled |
| Vercel Deployment Protection on or off | `architectureplan.md` §16 | **P7** |
| Whether the sweep ships as a deck appendix | `evals.md` §14 | The deck |

---

## 15. What this plan assumes

Stated now, so a wrong assumption is caught today rather than on Sunday.

- **Toolchain:** `gh` is authenticated as `Arvind710`, and Node 24, npm 11 and the Vercel CLI are installed. All were verified on 30 Sep.
- **The PM can take iOS screenshots on 1 Oct** and review the contact sheet on the night of 2 Oct.
- **Pexels has usable coverage** for most shot groups; the gaps are Indian-wedding specifics, planned for in P5a.
- **A current small OpenAI model with Structured Outputs** meets the p95 ≤ 1.2 s target from India. If none does, the AI parser only runs when the typing pauses, since the local parser never waits. The fallback is the descope ladder's rung 7.
- **The Vercel Hobby tier is enough.** Assets are about 90 MB, far under the bandwidth limit, and the API routes run in about 2.5 s (`architectureplan.md` §22).
- **Testers are being recruited now.** The build finishing on 4 Oct is worthless without 3 Assisted Typers scheduled for 4–6 Oct.
- **The deck is built on 5–7 Oct**, from the dashboard's CSVs, the chrome GIFs, the sweep's survey-query rows and `walkthrough.md`. That time is what finishing the build on 4 Oct protects.
