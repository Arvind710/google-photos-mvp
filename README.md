# Pinpoint — Google Photos search prototype

A concept prototype for a product case study: a Google Photos iOS clone with one new search capability, Pinpoint, which helps people who only partly remember a photo find it on their first search. **Not affiliated with or endorsed by Google.** Photos from Pixabay; documents are fictional samples.

**Live:** https://google-photos-pinpoint.vercel.app

## Run it

```bash
npm install
npx playwright install webkit chromium   # first time only, for e2e tests
npm run dev                              # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Static checks → production build → key-leak scan |
| `npm test` | Typecheck → static checks → unit tests (two time zones) → e2e on a production build |
| `npm run e2e:prod` | E2E against the live URL (one worker) |

## Deploy

Push to `main`; Vercel builds and deploys production. Keys (`OPENAI_API_KEY`, `LOG_WEBHOOK_URL`) live in Vercel's environment settings and never in git. `PIXABAY_API_KEY` is only needed locally, to rebuild the photo library.

## Docs

The spec and the four planning documents are in `Docs/`; start with `CLAUDE.md` for the reading order. Deviations from the spec are in `DECISIONS.md`.
