/**
 * Every user-facing string, verbatim from spec Appendix E
 * (`Docs/10_pinpoint_prototype_spec.md`). Don't invent copy: a new string goes
 * here *and* into DECISIONS.md.
 *
 * Placeholders are `{name}`; fill them with `fill()`. Where the spec gives a
 * choice (`{is|are}`, `{photo|photos}`, `{1|2}`), the caller picks the word and
 * passes it as a named value.
 */
export const COPY = {
  "footer.disclaimer":
    "Concept prototype for a product case study. Not affiliated with or endorsed by Google. Photos: Pixabay; any AI-generated images are marked on the credits page. Documents are fictional samples.",
  "search.placeholder": "Search your photos",

  "status.empty": "Type anything you remember — who, where, what, or roughly when.",
  "status.tooBroad": "{N} photos match · too many for one screen",
  "status.fits": "{N} photos match · fits on one screen",
  "status.fitsOne": "1 photo matches · fits on one screen",
  "status.zero": "No photos match all of these",
  "status.ignored": "Not found in any photo: {words}",

  "hints.heading": "Remember any of these?",
  "hints.more": "More details",

  "check.lead": "Not sure about “{term}”? Also:",
  "check.maybe": "Make it a maybe",

  "rescue.lead": "Without “{term}”, there {isAre} {K} {photoPhotos}{timePhrase}.",
  "rescue.maybe": "Make “{term}” a maybe",
  "rescue.remove": "Remove “{term}”",
  "rescue.single": "No photos match “{term}”.",
  "rescue.fewer": "Try fewer details — tap ✕ on a detail to remove it.",
  "rescue.closest": "Showing the closest matches in time",

  "show.many": "Show {N} photos",
  "show.one": "Show 1 photo",
  "show.none": "No photos to show",

  "chip.sure": "Sure",
  "chip.maybe": "Maybe (around)",
  "chip.remove": "Remove",
  "snackbar.undo": "Detail removed · Undo",

  "results.why": "Matching {chips}",
  "results.best": "Best matches first",
  // P7 (PM: Pinpoint must read as AI-powered): was "Narrow it:".
  "results.narrow": "AI suggests:",
  "ai.help": "AI search help",
  "ai.picks": "AI picks from your photos",
  "ai.check": "AI check",
  "ai.rescue": "AI spotted the likely mistake",
  "results.countPlain": "{N} results",
  "results.countPlainOne": "1 result",
  "results.nonePlain": "No results",

  "explore.try": "Try:",
  "hood.button": "Under the hood",
  "hood.softNote":
    "Regular search can't use soft details today; Pinpoint would pass them as a date window or ranking hint.",

  "consent.title": "Help test a photo-search idea",
  "consent.body":
    "You'll try to find a few photos in a sample photo library using two versions of search. It takes about 15 minutes. There are no right or wrong answers — we're testing the search, not you.",
  "consent.privacy":
    "We record only what you tap and type in this test, plus timing. No name, email or personal photos are collected.",
  "consent.check": "I'm happy to take part",

  "intro.title": "Meet Riya",
  "intro.body":
    "For this test, imagine you're Riya, 26, living in Bengaluru. This is Riya's photo library: about 460 photos from 2019 to mid-2025 — college in Pune, family in Jaipur, trips, weddings, work, and lots of bills and screenshots.",
  "tour.lead":
    "Take a quick look through Riya's photos, like you would your own. You can continue in 30 seconds.",
  "block.header": "Version {n}",

  "tutorial.1":
    'Type what you remember. Each detail becomes a chip. Not sure about one? Tap it and choose "Maybe".',
  "tutorial.2":
    "You'll see how many photos match. If it's too many, you'll get suggestions from your own library — tap any you remember.",
  "tutorial.3":
    "If nothing matches, you'll see which detail is probably wrong, and fix it in one tap.",
  "tutorial.try":
    "These suggestions come from Riya's own photos. Tap one you remember, or just search.",

  "memory.lead":
    "Here's a moment from Riya's life. Look carefully — it will disappear in 5 seconds.",
  "distract.lead": "Quick break before you search.",
  "card.lead": "Some time later, you want this photo again. Here's what you remember:",

  "task.start": "Start searching",
  "task.whatDoIRemember": "What do I remember?",
  "task.thisIsIt": "This is it",
  "task.giveUp": "Give up",

  "toast.found": "Found it!",
  "toast.wrong": "That's not the one — keep looking.",
  "toast.timeout": "Time's up — let's move on.",

  "seq.question":
    "Overall, how easy or difficult was it to find the photos in this version? (1 = very difficult, 7 = very easy)",
  "pref.question": "Which version would you rather use to find your own photos?",
  "pref.v1": "Version 1",
  "pref.v2": "Version 2",
  "pref.none": "No preference",
  "final.comment": "Anything else you'd like to tell us? (optional)",
  "final.thanks": 'Thank you! Please tap "Download results" and send the file to the researcher.',
  "final.download": "Download results",

  // Added by edgecase.md §15; approved by the PM, 30 Sep 2026 (DECISIONS.md).
  "more.noMatch": "No matching details",
  "rescue.closestAction": "Show closest in time",
  "final.iosHint": "Tap Download results, then Save to Files or share it.",

  // Task mode (P6): short labels the spec names but App. E doesn't word (DECISIONS.md, P6).
  "task.continue": "Continue",
  "task.participant": "Participant number",
  "task.participantHint": "Enter the number the researcher gave you (1–99).",
  "tutorial.tryPrompt": "Type “beach”.",
  "distract.question": "{a} + {b} =",
  "task.back": "Back",
  "task.close": "Close",
  "task.timeLeft": "Time left",
  "resume.title": "Pick up where you left off?",
  "resume.body": "The photo you were looking for will start again from the beginning.",
  "resume.resume": "Resume",
  "resume.restart": "Start over",
} as const;

export type CopyKey = keyof typeof COPY;

/** Fill `{name}` placeholders. A missing value throws, so a half-filled string can't ship. */
export function fill(key: CopyKey, values: Record<string, string | number> = {}): string {
  return COPY[key].replace(/\{(\w+)\}/g, (_, name: string) => {
    if (!(name in values)) throw new Error(`copy "${key}" is missing {${name}}`);
    return String(values[name]);
  });
}
