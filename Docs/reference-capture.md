# reference-capture.md — verified Google Photos (iOS) facts

Captured 30 Sep 2026 from the PM's **iPhone 17** (1206×2622 px at 3× = **402×874 pt**), Google Photos **version 7.94** (Settings → About), light mode, default text size. 81 screenshots and 4 screen recordings, stored in `Docs/ss/` (gitignored: they show the PM's own photos). Everything here is **observed, not reconstructed**. **It supersedes any value elsewhere in the repo**, the spec's palette and sizes included (architecture P1).

Sizes are in points (pt), measured from the screenshots, **±2 pt**. They're confirmed during P3 by side-by-side claude-in-chrome captures at 402×874 (evals §6.6). Colours are sampled medians (fills) or darkest pixels (text and icons).

---

## 1. The findings that change the plan

1. **The app is Google's 2025–26 iOS redesign, built from floating "glass" controls.** The logo, action buttons, search pill, tab bar, date pill and menus all float as translucent rounded surfaces over the content. There's no opaque app bar.
2. **The Photos tab has no wordmark.** Only the pinwheel shows, top left.
3. **Search already turns the query into a chip.** Classic results show `beach ✕` in a blue pill. A person search shows a **face chip**, and tapping a place **adds a second chip** (`Rishikesh ✕`) beside it. Under the chips sits a **row of refinement chips**: a filter icon, "Only them", "+ person", a place, "Videos", "Selfies". Google already ships chips ANDed in the header plus suggested refinements. **Pinpoint's chips and hints use exactly this visual language** (§6).
4. **There are two search modes, switched live by a toggle on the results page.** Classic (Gemini off) has the search bar at the top. Ask (Gemini on) has a "Search or ask" bar at the bottom and an AI summary. The first switch-on shows a consent sheet. PM decision: **build both, switchable** (DECISIONS D24).
5. **Real results have two sections**: "Best match" (7 photos plus a "+N" tile) and "Recent" (every match again, newest first). PM decision: **faithful two sections** (D25). The success metric becomes *visible on the first results screen*, measured in the browser (D26).
6. **The real no-results screen doesn't say "No results".** It says *"Try searching for a similar word"*, with an illustration and an **Import photos** button (D27).
7. **The Photos grid is 3 columns** (with occasional 2×2 "featured" tiles). **Search results are 4 columns.**
8. **Gemini is switched on and off at avatar → Google Photos settings → Preferences → Gemini features in Photos → "Ask Photos"**. That's where the "Pinpoint · Labs" toggle goes (D28).

---

## 2. Global

| Item | Observed |
|---|---|
| Device frame | 402×874 pt (D29). Status bar ~54 pt tall (time left, signal/wifi/battery right) plus the Dynamic Island. Home indicator at the bottom. |
| Typeface | Google Sans family (headings, tab labels, chips) and Google Sans Text for body; iOS system font only in the status bar and keyboard. |
| Page background | `#FFFFFF`. |
| Text | Primary `#1F1F1F`; secondary `#444746`; placeholder `#6C6C6C`; section titles `#000000`, ~22 pt regular. |
| Primary blue | `#2655C8` (the on-switch, the Import button, links, the blue send button in Ask). |
| Tonal blue | Chip / selected fill `#C7E3FA`–`#D1E6F7`; ink on it `#1C4872`. |
| Glass | Rounded translucent surfaces, `#F9F9F9` over white. Over photos they tint to the content (~`#EBE9E5`), with a soft shadow. |
| Circular glass buttons | ~44 pt diameter (back ‹, ⋯, ✕, +, bell). Icon `#191919`, ~22 pt, Material Symbols style. |
| Lists | Rows ~48 pt tall, a 24 pt outline icon at 16 pt from the left, label at ~64 pt, 17 pt text. Hairline dividers (`#C4C6C5`-ish) indented to the label. |
| Menus (⋯) | A large rounded glass card, ~24 pt radius; rows of icon + label; a divider between groups. |
| Switches | iOS-style, ~52×32 pt. On: track `#2655C8`, white knob holding the sparkle-search glyph (on the results toggle). Off: track `#DEE2E9`, knob `#747775`. |
| Motion | Screens push from the right; sheets rise from the bottom with a spring; the date pill fades in while scrolling. (Recordings R1–R4.) |

---

## 3. Photos tab (screens 01–03, R1)

