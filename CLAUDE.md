# Pinpoint — working context

A high-fidelity clone of the **Google Photos iOS app** with one new search capability, **Pinpoint**. It helps people who only partly remember a photo turn what they remember into a first search that finds it: sure/maybe chips, a live count against one screen (24), stand-out hints, "Check your guess", and Rescue.

It's for a product case study (Sept 2026 graduation problem, Google Photos Core Experience). It's demoed live to Google Photos executives and tested with at least 3 Assisted Typers. **Fidelity to the real app and a flawless demo path are the primary success criteria.**

**Deadlines:** deploy **Sun 4 Oct 2026**; user tests 4–6 Oct; submission **Wed 7 Oct, 3:59 pm IST**.

## Read these first, in order

1. `Docs/10_pinpoint_prototype_spec.md`: the source spec. **Normative for every number and every string** unless a doc below records a deviation.
2. `Docs/architectureplan.md` → `Docs/edgecase.md` → `Docs/evals.md` → `Docs/implementationplan.md`: the four planning documents, written in that order before any code.
3. `Docs/reference-capture.md` (from P3): verified iOS Google Photos facts. **Supersedes any reconstructed value.**
4. `DECISIONS.md`: every deviation and judgement call. Add to it; never silently deviate.

Research context: `Docs/analysis.md` (simulated survey), `Docs/Sept Problem.pdf`, `Docs/Articulation segmentation- decision tree.pdf`.
The model this follows is the Myntra MVP at `~/Downloads/Myntra Project MVP` (reused: device frame, QR handoff, image fallback, feature boundary, test configs).

## Where the build stands

| Phase | State |
|---|---|
| P0 Scaffold and pipeline | **done**, tagged `p0-scaffold`. Eval E0 green: 12/12 e2e against production, push-to-deploy proven, 0 console errors |
| P1 Library (placeholder) | **done**, tagged `p1-library`. Eval E1 green: validate-library (all §6.5 clusters and dated rules, targets, content, tagging, lock) in the Vercel build; 16/16 e2e against production |
| P2 Engine | **done**, tagged `p2-engine`. 103 unit tests in two time zones; validate-tasks 52/52 incl. reachability (every failing query → target in 1 tap); sweep of 103 queries committed |
| P3 Google Photos shell | **done**, tagged `p3-shell`. Photos tab + viewer, classic search, Ask mode (D24), account sheet → Settings → Preferences → Gemini features with the **Pinpoint · Labs** switch (D28), Collections + album page. 60 e2e green; Chrome checks in `evals/chrome/p3a.md`, `p3.md` |
| P4 Pinpoint ★ | **done**, tagged `p4-demoable`. Chips (D13), live count, hints, More details, check, Rescue, results (D31), Ask mode, explore bar, Under the hood; D26 first-screen model in `lib/results.ts`, proved by validate-tasks and e2e. 100 e2e green; Chrome check + 5 GIFs in `evals/chrome/p4.md` |
| P5 Real photos and AI parser | **done**, tagged `p5-real`. Contact sheet approved; 368 real photos + 94 rendered documents (`scripts/render-docs.ts`); `/api/parse` on gpt-4.1-mini (golden set 95–100%, `npm run eval:ai`), union merge + grounding rules (DECISIONS P5b); `/about`, `/credits`; flags kept in URLs. 114 e2e green; `evals/chrome/p5.md` |
| P6 Test flow, logs, dashboard | **done**, tagged `p6-harness`. `/test?p=n` (runs the same SearchView in an isolated store; no version names), every §13.2 event + first-screen visibility measured in the browser, localStorage + Resume, `/api/log` → webhook, `/dashboard` (outside the phone frame, `app/(phone)` route group), `evals/targets.json`. Five hand-checked bot sessions (`e6-bots`). First-search success: first screen headline, rank ≤ 24 beside it (DECISIONS P6). 133 e2e + 143 unit green; `evals/chrome/p6.md`. Webhook URL and a neutral tester host still with the PM |
| P7 Hardening and release | **nearly done** (not yet tagged: the final production Chrome/GIF pass is left, then tag `v1.0-demo`; see 3.md). Offline-safe search navigation (history.pushState), lost-tap fixes, budgets in every build, route crawl, cold open on Fast 4G, offline beats, `Docs/walkthrough.md` + `npm run walkthrough` (iPhone 13 / SE, Pixel 7, desktop × two time zones). Release gate cross-referenced in `evals/chrome/p7.md`. Left for the PM: real-device runs, the pilot, rehearsals |

## Stack and commands

Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, Vitest, Playwright (WebKit + Chromium). `app/tokens.css` is the **only** file with colour values. Google Sans via `next/font`.

