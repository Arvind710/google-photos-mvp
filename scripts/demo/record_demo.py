"""Record the under-a-minute demo of Pinpoint, the Google Photos search
prototype: a title card, today's search failing, the same words rescued in
Pinpoint, a generic word narrowed by a suggested detail, a guess checked before
searching, messy Hinglish understood, then an end card with the A/B test
results. A browser with a visible cursor and numbered pop-ups; page loads cut.

    # 1. Serve the production build locally
    npm run build && npx next start -p 3300
    # 2. Record (writes Docs/demo/demo.mp4 and Docs/demo/poster.jpg)
    uv run --with playwright==1.55.0 --with numpy --with pillow python scripts/demo/record_demo.py

No model calls: every beat runs on the local parser and the seeded library.
Adapted from the App Review Pulse demo recorder (github.com/Arvind710/app-review-agent).
"""
import argparse
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "Docs" / "demo"
W, H = 1440, 900

HELPERS = """
(() => {
  const css = `
    [data-testid="qr-handoff"],nextjs-portal,[data-testid="explore-tips"] {visibility:hidden!important}
    #demo-ring {position:fixed;z-index:2147483645;border:2.5px solid #2383E2;border-radius:10px;
      box-shadow:0 0 0 6px rgba(35,131,226,.15);pointer-events:none;transition:all .35s ease;opacity:0}
    #demo-pop {position:fixed;z-index:2147483646;width:380px;background:#fff;border-radius:12px;
      box-shadow:0 12px 40px rgba(15,15,15,.18),0 0 0 1px rgba(15,15,15,.06);padding:16px 18px;
      font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;
      opacity:0;transform:translateY(6px);transition:opacity .3s ease,transform .3s ease;pointer-events:none}
    #demo-pop.on,#demo-ring.on {opacity:1;transform:none}
    #demo-pop .k {font-size:12px;color:#787774;letter-spacing:.02em;margin-bottom:6px}
    #demo-pop .t {font-size:17px;font-weight:650;color:#37352F;line-height:1.3;margin-bottom:6px}
    #demo-pop .b {font-size:14px;color:#55534E;line-height:1.45}
    #demo-card {position:fixed;inset:0;z-index:2147483647;background:#fff;display:flex;flex-direction:column;
      align-items:center;justify-content:center;text-align:center;opacity:0;transition:opacity .5s ease;
      font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:#37352F;pointer-events:none}
    #demo-card.on {opacity:1}
    #demo-card h1 {font-size:44px;font-weight:700;margin:0 0 14px}
    #demo-card p {font-size:20px;color:#55534E;margin:6px 0;max-width:900px;line-height:1.45}
    #demo-card .s {font-size:16px;color:#787774;margin-top:26px}
    #demo-cursor {position:fixed;z-index:2147483647;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;
      background:rgba(30,30,30,.78);border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none;
      transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1),transform .15s ease}
    #demo-cursor.down {transform:scale(.75)}
    .demo-ripple {position:fixed;z-index:2147483646;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;
      border:2px solid #2383E2;pointer-events:none;animation:demoRipple .6s ease-out forwards}
    @keyframes demoRipple {from {transform:scale(.3);opacity:1} to {transform:scale(1.4);opacity:0}}`;
  const install = () => {
    if (!document.head || document.getElementById('demo-style')) return;
    const s = document.createElement('style'); s.id = 'demo-style'; s.textContent = css;
    document.head.appendChild(s);
  };
  document.addEventListener('DOMContentLoaded', install); install();
  // Page loads are covered by a solid marker colour, and those frames are cut
  // afterwards. window.name survives navigation, so a new page starts covered.
  const cover = () => { if (!document.documentElement) { setTimeout(cover, 0); return; }
    if (document.getElementById('demo-cut')) return;
    const c = document.createElement('div'); c.id = 'demo-cut';
    c.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#FF00FF;pointer-events:none';
    document.documentElement.appendChild(c); };
  if (window.name === 'demo-cut') cover();
  window.demoCutOn = () => { window.name = 'demo-cut'; cover(); };
  window.demoFade = (from, to, ms) => { let f = document.getElementById('demo-fade');
    if (!f) { f = document.createElement('div'); f.id = 'demo-fade'; document.documentElement.appendChild(f); }
    f.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#fff;pointer-events:none;opacity:' + from;
    f.offsetHeight; f.style.transition = 'opacity ' + ms + 'ms ease'; f.style.opacity = to; };
  window.demoCutOff = () => { window.name = ''; const c = document.getElementById('demo-cut'); if (c) c.remove(); };
  const mk = (tag, cls, text) => { const n = document.createElement(tag);
    if (cls) n.className = cls; n.textContent = text; return n; };
  const el = (id) => document.getElementById(id) || (() => {
    const d = document.createElement('div'); d.id = id; document.body.appendChild(d); return d; })();
  window.demoShow = (box, step, kicker, title, body) => {
    install();
    const ring = el('demo-ring'), pop = el('demo-pop'), pad = 8;
    Object.assign(ring.style, {left: (box.x - pad) + 'px', top: (box.y - pad) + 'px',
      width: (box.width + 2 * pad) + 'px', height: (box.height + 2 * pad) + 'px'});
    pop.replaceChildren(mk('div', 'k', `${step} / ${window.demoTotal} · ${kicker}`),
                        mk('div', 't', title), mk('div', 'b', body));
    pop.classList.remove('on'); ring.classList.add('on');
    const pw = 380, ph = pop.offsetHeight || 150, vw = innerWidth, vh = innerHeight;
    let left = box.x + box.width + 24, top = box.y;               // right of the target
    if (left + pw > vw - 16) { left = Math.min(Math.max(16, box.x), vw - pw - 16);  // else below / above
      top = box.y + box.height + 24 > vh - ph - 16 ? box.y - ph - 24 : box.y + box.height + 24; }
    pop.style.left = left + 'px'; pop.style.top = Math.max(16, Math.min(top, vh - ph - 16)) + 'px';
    requestAnimationFrame(() => pop.classList.add('on'));
  };
  window.demoHide = () => ['demo-ring', 'demo-pop'].forEach(i => {
    const d = document.getElementById(i); if (d) d.classList.remove('on'); });
  window.demoCard = (title, lines, small) => { install(); const c = el('demo-card');
    c.replaceChildren(mk('h1', '', title), ...lines.map(l => mk('p', '', l)), mk('div', 's', small));
    // Host pages (Google Docs) restyle plain elements: pin the card's look inline
    c.style.setProperty('background', '#ffffff', 'important');
    c.style.setProperty('backdrop-filter', 'none', 'important');
    requestAnimationFrame(() => c.classList.add('on')); };
  window.demoCursor = (x, y, instant) => { install(); const c = el('demo-cursor');
    if (instant) { c.style.transition = 'none'; }
    c.style.left = x + 'px'; c.style.top = y + 'px';
    if (instant) { c.offsetHeight; c.style.transition = ''; } };
  window.demoClick = (x, y) => { const c = el('demo-cursor'); c.classList.add('down');
    const r = document.createElement('div'); r.className = 'demo-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px';
    document.body.appendChild(r); setTimeout(() => { c.classList.remove('down'); r.remove(); }, 600); };
  window.demoCardOff = () => { const c = document.getElementById('demo-card'); if (c) c.classList.remove('on'); };
})();
"""