```
[status bar]
(✿ pinwheel ~30pt)                 ( + )• ( 🔔 ) ( A )        ← round glass buttons; + has a red dot; avatar has a blue/progress ring
┌───────────┐ ┌───────────┐ ┌──────     Memories: cards ~151×179 pt, radius ~24 pt, 16 pt left inset,
│  photo    │ │           │ │             ~10 pt gaps, horizontal scroll. Title white ~22 pt, subtitle below
│ Selfies   │ │ With Arun │ │ Remember    ("Selfies · 2021", "With Arun · Over the years", "Remember this day?")
│ 2021      │ │ Over the… │ │ this day?
└───────────┘ └───────────┘ └──────
[3-column grid, ~2 pt gaps, square tiles ~133 pt; occasional 2×2 feature tiles]
   ┌─────────── floating glass tab bar ───────────┐  ( 🔍✦ )   ← separate round search button
   │ [▣ Photos] (selected, tonal)  Collections  Create │
   └──────────────────────────────────────────────┘
```

- **While scrolling:** the header scrolls away with the content. A **floating glass date pill** appears top-centre, e.g. "Last week · Alwar and Jaipur", "30 Aug – 5 Sep · Alwar", "September". It's two lines: range, then place. A round **⋯** button sits top right. There are **no month section headers** in the grid.
- **Scrubber (03):** dragging the right edge shows a grabber with ⌃⌄ and floating glass **year pills** (2026, 2025, 2023…) down the right side, plus a larger month pill ("Sep 2026") at the thumb.
- **Grid layouts (optional o8):** a ⋯ menu offers "Personalise your grid" (Stack similar photos, Show dates in grid, ✓ Feature photos) and "Layout" (Day, ✓ Week, Month). **Default: Week with feature photos.**
- **Tab bar:** a glass pill ~280×48 pt, 16 pt from the left, floating ~20 pt above the home indicator. The selected tab has a tonal fill (`#D1E6F7`) with a blue icon and label (`#1C4873`). Labels are 17 pt. The search button is a separate ~48 pt glass circle to the right, with the sparkle-magnifier glyph.

**Build note:** the clone uses the 3-column grid with a deterministic feature tile every few rows, the date pill on scroll, and the scrubber's year pills. Selection mode (o1/o2/o6) is visual only.

---

## 4. Search, classic (Gemini off) (screens 04–11 "off", 14, 15)

### 4.1 Opened
A white full-screen sheet:
- **Top row:** a glass search pill (~340×44 pt, radius full, `#F9F9F9`) with 🔍 and the placeholder **"Search your photos"**, plus a separate round glass **✕** (close).
- **Faces row:** 5 circular face thumbnails (~48 pt) and a rounded-square **"⋯"** tile (`#E9E9EA`).
- **A list of rows**, in this order: recent searches (history icon), 2 Ask-style suggestions (sparkle-magnifier icon, questions like "Which park do I go to most?"), the account owner (their face plus name), then categories with icons: **Screenshots, Animations, Document, Selfies**.

### 4.2 Focused / typing
- Focused: the caret sits in the pill and the keyboard's return key is a **blue 🔍**.
- Typing `bea`: the faces and list are replaced by a **"Suggestions"** label (secondary text), then completion rows (**`bea`** in bold and the rest lighter: "beard", "beam"), a 🔍 row with the typed text, and a **"“bea” · Text matches"** row with a document-scan icon. The pill gains a round ⓧ clear button.

### 4.3 Results
```
( ‹ )  [ beach ✕ ]                              ( ⋯ )      ← query chip: tonal #C7E3FA, ink #1C4872, ~34pt tall, radius full
[ toggle 🔍✦ ]                                  👍  👎      ← Gemini switch (off) + feedback icons #444746
Best match                                                 ← ~22pt, #000
[4-col grid, ~99pt tiles, 2pt gaps; 7 photos + a "+N" tile (photo darkened, "+4" white)]
Recent
[4-col grid, every match, newest first]
```
- Video tiles show a duration badge ("00:06 ▶") top right.
- **Scrolled:** the toggle/feedback row goes; the header keeps ‹, the chip and ⋯ over a white fade.
- **`beach 2022`** → one chip with the whole query: `[beach 2022 ✕]`. There are no separate chips for the typed words.
- **Person (14):** the header chip is a **face avatar ✕**. Below it is a **refinement row**: a filter icon · "Only them" · "(face) +" add-a-person chips · "📍 place" chip. Then a profile block (big face, name, "46 photos", "Share as album"), then the grid.
- **Person + place (15):** **two header chips**: `(face ✕)` `Rishikesh ✕`. Refinement row: filter · Only them · ▶ Videos · Selfies.

