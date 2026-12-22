# Pinpoint: find the photo you only half remember

**A Google Photos search prototype that helps people turn a vague memory into a search that finds the photo on the first try.**

[Try the live prototype](https://google-photos-pinpoint.vercel.app) · [Watch the 1-minute demo](https://arvind710.github.io/google-photos-mvp/Docs/demo/demo.mp4) · [Read the case study deck](https://assets.nextleap.app/submissions/NL_GooglePhotos-648a4afb-167a-4a36-b634-d65991de1da0.pdf)

[![Watch the 1-minute demo](Docs/demo/poster.jpg)](https://arvind710.github.io/google-photos-mvp/Docs/demo/demo.mp4)

A concept prototype built for a product case study (NextLeap PM Fellowship, scored 86%, Top Fellow): a Google Photos iOS clone with one new search feature. **Not affiliated with or endorsed by Google.** Photos from Pixabay (plus a few AI-generated images, flagged on /credits); documents are fictional samples.

## The problem

The research behind it ([discovery engine](https://github.com/Arvind710/google-photos-discovery-engine), a 41-person survey and 5 user interviews) found that vague photo searches fail most often at the **typed query**. The people it hurts most, *Misdescribers*, remember enough and are happy to search, but their query leaves out the detail that sets the photo apart (one word, too many photos) or states a guess as fact (a wrong year, no photos). Search gives no hint of which detail would narrow it down, or that a guess can hide the photo.

## What Pinpoint does

As you type, before you search:

- **A live photo count** shows whether the search is too broad ("84 photos, too many for one screen").
- **Suggested details** (who, place, occasion, date, words in the photo) help you recall the one that narrows it to a screen.
- **Sure or maybe:** a detail you're unsure of can be made a "maybe", so a wrong guess no longer hides the photo.
- **Check your guess:** when a search finds nothing, Pinpoint shows which detail ruled the photo out and offers to loosen it.

## What the user test found

![A test session: finding a photo with Pinpoint](pinpoint-p6-task-session.gif)

An A/B usability test: 3 people each searched for 6 photos, 3 with today's search, then 3 with Pinpoint (9 tasks per version). Success targets were fixed before the first tester.

| Measure | Today's search | Pinpoint |
|---|---|---|
| Found the photo on the first search | 2 of 9 | **7 of 9** |
| Found it within 3 minutes | 5 of 9 | **9 of 9** |
| Wrong photos picked | 7 | **2** |
| Felt easy (out of 7) | 3.3 | **6.3** |
| Preferred it | 0 of 3 | **3 of 3** |
| Time to first results | 7.5 s | 16.6 s (+9.1 s, inside the +10 s guardrail) |

Every wrong date was fixed before searching. Next change: make the suggested details easier to spot.

## How success would be measured at launch

| Level | Metric | Target |
|---|---|---|
| Business | Vague-retrieval success rate | +2.1 points (estimate) |
| Product outcome | Successful articulation rate: the typed query finds the photo | +5.2 points, 61% → 66% (estimate) |
| Feature | First search shows the photo in its matches | ≥ 84% |
| Feature | The photo is on the first screen (top 24) | ≥ 84% |
| Guardrails | Extra time before results; trust in search | ≤ +10 s; no drop |

## How it works

```
typed text ──► local parser (instant chips) ──┐
          └──► AI parser, gpt-4.1-mini, only   ├──► one shared reading ──► search engine ──► Today's search
               when words are left over        ┘                              │
                                                                              └──► Pinpoint: count, suggestions,
                                                                                   maybe, check your guess
```

- **Both versions read every query the same way.** Today's search gets the same parser, AI and engine; Pinpoint differs only in what it adds. This keeps the comparison fair.
- **The AI only reads, it never searches.** It turns messy, hedged or Hinglish text ("shaadi wali dance shayad 2023") into structured details from a fixed vocabulary; code checks that every detail was actually typed.
- **The AI is optional.** Chips come from the local parser instantly; if the AI is slow or down, the search still works.

Stack: Next.js, TypeScript, OpenAI API (gpt-4.1-mini), Vercel, Vitest, Playwright.

## How it was tested

| Check | Result |
|---|---|
| Fairness rules (tasks come from research, today's search gets perfect understanding, nothing in the engine knows the tasks, targets fixed before testers) | Checked in the build: it fails if a task id appears in the engine |
| AI parser on 40 messy, hedged and Hinglish queries | 40 of 40 valid; **95% and 100%** exact in two runs (target ≥ 90%). gpt-4.1-mini beat gpt-4.1-nano (70%), gpt-5.4-nano (73%) and gpt-5.4-mini (80%) |
| AI response time from India | p95 ≈ 1.7 s, **misses** the 1.2 s target; contained because chips never wait for the AI |
| Query sweep: the survey's first searches, run through both versions | [`evals/sweep.md`](evals/sweep.md), including the ones today's search already handles |
| Automated tests | ~150 unit tests (run in two time zones) and ~110 end-to-end tests on a production build |

## Limits

- **3 testers, 18 tasks.** Enough to see a clear difference, not to size it.
- **A sample library of 462 photos**, not a real camera roll of thousands.
- **Searching takes longer to start** (+9.1 s), within the guardrail but the top risk.
- Works when the memory has a searchable detail; a purely visual memory ("a yellow dress") needs search by image, which is the next step.

## All links

| For | URL |
|---|---|
| The demo | https://google-photos-pinpoint.vercel.app (`?v=pinpoint` opens straight into Pinpoint) |
| Presenter mode | https://google-photos-pinpoint.vercel.app/search?explore=1 (version switch, "Try:" examples, Under the hood; `&hood=1` opens it) |
| Testers | https://photo-search-study.vercel.app/test?p=1 (2, 3, … one number per tester) |
| Results | https://google-photos-pinpoint.vercel.app/dashboard (opens on the 3 real test sessions; drop your own session files to replace them) and the [results sheet](https://docs.google.com/spreadsheets/d/1yyQLJDbgP0ApOTcgZnC_pIGdRUxnm11RINVsCIqMTss/edit?gid=1750438334#gid=1750438334) |

The demo script is `Docs/walkthrough.md`; run `npm run walkthrough` before every showing.

## Run it

```bash
npm install
npx playwright install webkit chromium   # first time only, for e2e tests
npm run dev                              # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Static checks → library and task validation → production build → key-leak scan → budgets |
| `npm test` | Typecheck → static checks → validation → sweep check → unit tests (two time zones) → e2e on a production build |
| `npm run walkthrough` | The demo beats against production, 4 devices × 2 time zones |
| `npm run e2e:prod` | All e2e against the live URL (one worker) |
| `npm run sweep` | Regenerate `evals/sweep.md` (commit the reviewed diff) |
| `npm run budgets` | JS, library and thumbnail sizes (after a build) |
| `npm run eval:ai -- gpt-4.1-mini` | The AI parser's golden set against the real model (a few cents) |
| `npm run library -- --with-photos` | Rebuild the library from `scripts/plan/` and the local image cache |

## Deploy

Push to `main`; Vercel builds and deploys production (both domains). Secrets (`OPENAI_API_KEY`, `LOG_WEBHOOK_URL`) live in Vercel's environment settings, never in git. `PIXABAY_API_KEY` is only needed locally, to rebuild the photo library. The webhook script is `scripts/webhook/Code.gs` (setup steps in its header).

## Docs

The spec and the four planning documents are in `Docs/`; start with `CLAUDE.md` for the reading order. Deviations from the spec are in `DECISIONS.md`; each phase's browser check is in `evals/chrome/`.

## License

[MIT](LICENSE)