- `npm test`: typecheck → static checks → unit (India **and** Los Angeles time zones) → e2e on a local production build
- `npm run build`: static checks → `validate-library` → `validate-tasks` → `next build` → key-leak scan
- `npm run sweep`: regenerate `evals/sweep.md` (103 queries in both versions). `npm test` fails if it's stale, so review the diff and commit it
- `npm run library`: rebuild `data/library.json` and images from `scripts/plan/` (deterministic; commit the result)
- `npm run e2e:prod`: Playwright against production, **one worker**
- `npm run walkthrough`: the demo beats against production before every showing
- `npm run budgets`: JS / library / thumbnail budgets (also runs at the end of `npm run build`)
- `npm run eval:ai -- <model…>`: the AI golden set (40 queries) against the real model; costs a few cents
- `npx tsx scripts/render-docs.ts` then `npm run library -- --with-photos`: re-render documents and rebuild the real library
- `npm run qr`: regenerates the QR for the production URL (only if the URL changes, which it must not)

**Defaults (P7, PM):** the app opens in **Pinpoint** and **Ask Photos**; `?v=today` is Today's search, `?ask=0` is Classic. `/test` is unaffected (each attempt sets its version; Classic, D24). Tests written for the app as it is open `classic(url)` (`tests/e2e/classic.ts`). Phone behaviour: `Docs/edgecase.md` §10A, `Docs/evals.md` §7.7, `tests/e2e/e8-phone.spec.ts`; `?debug=viewport` shows a live viewport readout on a phone.

**Live at https://google-photos-pinpoint.vercel.app** (Vercel project `google-photos-mvp`, repo `Arvind710/google-photos-mvp`, private). A push to `main` deploys to production unattended, so **`main` must always be demo-able**.

## Rules that govern every change (`implementationplan.md` §1)

- Every phase ends **deployed**, with its **eval green** (`evals.md` §10), a **claude-in-chrome check** on production at 390×844 (`evals.md` §6.6), and a **tag**.
- **Don't guess the shell.** No shell screen before its screenshots are in `reference-capture.md`; ask the PM for any missing screen.
- **Computed, never authored.** Nothing is special-cased per demo query or task. The static check fails the build if a task target appears in search code.
- **Both versions interpret words identically.** Today's search and Pinpoint share the parser and engine; only Pinpoint's UI differs.
- **No `Date.now()` or `Math.random()`** in `lib/engine`, `lib/parse`, `data/`, or the task schedule. Dates come from each photo's own ISO string (+05:30), never the viewer's time zone.
- **A visible error is worse than a missing feature.** Pinpoint sits in `FeatureBoundary` and degrades to plain search.
- **Simplest thing that holds.** Log any simplification in `DECISIONS.md`.
- **No browser dialogs** (`confirm`, `alert`): they block claude-in-chrome and feel hostile on a phone.

## Keys (30 Sep: both in place and verified)

- `OPENAI_API_KEY`: in local `.env` and in Vercel (Production + Preview, sensitive). Server-side only.
- `PIXABAY_API_KEY`: local `.env` only; build scripts use it, the app never does.
- `.env` is gitignored. Never print either value; read them with `set -a; . ./.env; set +a` in scripts.
- `vercel env pull` writes `.env.local`, not `.env`, so it can't clobber the keys.

## Demo GIFs

The PM approved (30 Sep) exporting claude-in-chrome GIFs of the demo-critical paths to the browser's Downloads folder at each phase check. Name them `pinpoint-<phase>-<path>.gif`.

## Photo pipeline (P5a)

`npx tsx scripts/photos.ts search | vision | select | sheet | download` (keys from `.env`). The previews, originals, candidate lists and the contact sheet live in `scripts/cache/` (gitignored). `scripts/plan/vision.json` and `scripts/plan/selections.json` are committed, so the library rebuilds deterministically. PM swaps are made by editing `selections.json`; `select` keeps existing picks.

## Waiting on the PM

- ~~iOS screenshots~~: received 30 Sep (iPhone 17, `Docs/ss/`, transcribed in `Docs/reference-capture.md`).
- ~~Contact-sheet review~~: approved 1 Oct; the library is real (P5b).
- ~~Webhook~~: live 1 Oct (Apps Script on the PM's Sheet "Pinpoint sessions"; `LOG_WEBHOOK_URL` in Vercel Production).
- ~~Neutral tester host~~: **testers use https://photo-search-study.vercel.app/test?p=<n>** (same project; the demo URL is unchanged).
- A pilot session on an iPhone before the first tester (evals §8.5).
- Recruiting at least 3 Assisted Typers for 4–6 Oct.