### 4.4 No results (screen 11)
Header as in 4.3 (the chip truncates a long query). Centred content: a spotlight illustration (a lamp casting a yellow cone), the headline **"Try searching for a similar word"** (~24 pt, `#1F1F1F`), the body *"You can add missing photos from other places like Facebook, Canon, your computer and more"*, and a filled blue button **"Import photos"** (`#2655C8`, white text, full radius).

### 4.5 The results ⋯ menu (Gemini on, 4-11 n)
A glass menu with: Select · Layout › · **Can't find photo or video** · Send feedback · Help | Retry · New search · Which one is you? · Names and relationships · Remember List. (The existing "Can't find photo" item is worth a line in the deck.)

**Classic (Gemini off), `Docs/c.png`, added 1 Oct:** a small secondary "Include" label, **✓ Shared with me**, a divider, then Select · Layout › · Can't find photo or video · Send feedback · Help. The card starts just under the status bar at the right (~248 pt wide, ~24 pt radius), rows ~42 pt, 17 pt text, 24 pt outline icons. The clone adds **Pinpoint · Labs** with a switch as the card's first row, in both modes (DECISIONS P7).

**The Ask pills' glyphs:** "Search or ask" shows no glyph; "Search or follow up" shows a plain 🔍 at the right. The clone uses the sparkle magnifier wherever Ask shows a glyph, at the PM's request (DECISIONS P7).

---

## 5. Search, Ask (Gemini on) (screens 4-11 "on", R3)

- **Opened:** a round ‹ at top left; the faces row; recent searches; **4 Ask suggestions** ("Do I take more photos of nature or cities?"…). **The input is a glass pill at the BOTTOM: "Search or ask".**
- **Typing:** a **"Jump to"** list (collections, people and completions, with the typed letters bold). The bottom pill shows the text and a **blue circular send button** (paper plane).
- **Results:** a plain centred **title** (the query, sentence case: "Beach", "Beach 2022") with ‹ and ⋯. The toggle is **on**, with 👍👎. Then a **summary paragraph** (17 pt, `#1F1F1F`, 3 lines then fade) and a **"Show more"** link (blue). Then a best-match grid with the "+N" tile, **"Related"** chips (tonal pill with a thumbnail and text, e.g. "Trip to Uttarakhand"), then **Recent**. The bottom pill now reads **"Search or follow up"**, with a 🔍 icon.
- **Loading (R3):** after the toggle flips, a **shimmer skeleton** replaces the summary and grid for ~1–2 s.
- **Not understood:** *"I'm sorry, I don't understand your request. Could you please rephrase it?"*
- **First switch-on (R3):** a sheet: a large sparkle-magnifier icon, **"Use Gemini for new ways to search and create"**, "By continuing, you're agreeing to let Google Photos:", three expandable rows (Gain a deep understanding of your life · Determine your location · Use your queries to improve), legal text, and the buttons **No, thanks** / **Turn on**. It's followed by a "Name your people" onboarding. **The clone shows the consent sheet only** (D24).

---

## 6. How Pinpoint maps onto the real patterns

| Pinpoint element | Real pattern it reuses |
|---|---|
| Typed details become chips | The results header's chips (`beach ✕`, face ✕, `Rishikesh ✕`): same tonal pill, ink and ✕. **Maybe** chips add a dashed border, a `~` prefix and italics. |
| "Remember any of these?" hints | The **refinement chip row** under the header (filter icon, "Only them", "+"), outline style with counts: `Aarav's birthday · 15`. |
| Live count / status line | Secondary-text line under the chips (`#444746`, 13–14 pt). |
| Check your guess / Rescue | Cards in the same body style as the Ask summary paragraph, with inline tonal chips and text buttons in primary blue. |
| More details sheet | The app's glass bottom sheet, with rows styled like the search list (§4.1). |
| Show N photos | The filled primary button (as "Import photos"). |
| Pinpoint in Ask mode | Chips live in the bottom "Search or ask" pill; the panel floats above it as a glass card (D24). |
| Pinpoint on/off | A toggle row under "Ask Photos" on the Gemini features page (§8). |

---

## 7. Viewer (screens 16–18, R2, R4)

