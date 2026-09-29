# claude-in-chrome check: P3a Photos tab and viewer (30 Sep 2026)

Production: https://google-photos-pinpoint.vercel.app · desktop frame 402×874 · GIF `pinpoint-p3a-photos-tab.gif` (Downloads)

| Check against reference-capture.md | Result |
|---|---|
| §3 header: pinwheel only (no wordmark), 40 pt glass +•, bell, avatar with gradient ring | ✓ (side by side with capture 01) |
| §3 Memories: rounded cards, white title/subtitle over a scrim, horizontal scroll | ✓ (placeholder covers until photo sign-off) |
| §3 grid: 3 columns, 2 pt gaps, 2×2 feature tiles | ✓ |
| §3 floating date pill: appears once the grid is under it; "10 – 16 Mar · Bengaluru" | ✓ |
| §3 tab bar: 281×54 glass pill, selected tonal "Photos" with icon, Collections, Create, 56 pt search circle | ✓ (Collections/Search inert until P3b/P3e) |
| §7 viewer: "14 Mar 2025 ›" over "12:52 PM", ☆ ⋯, album chip "Holi", Share · Edit · Add to · Bin | ✓ |
| §7 info sheet: "Fri, 14 Mar 2025 · 12:52 PM" (weekday computed without Date), People, place + map, Details | ✓ |
| Console errors | 0 |
| `npm test` | 103 unit (two time zones) + 26 e2e green |

Fixed during the check: a grey box behind the pinwheel (global img rule outranked the utility; moved to the base layer); "Create" clipped by the search circle (tab label 16 px); header row 16 pt too low; grey letterbox in the viewer.
Known: on a cold CDN, full-size feature tiles show grey for ~1 s while loading, same as P1's note; covered by the walkthrough's warm-up step.