class Demo:
    def __init__(self, page):
        self.page = page
        self.step = 0
        self.total = 0
        self.xy = (W // 2, H // 2)

    def cut(self):
        """Cover the screen (and any page that loads next) until resume(); those frames are cut."""
        self.page.evaluate("demoCutOn()")

    def resume(self):
        self.page.evaluate("demoCutOff()")
        self.wait(0.1)

    def wait(self, s):
        self.page.wait_for_timeout(int(s * 1000))

    def place_cursor(self):
        """Put the visible cursor back after a full page load."""
        self.page.evaluate("([x, y]) => demoCursor(x, y, true)", list(self.xy))

    def move(self, locator, dx=0.5, dy=0.5):
        locator.scroll_into_view_if_needed()
        b = locator.bounding_box()
        x, y = b["x"] + b["width"] * dx, b["y"] + b["height"] * dy
        self.page.evaluate("([x, y]) => demoCursor(x, y)", [x, y])
        self.page.mouse.move(x, y, steps=12)
        self.xy = (x, y)
        self.wait(0.38)
        return x, y

    def click(self, locator, dx=0.5, dy=0.5):
        x, y = self.move(locator, dx, dy)
        self.page.evaluate("([x, y]) => demoClick(x, y)", [x, y])
        self.wait(0.15)
        self.page.mouse.click(x, y)

    def scroll_to(self, locator, block="start"):
        locator.evaluate(f"e => e.scrollIntoView({{behavior: 'smooth', block: '{block}'}})")
        self.wait(0.65)

    def show(self, locator, kicker, title, body, hold, box=None):
        self.step += 1
        box = box or locator.bounding_box()
        self.page.evaluate("([b, s, k, t, d]) => demoShow(b, s, k, t, d)", [box, self.step, kicker, title, body])
        self.wait(hold)
        self.page.evaluate("demoHide()")
        self.wait(0.35)

    def ready(self, text):
        self.page.get_by_text(text, exact=False).first.wait_for(timeout=60_000)
        self.page.evaluate("demoTotal = %d" % self.total)
        self.wait(1.2)



def card(page, lines, small, title="Pinpoint for Google Photos"):
    page.evaluate("([t, l, s]) => demoCard(t, l, s)", [title, lines, small])


def story(d: Demo, base: str):
    """Under a minute: today's search fails, Pinpoint rescues the same words,
    then recognition, a checked guess and messy words."""
    d.total = 6
    p = d.page
    t = p.get_by_test_id
    inp = lambda: t("search-input")
    status = lambda: t("status-main")

    def box(*locs):
        return _union_many([l.bounding_box() for l in locs])

    def type_in(text, clear=True):
        if clear:
            c = p.get_by_role("button", name="Clear")
            if c.count():
                d.click(c.first)
        d.click(inp())
        p.keyboard.type(text, delay=28)
        d.wait(0.5)

    # ── Title card over today's search
    p.evaluate("window.name = 'demo-cut'")
    p.goto(base + "/search?explore=1&v=today")
    p.wait_for_load_state("networkidle")
    d.ready("Today")
    d.place_cursor()
    card(p, ["Find the photo you only half remember.",
             "Vague searches fail at the typed query: one wrong detail hides the photo.",
             "Pinpoint helps turn a vague memory into a search that finds it the first time."],
         "Concept prototype for a product case study · not affiliated with Google · photos from Pixabay")
    d.wait(0.8)
    d.resume()
    d.wait(4.2)
    p.evaluate("demoCardOff()")
    d.wait(0.6)

    def fresh():
        """A clean Pinpoint search box; the load is cut."""
        d.cut()
        p.goto(base + "/search?v=pinpoint")
        p.wait_for_load_state("networkidle")
        p.evaluate("demoTotal = 6")
        d.resume()
        d.place_cursor()

    # 1 · Today's search
    type_in("goa sunset 2022", clear=False)
    d.cut()
    inp().press("Enter")
    t("ask-summary").wait_for()
    d.wait(0.8)
    d.resume()
    d.place_cursor()
    d.move(t("ask-summary"), 0.4)
    d.show(t("ask-summary"), "Today's search", "One wrong detail, no photos",
           "She's sure it was Goa, a sunset, in 2022. One detail is wrong, and search can't say which.", 3.0)

    # 2 · The same words in Pinpoint
    d.click(p.get_by_role("radio", name="Pinpoint"))
    t("rescue-lead").wait_for()
    d.wait(0.7)
    d.move(t("rescue-lead"), 0.4)
    d.show(t("rescue-lead"), "Pinpoint", "Names the likely mistake",
           "Same words: it spots the detail most likely wrong, with counts from her own library.", 3.0,
           box=box(status(), t("rescue-lead"), p.get_by_role("button", name="Make “2022” a maybe")))
    d.click(p.get_by_role("button", name="Make “2022” a maybe"))
    t("results").wait_for()
    d.wait(0.8)
    d.move(t("results"), 0.3, 0.3)
    d.show(t("results"), "Pinpoint", "Fixed in one tap",
           "“2022” becomes a maybe, and the Goa sunsets are on the first screen.", 2.3)

    # 3 · Recognition, not recall
    fresh()
    type_in("cake ", clear=False)
    hint = p.locator("[data-hint=\"Aarav's birthday\"]")
    hint.wait_for()
    d.move(status(), 0.4)
    d.show(status(), "Suggested details", "Recognition, not recall",
           "“cake” matches 43 photos. Pinpoint suggests the details that single one out, with counts.", 3.0,
           box=box(status(), hint))
    d.click(hint)
    d.wait(0.7)
    if t("show-button").count() and t("show-button").first.is_visible():
        d.click(t("show-button"))
    t("results").wait_for()
    d.wait(0.8)

    # 4 · Check the guess
    fresh()
    type_in("rohan wedding sangeet dance ", clear=False)
    t("check-row").wait_for()
    d.wait(0.3)
    d.move(t("check-row"), 0.4)
    d.show(t("check-row"), "Check your guess", "Corrects a guess before searching",
           "Not sure it was the Sangeet? It offers the Haldi, with 4 photos.", 2.6,
           box=box(status(), t("check-row")))
    d.click(p.locator('[data-sibling="Haldi"]'))
    d.wait(0.6)

    # 5 · Messy words
    fresh()
    type_in("shaadi wali dance shayad 2023 ", clear=False)
    chips = t("token-input").first
    d.wait(0.3)
    d.move(chips, 0.4)
    d.show(chips, "Typed the way people talk", "Messy words, understood",
           "Hinglish and “shayad” (maybe) become Wedding · dance · maybe 2023, read on the phone.", 2.8,
           box=box(chips, status()))

    card(p, ["A/B usability test, today's search against Pinpoint:",
             "3.5x more first-search successes · the photo found within 3 minutes every time",
             "Every tester preferred Pinpoint · +9.1 s to first results, inside the +10 s guardrail"],
         "Prototype: google-photos-pinpoint.vercel.app", title="What the user test found")
    d.wait(4.8)


def _union_many(boxes):
    boxes = [b for b in boxes if b]
    left = min(b["x"] for b in boxes); top = min(b["y"] for b in boxes)
    right = max(b["x"] + b["width"] for b in boxes); bottom = max(b["y"] + b["height"] for b in boxes)
    return {"x": left, "y": top, "width": right - left, "height": bottom - top}


def _union(a, b):
    x, y = a.bounding_box(), b.bounding_box()
    left, top = min(x["x"], y["x"]), min(x["y"], y["y"])
    right = max(x["x"] + x["width"], y["x"] + y["width"])
    bottom = max(x["y"] + x["height"], y["y"] + y["height"])
    return {"x": left, "y": top, "width": right - left, "height": bottom - top}


def cut_marker_frames(src: Path, dst: Path, fps: int = 30):
    """Drop every frame covered by the magenta page-load marker, then encode."""
    import numpy as np
    cfr = src.with_suffix(".cfr.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", f"fps={fps},format=yuv420p",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-an", str(cfr)], check=True)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(cfr), "-vf", "scale=16:10", "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    frames = np.frombuffer(raw, np.uint8).reshape(-1, 10, 16, 3).astype(int)
    magenta = ((frames[..., 0] > 170) & (frames[..., 1] < 140) & (frames[..., 2] > 170)).mean(axis=(1, 2)) > 0.3
    # Frames still tinted by the cover as it clears (pink cast over the whole frame)
    tint = ((frames[..., 0] + frames[..., 2]) / 2 - frames[..., 1]).mean(axis=(1, 2)) > 6
    magenta = magenta | tint
    # The recording opens covered; anything before the first cover ends is a page still loading
    first = int(np.argmax(magenta)) if magenta.any() else 0
    magenta[:first] = True
    # Blended frames either side of a cover (the encoder smears colour across a cut)
    magenta = magenta | np.roll(magenta, 1) | np.roll(magenta, -1)
    keep, run_start = [], None
    for i, bad in enumerate(list(magenta) + [True]):
        if not bad and run_start is None:
            run_start = i
        elif bad and run_start is not None:
            keep.append((run_start, i - 1))
            run_start = None
    expr = "+".join(f"between(n,{a},{b})" for a, b in keep)
    print(f"{len(frames)} frames, {int(magenta.sum())} cut, {len(keep)} parts")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(cfr),
                    "-vf", f"select='{expr}',setpts=N/FRAME_RATE/TB,format=yuv420p",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "22", "-movflags", "+faststart", "-an",
                    str(dst)], check=True)
    cfr.unlink()


