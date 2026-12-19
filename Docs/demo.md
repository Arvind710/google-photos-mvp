# Demo

[![Watch the 1-minute demo](demo/poster.jpg)](https://arvind710.github.io/google-photos-mvp/Docs/demo/demo.mp4)

A video under a minute ([`demo/demo.mp4`](demo/demo.mp4)): today's search failing on "goa sunset 2022", the same words rescued in Pinpoint (the likely wrong detail named and made a maybe in one tap), "cake" narrowed by a suggested detail, a guess checked before searching ("Sangeet" → "Haldi · 4"), Hinglish read on the phone, then the A/B usability test results.

## Re-recording

The video is recorded by a script, so it can be redone after the app changes.

```bash
# 1. Serve the production build locally
npm run build && npx next start -p 3300

# 2. Record: writes Docs/demo/demo.mp4 and Docs/demo/poster.jpg
uv run --with playwright==1.55.0 --with numpy --with pillow python scripts/demo/record_demo.py
```

`scripts/demo/record_demo.py` drives Chromium through the prototype, places each pop-up beside the element it explains, covers each page load with a marker colour and cuts those frames, then encodes the result with ffmpeg. It makes no model calls: the local server runs with the AI parser off, so the messy-words beat uses the on-device Hinglish example. Adapted from the App Review Pulse recorder (github.com/Arvind710/app-review-agent).
