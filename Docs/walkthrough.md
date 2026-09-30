# walkthrough.md: the executive demo

The script for showing Pinpoint to Google Photos executives, in the Myntra MVP's format. Every on-screen line below is what the production build shows today; `tests/e2e/walkthrough.spec.ts` checks each beat against production in India and California time (`npm run walkthrough`).

**URLs**
- Demo (phone or laptop): https://google-photos-pinpoint.vercel.app
- The app opens in **Pinpoint** and **Ask Photos** (PM, P7).
- **The app as it is (start here for beat 1): https://google-photos-pinpoint.vercel.app/?v=today** (add `&ask=0` for Classic search)
- Presenter mode (version switch, "Try:" examples, Under the hood): https://google-photos-pinpoint.vercel.app/search?explore=1
- Under the hood open: add `&hood=1` (with `explore=1`)
- Testers only: https://photo-search-study.vercel.app/test?p=<n> · results: https://google-photos-pinpoint.vercel.app/dashboard

---

## Before the room (15 minutes before)

1. **Run the check:** `npm run walkthrough`. It must be green. If the AI beat alone fails, drop beat 6 (the rest never depends on the network).
2. **Warm up** on the presentation device: open the demo URL, scroll the Photos tab once (thumbnails reach the CDN edge), then search `that bill when the ac guy came, feb or march i think` once (wakes the AI parser; a cold call takes ~2 s).
3. **Screen:** projector output at 1920×1080, or browser zoom 80% on a 1280×720 laptop, so the phone frame is drawn at full height. Otherwise fewer tiles fit than on a phone and "fits on one screen" is harder to see.
4. **No pushes to `main` after the rehearsal.** A deploy landing under an open page makes Next reload it.
5. Phone: Safari, Add to Home Screen, so it runs full screen like the app.

---

## The beats (about 6 minutes)

### 1. The app as it is (30 s)
Open the **`?v=today`** link (Today's search). Photos tab: Riya's library (462 photos, documents and screenshots, 2019–2025). Tap 🔍, type **`goa sunset 2022`**, search.
- On screen (the app opens in Ask Photos): **"I couldn't find any photos with sunsets in Goa from 2022. Try describing it differently."** In Classic (`?ask=0`, or the Gemini toggle off) it's the real no-results page, **"Try searching for a similar word"**.
- Say: *"She's sure it was Goa, a sunset, and 2022. One detail is wrong, and search can't tell her which."*

### 2. The reveal: same words, now helped (60 s)
Turn Pinpoint on: tap **⋯** on the results → **Pinpoint · Labs** (one tap, where the results are). Or avatar → Google Photos settings → Preferences → Gemini features in Photos → **Pinpoint · Labs**, or in presenter mode the **Pinpoint** radio. Back to search; the words are still there.
- On screen: chips **Goa · sunset · 2022**, **"No photos match all of these"**, and the Rescue card: **"Without “2022”, there are 6 photos — all from Dec 2021."**
- Tap **Make “2022” a maybe** → the chip turns dashed, **~2022** → **Show 6 photos** → the sunset is on the first screen.
- Say: *"It names the detail most likely wrong and fixes it in one tap. Every number is computed from her library, live."*

### 3. The generic word (45 s)
Clear, type **`cake`**.
- On screen: **"43 photos match · too many for one screen"**, then **"Remember any of these?"** with hints such as **Aarav's birthday · 15**.
- Tap **Aarav's birthday** → **"15 photos match · fits on one screen"** → Show → Aarav's first-birthday cake is in the grid.
- Say: *"People who find photos first time don't type more. They include one distinctive detail. Pinpoint shows which details single the photo out, with counts, from her own library."*

### 4. Check your guess (30 s)
Type **`rohan wedding sangeet dance`**.
- On screen: **"6 photos match · fits on one screen"** and **"Not sure about “Sangeet”? Also: Haldi · 4"**.
- Tap **Haldi · 4** → 4 photos, the haldi dance.
- Say: *"It fits, but she guessed the function. Recognition corrects the guess before she searches."*

### 5. The rare detail (30 s)
Type **`whiteboard`** → **More details** → **Text in photo** → type `road` in the filter → **“ROADMAP 2024” · 1** → **+**.
- On screen: **"1 photo matches · fits on one screen"**.
- Say: *"When the right detail is too rare for the top hints, it's one filter away."*

### 6. Messy words, understood (30 s; needs the network)
Type **`that bill when the ac guy came, feb or march i think`** and pause.
- On screen: chips appear at once from the local parser; about a second later the AI adds **ac repair ✨** and makes the months a maybe → **2 photos**, both AC bills.
- Offline alternative: **`shaadi wali dance shayad 2023`** → **Wedding · dance · ~2023** (Hinglish and "shayad" = maybe, read locally).

### 7. It works in either search (30 s, presenter mode)
**Under the hood** → "How this runs in each search": for `goa sunset maybe 2022` the Ask Photos sentence reads **"Sunset photos in Goa, maybe around 2022."** Flip the Gemini toggle on the results page: the same chips live in the bottom "Search or ask" pill.

### The three moments that make the argument
1. The same words fail in today's search and succeed with Pinpoint (beats 1–2).
2. A generic word becomes a distinctive detail by recognition, not recall (beat 3).
3. A guess is corrected before searching (beat 4).

---

## Before any beat: the tips
An empty Pinpoint search shows **"✦ Try Pinpoint · tap an example"**: six examples, each saying which part of Pinpoint it shows. Handing the phone to someone who's never seen Pinpoint, point them there first.

## If someone takes the phone
Nothing is scripted; every answer is computed. Useful to know:
- Words the library doesn't hold are named, not hidden: `dog` → **"Not found in any photo: dog"**.
- Partial places and typos work offline: `koramangala flat`, `haldhi dance`, `whitebord`.
- `last year` means 2024 (Riya's "today" is 1 Jul 2025).
- `mom`, `diwali`, `holi 2025`, `screenshots`, `2450` (finds the ₹2,450 AC bill) all answer sensibly.
- A refresh is always safe: it keeps the version and restarts the search.

## What is deliberately not live
Sharing, editing, deleting, backup, Create, the album ⋯ menu, and most settings rows are drawn but not tappable. The Ask summary is templated from the results, never a live model. Photos are Pixabay stock plus flagged AI images; documents are fictional (see /about and /credits).

## Presenter mode
`?explore=1` adds, under the search header: the **Today's search | Pinpoint** switch, **Under the hood**, and the spec's "Try:" examples. `&hood=1` opens Under the hood directly. The app is untouched without the flag.