def make_poster(mp4: Path, at: float):
    """README thumbnail: a frame from the tour with a play button and its length."""
    from PIL import Image, ImageDraw, ImageFont
    frame = OUT / "_frame.png"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{at}", "-i", str(mp4), "-frames:v", "1",
                    str(frame)], check=True)
    seconds = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                    "csv=p=0", str(mp4)], capture_output=True, text=True, check=True).stdout)
    img = Image.open(frame).convert("RGBA")
    shade = Image.new("RGBA", img.size, (15, 15, 15, 70))
    img = Image.alpha_composite(img, shade)
    d = ImageDraw.Draw(img)
    cx, cy, r = img.width // 2, img.height // 2, 62
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 240))
    d.polygon([(cx - 20, cy - 30), (cx - 20, cy + 30), (cx + 32, cy)], fill=(35, 131, 226, 255))
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 30)
    except OSError:
        font = ImageFont.load_default()
    label = f"Watch the demo  ·  {int(seconds) // 60}:{int(seconds) % 60:02d}"
    w = d.textlength(label, font=font)
    pad = 16
    box = [cx - w / 2 - pad, cy + r + 24, cx + w / 2 + pad, cy + r + 24 + 30 + 2 * pad - 6]
    d.rounded_rectangle(box, radius=10, fill=(255, 255, 255, 240))
    d.text((cx - w / 2, cy + r + 24 + pad - 3), label, font=font, fill=(55, 53, 47, 255))
    img.convert("RGB").resize((img.width * 2 // 3, img.height * 2 // 3), Image.LANCZOS).save(
        OUT / "poster.jpg", quality=88)
    frame.unlink()



def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3300")
    ap.add_argument("--out", default="demo.mp4")
    ap.add_argument("--poster-at", type=float, default=14.0)
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp())
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=1,
                                  record_video_dir=str(tmp), record_video_size={"width": W, "height": H},
                                  locale="en-IN", timezone_id="Asia/Kolkata")
        ctx.add_init_script(HELPERS)
        page = ctx.new_page()
        d = Demo(page)
        try:
            story(d, args.base)
        except Exception:
            page.evaluate("demoCutOff()")
            page.screenshot(path=str(OUT / "_debug.png"))
            raise
        video = page.video.path()
        ctx.close()
        browser.close()
    mp4 = OUT / args.out
    cut_marker_frames(Path(video), mp4)
    if args.out == "demo.mp4":
        make_poster(mp4, at=args.poster_at)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"wrote {mp4}")


if __name__ == "__main__":
    main()