- **Full screen:** the photo is black-letterboxed. A tap toggles the chrome.
- **Top:** ‹ · a centred title **"20 Sep 2026 ›"** over "3:23 PM" (secondary) · ☆ · ⋯. Below it, an **album chip** (tiny thumbnail plus "Rishikesh-Mussoorie trip").
- **Bottom bar:** Share · Edit · Add to · Bin (icon over label, 12 pt).
- **⋯ menu:** About · Google Lens · Create › | Archive · Cast · Delete from device (or Download).
- **Swipe up → info sheet** (white, radius ~24 pt, grabber):
  - "Sun, 20 Sep 2026 · 3:23 PM", then "Add description…";
  - **People** (big face circle and name, "Edit faces" link);
  - **Place** ("Alwar, Rajasthan ✎", "Open in Maps", a map tile with the face pin);
  - **Details** (Backed up (477 KB) · Original quality · iPhone 17 ⌄), "Add a location", "Edit date and time".
  - Documents also get **"Search inside this photo"**: a Google Lens card with "Copy text · Search · Listen" chips.
- **Swipes** left and right move between items. **Swipe down** closes.

---

## 8. Account sheet → settings → Gemini page (screens 19, 12)

- **Account sheet (19):** "Done" top right; a profile card (avatar with ✎, name, email, a "Pro" chip, ⌄); "G Manage your Google Account"; a storage card ("0% of 5 TB used", bar, "Get storage · Clean up space"); Backup · Review out-of-sync changes · N items to delete · Finish setup | Your data in Google Photos · **Google Photos settings** · Help and feedback; footer: Privacy Policy · Terms of Service.
- **Settings (12c):** a large title "Settings"; grouped rows: Backup · Notifications · **Preferences** · Sharing · Apps and devices · Privacy; "Version 7.94 · About".
- **Preferences (12d/e):** Photos view · Group similar faces · Memories · Creations · Photo grid playback · **Gemini features in Photos** · Edited for you · Activity-based personalisation · Organise your outfits (each a title plus a secondary description plus ›).
- **Gemini features in Photos (12f–h):** "Use Gemini in Photos" (switch) with an explanation and a privacy link; then **Ask Photos: "Search, edit and more with help from Gemini"** (switch) · Gemini-powered memories · Help me title · Remember List › · Allow us to access your queries (switch) · View and manage your activity ↗.
  - **The clone adds one row directly under Ask Photos:** **"Pinpoint · Labs"** with the description *"Help finding photos you only partly remember"* and a switch (D28).

---

## 9. Collections (screens 20–22)

- Header: the same as Photos (pinwheel, +, bell, avatar).
- **Pinned** ("Edit"): Favourites · Archive · Bin, as rounded tiles with circular icons.
- **Albums ›** (collapsible ⌃): album cards with a title over the photo, and a "+" dashed tile.
- **People and pets ›**: large face circles with names.
- Wardrobe ›, **Places ›** ("Your map" plus place tiles), **Documents ›** (Identity · Notes · Receipts · …).
- **Other collections**: a two-column list with icons (Favourites · Screenshots · Moments · Videos · Recently added · Stickers · Creations · Archive · Locked · Bin); "Customise"; "Send feedback".
- **Album page (22):** a full-bleed cover with the title in big condensed caps ("RISHIKESH-MUSSOORIE TRIP") and "23 Jun 2017 – 20 Sep 2026 · Auto-adding"; a ‹ and ⋯ (Select photos · Auto-add settings · Notifications · Cast · Delete album); a 2-column grid; a floating action pill (share · add · edit).

**Build note:** the clone shows Pinned, Albums (our trips and weddings), People, Places and Documents, with our library's data. Wardrobe and the other rows are visual and non-tappable.

---

## 10. Recordings

| # | What it shows | Used for |
|---|---|---|
| R1 (24 s) | Launch → scroll the Photos tab: the header scrolls away, the date pill appears ("September", "30 Aug – 5 Sep · Alwar"), the tab bar stays | Scroll behaviour |
| R2 (32 s) | Search → type → results → open photo → swipe → close | Transitions on the demo path |
| R3 (64 s) | Results toggle → Gemini consent sheet → name people → shimmer → summary; settings path to the Gemini page | Ask mode, the consent sheet, the switch location |
| R4 (27 s) | Viewer info sheet up and down | Sheet motion |

Frames were extracted with AVFoundation (Swift), 2 per second, locally.
