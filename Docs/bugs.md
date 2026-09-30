1. When the 'Ask Photo' mode is on, then the the placeholder text should be "Search or ask" instead of 'search your photos'. And when we are searching using the ask photo, the search symbol should contain that AI sign on the top right of the search button. 
2. when we click on any photo, the swipe up gives us the info sheet. This motion is not smooth. And info sheet goes does only when we swipe down above the info sheet. Even when the info sheet hasn't been scrolled down. This is confusing. 
3. There is a problem with naming a chat in the Ask Photo mode. When enter something in the search bar but then we delete it and search with something else, the chat name keeps the previous name. The chat should only be that which is entered. even when need keyword is added in the followup
4. When I use this app using in my Phone, When I search for Riya, I get about 93 results. But when I add something like 'Riya Goa' the moment I am start typing, my keyboard says up but search bar goes down and it starts loading. I haven't even typed my word yet. Then I have to close the keyboard, click on the search bar again to type. This is a bug when we use it using phone. I think we need a set of detailed edgecases and evals specifically for phone usage.
5. (`a.png`, `b.png`) After using the keyboard, the upper section of the app is gone and there's a space below.
6. (found while fixing 3) A chip's Sure / Maybe / Remove menu, opened from Ask's bottom pill, appeared below the screen.
8. (after the first fixes) In Chrome on the iPhone (not Safari), the Classic search bar is hidden under Chrome's address bar.
9. (request) In Pinpoint's Ask bar, keep the whole sentence and tile up the important words ("Goa in December").
10. (request) Keep Ask Photos on by default.
11. In Ask, "goa in december with mom": remove Mom, type "mom" again: it doesn't become a chip.
12. (found by the tests) Clear in Ask's bottom bar did nothing on the first tap.
13. (request) Pinpoint on by default in the app, not in the test.
14. An Ask summary can end "…Jul 2020 to …" at three lines with no Show more.
15. (final Chrome check) In Ask mode, the ⋯ menu's lower rows were drawn under the bottom pill.
16. Riya, Backspace, Riya again: Backspace does nothing; the bar "remembers past history". (Write detailed search-bar edge cases and evaluate them.)
17. (request) Make Pinpoint look AI-powered (AI star, AI wording instead of "Narrow it").
18. (request) More details: Person / Location / Time … instead of Who / Where / When; look scrollable with a visible More details button.
19. (request) Tappable suggestions that show first-time users what to search and how to use Pinpoint.
7. (request) The results page's three dots should open the app's menu, with a switch to turn Pinpoint off (and on). Screenshots: `c.png` (Classic), `ss/4-11(when gemini search is on)/n.png` (Ask).

## Status (1 Oct 2026, P7)

| # | Cause | Fix | Proved by |
|---|---|---|---|
| 1 | Pinpoint's bar hard-coded "Search your photos" and a plain magnifier | Ask wording on both Ask bars; the sparkle magnifier wherever Ask shows a glyph | `e8-phone` PH7 |
| 2 | The swipe was read only on release, on the photo; the sheet ignored gestures | The sheet follows the finger up and down, settles by distance or flick; down on the sheet closes it at the top of its content | `e8-phone` PH10 |
| 3 | The title was every word ever typed; a removed chip keeps its words for the hedge rule | Title = what's entered now | `e8-phone` PH8 |
| 4 | Ask's loading shimmer replayed on every keystroke on Pinpoint's results; nothing kept bottom bars above the keyboard | Shimmer only on a submitted search; bottom bars ride on the keyboard | `e8-phone` PH1, PH2, PH5, PH6 |
| 5 | iOS left the visual viewport shifted after the keyboard closed; nothing re-aligned it | Re-align when the keyboard closes and on every route change | `e8-phone` PH3, PH4 (simulated); **needs your iPhone** (evals §7.7.2) |
| 6 | The menu always opened below its chip | Opens upwards when there's no room | `e8-phone` PH8 |
| 7 | — | The ⋯ menu per mode, with Pinpoint · Labs at the top | `e8-phone` "results ⋯ menu" |
| 8 | Chrome's toolbars leave the visible area starting below the layout's top; the headers were pinned at the layout's top | Headers pinned at the top of what's visible (`--vvtop`); `?debug=viewport` readout to diagnose on the phone | `e8-phone` PH13 (simulated); **needs your iPhone in Chrome** |
| 9 | — | Ask bar: sentence with chips in place; hedges left to the ~ chip | `e8-phone` PH14 |
| 10 | — | Ask on by default (`?ask=0` for Classic); `/test` stays Classic | the suite, with Classic suites opening `?ask=0`; walkthrough in Ask |
| 11 | The parser merged the new "mom" into the removed one | Removal blanks the removed chip's words before re-reading | unit tests (parse), `e8-phone` |
| 12 | The bar shrank on blur, mid-tap | Presses in the bar keep the text box focused | `e8-phone` (Clear and chips in Ask's bar) |
| 8 (update) | — | **Fixed on the PM's iPhone in Chrome** (1 Oct) | PM |
| 13 | — | Pinpoint the app's default (`?v=today` for Today's search); `/test` unchanged | the suite; `e8-phone` defaults test; e6 task tests |
| 14 | "Show more" appeared only past 150 characters | Shown whenever the text overflows three lines, measured | `e8-phone` summary test (10 queries × 2 widths) |
| 15 | The menu lived inside the sticky header's layer | Rendered above the page (portal) | `e8-phone` Ask menu test (fails without the fix) |
| 16 | A removed chip was hidden by identity; a retyped chip shares it | Removal cuts the words; + Undo dismissed by typing, fresh search from 🔍, Enter at zero keeps focus, Check-replaced chips removable | edgecase §10B SB1–SB36; `e9-searchbar` (36 tests); unit tests |
| 17 | — | AI gradient, sparkle and wording across the panel, hints, Check, Rescue, the bar | `e9-searchbar` "reads as AI" |
| 18 | — | Everyday tab names; fades; pinned More details | `e9-searchbar` "More details" |
| 19 | — | "Try Pinpoint" tips (app only) | `e9-searchbar` "tips" |
