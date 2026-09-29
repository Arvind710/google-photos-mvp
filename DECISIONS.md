# DECISIONS.md

Every deviation from the spec (`Docs/10_pinpoint_prototype_spec.md`) and every judgement call made during the build, as spec §0 requires. Newest entries go at the bottom of their section.

## Deviations settled in planning (mirrored from `Docs/architectureplan.md` §20)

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

## Approved copy additions

| Date | Key | String | Source |
|---|---|---|---|
| 30 Sep 2026 | `more.noMatch` | No matching details | `edgecase.md` §5; approved by the PM |
| 30 Sep 2026 | `rescue.closestAction` | Show closest in time | `edgecase.md` §7, D19; approved by the PM |
| 30 Sep 2026 | `final.iosHint` | Tap Download results, then Save to Files or share it. | `edgecase.md` §12; approved by the PM |

## Build decisions

| Date | Phase | Decision | Reason |
|---|---|---|---|
| 30 Sep 2026 | P0 | Repo `Arvind710/google-photos-mvp` (private); Vercel project `google-photos-mvp`. **Production URL: https://google-photos-pinpoint.vercel.app**, attached as a project domain so every push to `main` updates it. | The PM chose `google-photos-mvp.vercel.app`, but that name belongs to another Vercel account (it serves an unrelated app, "Moments"), and Vercel refused the alias. The PM then chose `google-photos-pinpoint`. The URL goes in the deck once and never changes. |
| 30 Sep 2026 | P0 | `vercel.json` declares `framework: nextjs`. | A project created with `vercel project add` defaulted to the "Other" preset and served `public/` (no page → 404) even though the build succeeded. Declaring it in the repo means no dashboard setting can drift. |
| 30 Sep 2026 | P0 | **Google Sans** itself is self-hosted through `next/font/google` (weights 400/500/700). No fallback-metric font is generated (Next has none for it). | It's available on Google Fonts, so the real typeface costs nothing at runtime. To be confirmed against the iOS capture at P3. |
| 30 Sep 2026 | P0 | Tokens are Material 3 baseline values, each marked PROVISIONAL, until `reference-capture.md` exists. | Something has to render before P3; nothing is presented as verified. |
| 30 Sep 2026 | P0 | The P0 page is a blank surface, not an empty tab bar as `implementationplan.md` §4 says. | Rule I6: no shell element before its screenshot. A guessed tab bar would be a reconstructed value. |
| 30 Sep 2026 | P0 | `status.fits` split into `status.fits` and `status.fitsOne`; `pref.options` split into three keys. | The spec gives both forms in one row; separate keys keep `fill()` simple. The strings are verbatim. |
| 30 Sep 2026 | P0 | Playwright projects: WebKit iPhone 13 and desktop Chromium. More devices (SE, Pixel 7) are added at P7's device matrix. | The spec's iOS-first testing, without slowing every run. |
| 30 Sep 2026 | P0 | Photo source switched to Pixabay + PM-approved AI gaps (D21). | Pexels paused new API keys; the PM chose this over all-AI, Unsplash and Openverse. |
| 30 Sep 2026 | P0 | `footer.disclaimer` now reads "Photos: Pixabay; any AI-generated images are marked on the credits page." instead of "Photos: Pexels." | The spec's string would be false after D21; the disclaimer must stay true. |
| 30 Sep 2026 | P1 | `Item.credit.source` is `'pixabay' \| 'ai'` (spec §7 had `'pexels'`); `id` may be a string for AI images. | Follows D21. AI-generated gap images must be creditable as such on `/credits`. |
| 30 Sep 2026 | P1 | The shot plan is TypeScript (`scripts/plan/shots.ts`, `documents.ts`) rather than JSON. | Groups share structure (five Aarav birthdays, nine sprint sessions); code keeps them consistent and type-checked. `build-index` is the only consumer. |
| 30 Sep 2026 | P1 | Captions are authored per group, and each uses only words true of every shot in the group. The vision model will accept or reject photos (D5) but won't rewrite captions. | `what` matches whole words in captions (§8.6), so a model-written caption could silently change search results. Authored captions keep the library deterministic (architecture P6). |
| 30 Sep 2026 | P1 | Whiteboards are `kind: photo` (a photo of a board) with a title; bills, prescriptions, notebooks and lists are `document`. | Spec B.10 gives whiteboards no `document` tag; a board is photographed, not scanned. |
| 30 Sep 2026 | P1 | Aarav 2020's two cake close-ups are timed 18:40 and 18:45, after the T1 target (18:30). | The spec's worked example puts the target at rank 13–15 of 15; this makes it 15, deterministically. |
| 30 Sep 2026 | P1 | D16 place aliases are generated only from tokens that name exactly one place and aren't a thing, city, person, stopword, or one of a few generic words (old, town, white, road, valley, lawns, …). Result: amer, anjuna, assagao, baga, bagh, campus, college, cubbon, hawa, hsr, indiranagar, koramangala, kudle, mahal, parents, promenade, solang, sunder. | Without the generic list, "old" would map to Old Manali and hijack "view from our old flat balcony" (R34). |
| 30 Sep 2026 | P1 | "dawai" is listed under both prescription and medicine in spec F.1; the first listing (prescription) wins. | One alias needs one meaning for the parser to be deterministic. |
| 30 Sep 2026 | P1 | The E1 dev view is `/dev/library`, not `/?dev=1`. Removed at P3. | A separate route keeps the Photos tab untouched when it's built. |
| 30 Sep 2026 | P1 | Anti-rigging lock created (`data/lock.json`, sha256 e3f703f2e345f143…) from the spec's tasks and targets. | evals.md A4. Any later change to a task or target fails the build until it's logged here and relocked. |
| 30 Sep 2026 | P2 | **D22:** a `when` month hint is *offered* only for months holding at least one item with no event (spec §9.4), but its count is the true number of items the chip would match. | The spec's count would say "Dec 2021 · 3" and then show 30 on tap, breaking edgecase E2 ("every number is true now"). |
| 30 Sep 2026 | P2 | **D23:** a `words` hint's "uppercase token" (§9.4) means a word *written in capitals* on the image (a board title, a sign), not any word upper-cased. Titles are always candidates. | Reading it as any word made the small print inside boards ("FASTER") the top whiteboard hint; the spec's own example expects titles like "RETRO", and the T4 card says "the board had a big title across the top". |
| 30 Sep 2026 | P2 | The parser takes the longest match at each position, a date and a vocabulary phrase weighed together (dates win a tie). | Spec §8.4 lists dates before phrases, which would make "roadmap 2024" a word plus a year; longest-match-first is the spec's own rule (step 3), applied across both. |
| 30 Sep 2026 | P2 | Plural and -ing forms of a known thing are read as that thing ("sunsets" → sunset, "raining" → rain). | "view from our old flat balcony when it was raining" (R34) otherwise ignored its most useful word. Guarded: only when the stem is a canonical thing. |
| 30 Sep 2026 | P2 | "screenshots"/"documents" (plural) parse as the `kind` facet; singular "screenshot"/"document" stay things (App. G), per the spec's facet order. | Gives the kind facet a way to be typed; either reading returns the same items. |
| 30 Sep 2026 | P2 | An event-type keyword chip ("wedding" = both weddings) is labelled with the keyword ("Wedding"). A multi-value chip doesn't make each value "already sure" for hints. | Otherwise "birthday cake" hid its best hint, "Aarav's birthday · 15" (found by the sweep). |
| 30 Sep 2026 | P2 | New string `results.countPlainOne`: "1 result". | Today's search said "1 results"; the spec gives only the plural. |
| 30 Sep 2026 | P2 | Sub-events appear in the More sheet's When tab, after event occurrences and before months. | The spec's tabs have no Sub-event tab; without this, "Haldi" couldn't be picked from More. |
| 30 Sep 2026 | P2 | The Ask Photos sentence reads a sub-event with its event ("during the Sangeet at Rohan's wedding") and keeps "AC" upper-case. | Readability in Under the hood; the template (App. E) is otherwise followed. |
| 30 Sep 2026 | P2 | Temporary dev views `/dev/library` and `/dev/search` exist until P3/P4. | E1/E2 browser checks before the shell exists. Not linked from anywhere; `noindex`. |
