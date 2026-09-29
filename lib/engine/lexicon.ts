/**
 * The fixed word lists the engine speaks, verbatim from the spec:
 * canonical things (Appendix G), synonyms (F.1), stopwords (F.2) and the
 * event-type keyword table (§6.4).
 *
 * The library build reads these too, so a tag the engine can't understand
 * can't enter the library (validate-library checks every `things` value
 * against CANONICAL_THINGS).
 */

/** Appendix G. Captioning, and every shot plan tag, must choose only from these. */
export const CANONICAL_THINGS = [
  "group", "selfie", "portrait", "child", "family", "couple", "crowd", "friends", "dance", "stage",
  "performance", "cake", "chocolate", "candles", "balloons", "decoration", "gift", "card", "food", "thali",
  "street food", "chai", "coffee", "dessert", "sweets", "fruit", "beach", "sea", "sand", "sunset",
  "sunrise", "mountain", "snow", "rain", "umbrella", "street", "market", "night", "lights", "cafe",
  "restaurant", "office", "desk", "laptop", "whiteboard", "sticky notes", "notes", "notebook", "list", "home",
  "terrace", "balcony", "room", "boxes", "plant", "flowers", "fort", "palace", "monument", "park",
  "tree", "sky", "rangoli", "diya", "holi colors", "haldi", "yellow", "mandap", "garland", "stage lights",
  "bill", "receipt", "ac repair", "electricity", "prescription", "medicine", "thermometer", "document", "screenshot", "payment",
  "chat", "ticket", "weather", "city", "car",
] as const;

export type Thing = (typeof CANONICAL_THINGS)[number];

/**
 * Appendix F.1, alias → canonical. Some aliases appear under two canonicals in
 * the spec ("dawai" → prescription and medicine); the first listing wins here,
 * and the conflict is recorded in DECISIONS.md.
 */
export const SYNONYMS: Record<string, string> = {
  // Things
  invoice: "bill",
  receipt: "bill",
  bills: "bill",
  note: "notes",
  "whiteboard notes": "notes",
  board: "notes",
  "white board": "whiteboard",
  prescriptions: "prescription",
  dawai: "prescription",
  "doctor note": "prescription",
  meds: "medicine",
  tablets: "medicine",
  tablet: "medicine",
  cakes: "cake",
  choco: "chocolate",
  beaches: "beach",
  "sea side": "beach",
  seaside: "beach",
  sunsets: "sunset",
  "evening sky": "sunset",
  snowfall: "snow",
  snowy: "snow",
  dancing: "dance",
  dances: "dance",
  khana: "food",
  ss: "screenshot",
  "screen shot": "screenshot",
  selfies: "selfie",
  "ac service": "ac repair",
  "ac servicing": "ac repair",
  "ac bill": "ac repair",
  aircon: "ac repair",
  rangolis: "rangoli",
  diyas: "diya",
  lamps: "diya",
  // People
  mom: "Mom",
  mummy: "Mom",
  maa: "Mom",
  mother: "Mom",
  dad: "Dad",
  papa: "Dad",
  father: "Dad",
  // Event-type keywords (resolved to a keyword, then expanded by EVENT_TYPES)
  shaadi: "wedding",
  marriage: "wedding",
  bday: "birthday",
  "b'day": "birthday",
  vacation: "trip",
  holiday: "trip",
  shifting: "moving",
  move: "moving",
  // Places
  bangalore: "Bengaluru",
  blr: "Bengaluru",
  pondy: "Pondicherry",
  puducherry: "Pondicherry",
  // Sub-events
  sangit: "Sangeet",
  phere: "Pheras",
  mandap: "Pheras",
};

/**
 * Event-type keywords (§6.4): a keyword matches every event whose base name
 * contains the canonical word.
 */
export const EVENT_TYPES: Record<string, string> = {
  birthday: "birthday",
  wedding: "wedding",
  trip: "trip",
  farewell: "farewell",
  moving: "moving",
};

/** Appendix F.2, verbatim. */
export const STOPWORDS = new Set(
  (
    "a an the of in on at to for from with and my our me i we was were is are it that this those these one ones " +
    "photo photos pic pics picture pictures image images show find search look looking where when did do " +
    "wala wali wale ka ki ke"
  ).split(" "),
);

export const SUB_EVENTS = ["Haldi", "Sangeet", "Pheras"] as const;

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
