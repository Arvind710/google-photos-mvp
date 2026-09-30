# Pinpoint — Google Photos search prototype

A concept prototype for a product case study: a Google Photos iOS clone with one new search capability, Pinpoint, which helps people who only partly remember a photo find it on their first search. **Not affiliated with or endorsed by Google.** Photos from Pixabay (plus a few AI-generated images, flagged on /credits); documents are fictional samples.

## Links

| For | URL |
|---|---|
| The demo | https://google-photos-pinpoint.vercel.app (`?v=pinpoint` opens straight into Pinpoint) |
| Presenter mode | https://google-photos-pinpoint.vercel.app/search?explore=1 (version switch, "Try:" examples, Under the hood; `&hood=1` opens it) |
| Testers | https://photo-search-study.vercel.app/test?p=1 (2, 3, … one number per tester) |
| Results | https://google-photos-pinpoint.vercel.app/dashboard (drop the session files) and the Google Sheet "Pinpoint sessions" |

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
