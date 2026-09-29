/**
 * The shot plan — spec Appendix A, as code (about 460 items).
 *
 * Every group names its event, dates, place, the people who could be tagged,
 * its tags (Appendix G only), a caption, and where its images come from: a
 * Pixabay query with alternates (D21), or a rendered document template (App. B).
 * Targets are pinned to the exact time, place and people in spec §6.6.
 *
 * Authored, not generated: `scripts/build-index.ts` turns this into
 * `data/library.json` deterministically (seed 20260929). The cluster
 * arithmetic that makes each task fail the way it's designed to (spec §6.5) is
 * checked by `scripts/validate-library.ts`, not trusted from this file.
 *
 * Captions are part of search (`what` matches a whole word in the caption), so
 * each one only uses words true of every shot in its group.
 */
import type { Item } from "../../lib/engine/types";
import type { Thing } from "../../lib/engine/lexicon";
import * as D from "./documents";

// ---- People and places (spec §6.2, §6.3) --------------------------------------------

export const PEOPLE = ["Riya", "Mom", "Dad", "Meera", "Aarav", "Kabir", "Ananya", "Rohan", "Tanvi", "Neha", "Arjun", "Sana", "Kavya"] as const;
export type Person = (typeof PEOPLE)[number];

export const PLACES: { name: string; city: string }[] = [
  { name: "College campus", city: "Pune" },
  { name: "Hostel", city: "Pune" },
  { name: "FC Road", city: "Pune" },
  { name: "Parents' home", city: "Jaipur" },
  { name: "Meera's home", city: "Jaipur" },
  { name: "Hawa Mahal", city: "Jaipur" },
  { name: "Amer Fort", city: "Jaipur" },
  { name: "Sunder Bagh lawns", city: "Jaipur" },
  { name: "Koramangala flat", city: "Bengaluru" },
  { name: "HSR flat", city: "Bengaluru" },
  { name: "Office", city: "Bengaluru" },
  { name: "Café, Indiranagar", city: "Bengaluru" },
  { name: "Cubbon Park", city: "Bengaluru" },
  { name: "Baga Beach", city: "Goa" },
  { name: "Anjuna Beach", city: "Goa" },
  { name: "Assagao café", city: "Goa" },
  { name: "Solang Valley", city: "Manali" },
  { name: "Old Manali", city: "Manali" },
  { name: "Om Beach", city: "Gokarna" },
  { name: "Kudle Beach", city: "Gokarna" },
  { name: "Promenade Beach", city: "Pondicherry" },
  { name: "White Town", city: "Pondicherry" },
];

/** Where Riya lived on a date (spec §6.1): documents are photographed at home (§6.3). */
export function flatOn(ymd: string): string {
  if (ymd < "2021-03-10") return "Parents' home";
  if (ymd < "2023-08-05") return "Koramangala flat";
  return "HSR flat";
}

// ---- Events (spec §6.4; label = "{base} · {Mon YYYY}" of the start date) --------------

export type EventDef = { id: string; base: string; start: string };

const ev = (id: string, base: string, start: string): EventDef => ({ id, base, start });

// ---- Shot groups ------------------------------------------------------------------

export type Source =
  | { type: "pixabay"; query: string; alt: string[]; mustInclude: Thing[]; avoid: string[] }
  | { type: "render"; template: string };

export type ShotOverride = {
  takenAt?: string;          // exact ISO timestamp (targets, ordered sessions)
  people?: Person[];         // exact people
  place?: string;
  things?: Thing[];          // replaces the group's things for this shot
  caption?: string;
  doc?: D.Doc;               // rendered documents: this shot's text and date
};

export type ShotGroup = {
  id: string;                         // shot id prefix, e.g. "goa-2021/sunset"
  shotName?: string;                  // "dance" → ".../dance-02"
  singleton?: boolean;                // the shot id is the group id itself
  event: EventDef | null;
  subEvent?: Item["subEvent"];
  from: string;                       // first day (YYYY-MM-DD)
  to?: string;                        // last day; defaults to `from`
  hours?: [number, number];           // time-of-day window; default 07–22
  place: string | string[] | "flat" | null;
  people: Person[];                   // tagging options (§6.2 rule: faces plausibly visible)
  peopleCount?: [number, number];     // how many to tag per shot; default [0, 0]
  count: number;
  kind: Item["kind"];
  things: Thing[];
  caption: string;
  source: Source;
  shots?: Record<number, ShotOverride>;   // 1-based
  target?: { index: number; taskId: string };
};

const px = (query: string, alt: string[], mustInclude: Thing[], avoid: string[] = ["logo", "brand name", "text"]): Source => ({
  type: "pixabay",
  query,
  alt,
  mustInclude,
  avoid,
});
const render = (template: string): Source => ({ type: "render", template });
const docShots = (docs: D.Doc[]): Record<number, ShotOverride> =>
  Object.fromEntries(docs.map((doc, i) => [i + 1, { doc }]));

// Events --------------------------------------------------------------------------
const E = {
  collegeFest: ev("college-fest-2019", "College fest", "2019-02-08"),
  riyaBday2019: ev("riya-bday-2019", "Riya's birthday", "2019-06-14"),
  puneMonsoon: ev("pune-monsoon-2019", "Pune monsoon", "2019-07-20"),
  farewell2020: ev("college-farewell-2020", "College farewell", "2020-03-06"),
  riyaBday2020: ev("riya-bday-2020", "Riya's birthday", "2020-06-14"),
  moveBlr: ev("move-blr-2021", "Moving to Bengaluru", "2021-03-10"),
  kabirBday: ev("kabir-bday-2021", "Kabir's birthday", "2021-09-03"),
  goa: ev("goa-2021", "Goa trip", "2021-12-16"),
  ananyaBday: ev("ananya-bday-2022", "Ananya's birthday", "2022-01-22"),
  puneVisit: ev("pune-visit-2022", "Pune visit", "2022-07-15"),
  diwali2022: ev("diwali-2022", "Diwali", "2022-10-22"),
  manali: ev("manali-2022", "Manali trip", "2022-11-18"),
  rohanWedding: ev("rohan-wedding-2023", "Rohan's wedding", "2023-02-10"),
  nehaBday: ev("neha-bday-2023", "Neha's birthday", "2023-05-09"),
  moveHsr: ev("move-hsr-2023", "Moving flat", "2023-08-05"),
  gokarna: ev("gokarna-2023", "Gokarna trip", "2023-10-13"),
  diwali2023: ev("diwali-2023", "Diwali", "2023-11-11"),
  sanaBday: ev("sana-bday-2024", "Sana's birthday", "2024-03-27"),
  arjunFarewell: ev("arjun-farewell-2024", "Arjun's farewell", "2024-07-26"),
  diwali2024: ev("diwali-2024", "Diwali", "2024-10-30"),
  kavyaWedding: ev("kavya-wedding-2024", "Kavya's wedding", "2024-12-06"),
  pondy: ev("pondy-2024", "Pondicherry trip", "2024-12-20"),
  holi: ev("holi-2025", "Holi", "2025-03-14"),
};

const aaravBday = (year: number) => ev(`aarav-bday-${year}`, "Aarav's birthday", `${year}-10-18`);
const riyaBday = (year: number) => ev(`riya-bday-${year}`, "Riya's birthday", `${year}-06-14`);
const sprint = (date: string) => ev(`sprint-${date.slice(0, 7)}`, "Sprint planning", date);

const FAMILY: Person[] = ["Mom", "Dad", "Meera", "Aarav", "Riya"];
const AARAV_FAMILY: Person[] = ["Aarav", "Meera", "Mom", "Dad", "Riya"];

export const GROUPS: ShotGroup[] = [
  // ---- 2019: college in Pune ------------------------------------------------------
  { id: "college-fest-2019/stage", event: E.collegeFest, from: "2019-02-08", to: "2019-02-10", hours: [17, 22], place: "College campus", people: [], count: 4, kind: "photo",
    things: ["stage", "performance", "lights", "crowd"], caption: "A performance on the college fest stage.",
    source: px("college fest stage performance", ["concert stage lights crowd", "student stage show"], ["stage"]) },
  { id: "college-fest-2019/dance", event: E.collegeFest, from: "2019-02-08", to: "2019-02-10", hours: [18, 22], place: "College campus", people: ["Riya", "Kabir", "Ananya", "Rohan"], peopleCount: [2, 3], count: 3, kind: "photo",
    things: ["dance", "stage", "performance", "group"], caption: "Students doing a group dance on stage.",
    source: px("students group dance stage", ["group dance performance", "college dance team"], ["dance", "stage"]) },
  { id: "college-fest-2019/crowd", event: E.collegeFest, from: "2019-02-08", to: "2019-02-10", place: "College campus", people: [], count: 2, kind: "photo",
    things: ["crowd", "night", "lights"], caption: "The crowd at the college fest.",
    source: px("festival crowd night", ["concert crowd", "college festival crowd"], ["crowd"]) },
  { id: "college-fest-2019/selfie", event: E.collegeFest, from: "2019-02-08", to: "2019-02-10", place: "College campus", people: ["Riya", "Kabir", "Ananya", "Rohan"], peopleCount: [2, 4], count: 3, kind: "photo",
    things: ["selfie", "friends", "group"], caption: "A selfie with friends at the fest.",
    source: px("friends selfie college", ["group selfie students", "friends selfie smiling"], ["selfie"]) },

  { id: "riya-bday-2019/cake", event: E.riyaBday2019, from: "2019-06-14", hours: [21, 22], place: "Hostel", people: [], count: 2, kind: "photo",
    things: ["cake", "candles", "dessert"], caption: "A birthday cake.",
    source: px("birthday cake candles", ["vanilla birthday cake", "strawberry cake candles"], ["cake", "candles"], ["logo", "text", "chocolate"]) },
  { id: "riya-bday-2019/friends", event: E.riyaBday2019, from: "2019-06-14", hours: [21, 22], place: "Hostel", people: ["Riya", "Kabir", "Ananya"], peopleCount: [2, 3], count: 2, kind: "photo",
    things: ["friends", "group"], caption: "Friends at a birthday party in the hostel.",
    source: px("friends birthday party indoor", ["friends party celebration", "young friends indoors"], ["friends"]) },

  { id: "pune-monsoon-2019/street", event: E.puneMonsoon, from: "2019-07-20", to: "2019-07-28", place: "FC Road", people: [], count: 4, kind: "photo",
    things: ["rain", "street", "city"], caption: "A rainy street in Pune.",
    source: px("rainy street monsoon", ["rain street india", "wet road rain city"], ["rain", "street"]) },
  { id: "pune-monsoon-2019/chai", event: E.puneMonsoon, from: "2019-07-20", to: "2019-07-28", hours: [16, 20], place: "FC Road", people: [], count: 2, kind: "photo",
    things: ["chai", "street food", "food"], caption: "Chai and street food on a rainy day.",
    source: px("chai street food", ["masala chai cup", "indian street food"], ["chai"]) },
  { id: "pune-monsoon-2019/friends", event: E.puneMonsoon, from: "2019-07-20", to: "2019-07-28", place: "FC Road", people: ["Kabir", "Ananya", "Riya"], peopleCount: [2, 3], count: 2, kind: "photo",
    things: ["friends", "rain", "umbrella"], caption: "Friends under umbrellas in the rain.",
    source: px("friends umbrella rain", ["people umbrella rain street", "couple umbrella rain"], ["umbrella", "rain"]) },

  { id: "college-notes-2019/notebook", event: null, from: "2019-09-02", to: "2019-11-25", place: "College campus", people: [], count: 6, kind: "document",
    things: ["notes", "notebook", "document"], caption: "Handwritten notes in a college notebook.",
    source: render("notebook"),
    shots: Object.fromEntries(D.NOTEBOOKS.map((n, i) => [i + 1, { doc: { date: "", text: [n.title, ...n.lines] } }])) },

  // ---- 2020 -------------------------------------------------------------------------
  { id: "college-farewell-2020/group", event: E.farewell2020, from: "2020-03-06", hours: [16, 21], place: "College campus", people: ["Riya", "Kabir", "Ananya", "Rohan", "Neha"], peopleCount: [3, 5], count: 5, kind: "photo",
    things: ["group", "friends"], caption: "A group photo at the college farewell.",
    source: px("college farewell group photo", ["graduation friends group", "students group photo"], ["group"]) },
  { id: "college-farewell-2020/stage", event: E.farewell2020, from: "2020-03-06", hours: [16, 21], place: "College campus", people: [], count: 2, kind: "photo",
    things: ["stage", "performance"], caption: "A speech on stage at the farewell.",
    source: px("stage speech microphone", ["speaker on stage", "student speech stage"], ["stage"]) },
  { id: "college-farewell-2020/cake", event: E.farewell2020, from: "2020-03-06", hours: [18, 21], place: "College campus", people: [], count: 2, kind: "photo",
    things: ["cake", "dessert"], caption: "The farewell cake.",
    source: px("farewell cake", ["celebration cake", "cream cake"], ["cake"], ["logo", "text", "chocolate"]) },
  { id: "college-farewell-2020/selfie", event: E.farewell2020, from: "2020-03-06", hours: [16, 21], place: "College campus", people: ["Riya", "Kabir", "Ananya", "Neha"], peopleCount: [2, 3], count: 3, kind: "photo",
    things: ["selfie", "friends"], caption: "A farewell selfie with friends.",
    source: px("friends selfie smiling", ["young women selfie", "friends selfie outdoor"], ["selfie"]) },

  { id: "riya-bday-2020/cake", event: E.riyaBday2020, from: "2020-06-14", hours: [19, 21], place: "Parents' home", people: [], count: 2, kind: "photo",
    things: ["cake", "candles", "dessert"], caption: "A homemade birthday cake.",
    source: px("homemade birthday cake", ["homemade cake candles", "birthday cake home"], ["cake"]),
    shots: { 1: { things: ["cake", "chocolate", "candles", "dessert"] } } },
  { id: "riya-bday-2020/family", event: E.riyaBday2020, from: "2020-06-14", hours: [19, 21], place: "Parents' home", people: ["Mom", "Dad", "Meera", "Riya"], peopleCount: [2, 4], count: 2, kind: "photo",
    things: ["family", "home"], caption: "Family together at home for a birthday.",
    source: px("indian family celebration home", ["family celebration at home", "indian family together"], ["family"]) },

  { id: "lockdown-2020/food", event: null, from: "2020-04-01", to: "2020-12-20", hours: [12, 21], place: "Parents' home", people: [], count: 8, kind: "photo",
    things: ["food", "thali", "home"], caption: "A home-cooked meal.",
    source: px("indian home cooked food", ["indian thali", "dal rice roti"], ["food"]) },
  { id: "lockdown-2020/terrace", event: null, from: "2020-04-01", to: "2020-12-20", hours: [18, 19], place: "Parents' home", people: [], count: 5, kind: "photo",
    things: ["sunset", "terrace", "sky"], caption: "The sky from the terrace at sunset.",
    source: px("rooftop sunset city", ["terrace sunset", "sunset over rooftops"], ["sunset"]) },
  { id: "lockdown-2020/family", event: null, from: "2020-04-01", to: "2020-12-20", place: "Parents' home", people: ["Mom", "Dad", "Riya"], peopleCount: [2, 3], count: 4, kind: "photo",
    things: ["family", "home"], caption: "Family time at home.",
    source: px("indian family home", ["family at home living room", "parents daughter home"], ["family"]) },
  { id: "lockdown-2020/plants", event: null, from: "2020-04-01", to: "2020-12-20", place: "Parents' home", people: [], count: 3, kind: "photo",
    things: ["plant", "balcony", "flowers"], caption: "Potted plants on the balcony.",
    source: px("potted plants balcony", ["balcony garden", "flower pots"], ["plant"]) },

  // Aarav's birthdays: 3 cakes + 1 decor + 2 family each year (spec App. A).
  ...[2020, 2021, 2022, 2023, 2024].flatMap((year): ShotGroup[] => [
    {
      id: `aarav-bday-${year}/cake`, event: aaravBday(year), from: `${year}-10-18`, hours: [18, 19], place: "Meera's home", people: [], count: 3, kind: "photo",
      things: ["cake", "chocolate", "candles", "dessert"], caption: "A chocolate birthday cake.",
      source: year === 2020
        ? px("child blowing candles chocolate cake", ["kid birthday candles cake", "boy blowing birthday candles"], ["cake", "candles", "child"])
        : px("kids birthday cake", ["chocolate birthday cake", "birthday cake candles"], ["cake"]),
      shots: {
        // 01: the child blowing the candles (the T1 target in 2020), tagged Aarav.
        1: { people: ["Aarav"], things: ["cake", "chocolate", "candles", "child"], caption: "A child blowing out candles on a chocolate cake.",
             ...(year === 2020 ? { takenAt: "2020-10-18T18:30:00+05:30" } : {}) },
        // 02: a chocolate close-up. 03: a non-chocolate close-up (no people: tagging rule).
        2: year === 2020 ? { takenAt: "2020-10-18T18:40:00+05:30" } : {},
        3: { things: ["cake", "candles", "dessert"], caption: "A birthday cake.",
             ...(year === 2020 ? { takenAt: "2020-10-18T18:45:00+05:30" } : {}) },
      },
      ...(year === 2020 ? { target: { index: 1, taskId: "T1" } } : {}),
    },
    { id: `aarav-bday-${year}/decor`, event: aaravBday(year), from: `${year}-10-18`, hours: [16, 18], place: "Meera's home", people: [], count: 1, kind: "photo",
      things: ["balloons", "decoration"], caption: "Balloons and decorations for a kid's birthday.",
      source: px("kids birthday decoration balloons", ["birthday balloons room", "party balloons decoration"], ["balloons"]) },
    { id: `aarav-bday-${year}/family`, event: aaravBday(year), from: `${year}-10-18`, hours: [17, 20], place: "Meera's home", people: AARAV_FAMILY, peopleCount: [2, 4], count: 2, kind: "photo",
      things: ["family", "child", "home"], caption: "Family at a kid's birthday party.",
      source: px("family birthday party indian", ["kids birthday party family", "family celebration child"], ["family", "child"]) },
  ]),

  // ---- 2021: Bengaluru ----------------------------------------------------------------
  { id: "move-blr-2021/flat", event: E.moveBlr, from: "2021-03-10", to: "2021-03-20", place: "Koramangala flat", people: [], count: 6, kind: "photo",
    things: ["boxes", "room"], caption: "Moving boxes in a new flat.",
    source: px("moving boxes apartment", ["empty apartment room", "cardboard boxes room"], ["boxes"]),
    shots: { 5: { things: ["balcony", "city", "sky"], caption: "The view from a new balcony." }, 6: { things: ["room"], caption: "An empty room in a new flat." } } },

  ...[2021, 2022, 2023, 2024].flatMap((year): ShotGroup[] => {
    const place = { 2021: "Café, Indiranagar", 2022: "Koramangala flat", 2023: "Café, Indiranagar", 2024: "HSR flat" }[year]!;
    return [
      { id: `riya-bday-${year}/cake`, event: riyaBday(year), from: `${year}-06-14`, hours: [19, 22], place, people: [], count: 2, kind: "photo",
        things: ["cake", "chocolate", "candles", "dessert"], caption: "A chocolate birthday cake.",
        source: px("chocolate birthday cake cafe", ["chocolate cake candles", "chocolate cake celebration"], ["cake", "chocolate"]) },
      { id: `riya-bday-${year}/friends`, event: riyaBday(year), from: `${year}-06-14`, hours: [19, 22], place, people: ["Riya", "Kabir", "Ananya", "Neha", "Sana", "Arjun"], peopleCount: [2, 4], count: 2, kind: "photo",
        things: ["friends", "group"], caption: "Friends at a birthday dinner.",
        source: px("friends birthday dinner", ["friends celebrating restaurant", "birthday party friends"], ["friends"]) },
    ];
  }),

  ...([
    [E.kabirBday, "Café, Indiranagar", ["Kabir", "Ananya", "Riya"]],
    [E.ananyaBday, "Koramangala flat", ["Ananya", "Kabir", "Riya"]],
    [E.nehaBday, "Café, Indiranagar", ["Neha", "Sana", "Riya"]],
    [E.sanaBday, "Office", ["Sana", "Arjun", "Riya"]],
  ] as [EventDef, string, Person[]][]).flatMap(([event, place, people]): ShotGroup[] => [
    { id: `${event.id}/cake`, event, from: event.start, hours: [18, 21], place, people: [], count: 2, kind: "photo",
      things: ["cake", "chocolate", "candles", "dessert"], caption: "A chocolate birthday cake.",
      source: px("chocolate birthday cake", ["chocolate cake slice", "chocolate cake candles"], ["cake", "chocolate"]) },
    { id: `${event.id}/group`, event, from: event.start, hours: [18, 21], place, people, peopleCount: [2, 3], count: 1, kind: "photo",
      things: ["friends", "group"], caption: "Friends celebrating a birthday.",
      source: px("friends celebrating birthday", ["group of friends party", "friends cheers"], ["friends"]) },
  ]),

  // Goa, 16–21 Dec 2021.
  { id: "goa-2021/beach", event: E.goa, from: "2021-12-16", to: "2021-12-21", hours: [8, 16], place: ["Baga Beach", "Anjuna Beach"], people: ["Riya", "Kabir", "Ananya", "Neha"], peopleCount: [0, 2], count: 10, kind: "photo",
    things: ["beach", "sea", "sand"], caption: "A day on a Goa beach.",
    source: px("goa beach", ["tropical beach sand sea", "beach waves day"], ["beach", "sea"]) },
  { id: "goa-2021/sunset", event: E.goa, from: "2021-12-16", to: "2021-12-21", hours: [17, 18], place: ["Baga Beach", "Anjuna Beach"], people: [], count: 6, kind: "photo",
    things: ["beach", "sunset", "sea"], caption: "Sunset over the sea with silhouettes on the beach.",
    source: px("beach sunset silhouettes", ["sunset sea silhouette people", "beach sunset"], ["beach", "sunset", "sea"]),
    shots: { 3: { takenAt: "2021-12-18T18:05:00+05:30", place: "Baga Beach", people: [] } },
    target: { index: 3, taskId: "T2" } },
  { id: "goa-2021/cafe", event: E.goa, from: "2021-12-16", to: "2021-12-21", hours: [9, 15], place: "Assagao café", people: [], count: 6, kind: "photo",
    things: ["cafe", "food", "coffee"], caption: "Food and coffee at a café in Goa.",
    source: px("cafe food breakfast", ["cafe table food coffee", "brunch cafe"], ["food"]) },
  { id: "goa-2021/friends", event: E.goa, from: "2021-12-16", to: "2021-12-21", hours: [10, 17], place: ["Baga Beach", "Anjuna Beach"], people: ["Riya", "Kabir", "Ananya", "Neha"], peopleCount: [2, 4], count: 5, kind: "photo",
    things: ["friends", "group", "beach"], caption: "Friends together on the beach in Goa.",
    source: px("friends beach", ["group of friends beach", "friends walking beach"], ["friends", "beach"]) },
  { id: "goa-2021/market", event: E.goa, from: "2021-12-16", to: "2021-12-21", hours: [20, 22], place: "Anjuna Beach", people: [], count: 3, kind: "photo",
    things: ["market", "night", "lights"], caption: "A night market with lights.",
    source: px("night market lights", ["night bazaar", "market stalls night"], ["market", "night"]) },

  // ---- 2022 -------------------------------------------------------------------------
  { id: "prescriptions/dental-2022", singleton: true, event: null, from: "2022-03-09", hours: [11, 12], place: "Koramangala flat", people: [], count: 1, kind: "document",
    things: ["prescription", "medicine", "document"], caption: "A dental prescription.", source: render("prescription_smile"),
    shots: { 1: { doc: D.prescriptionSmile } } },

  { id: "pune-visit-2022/rain", event: E.puneVisit, from: "2022-07-15", to: "2022-07-17", place: "FC Road", people: ["Kabir", "Riya"], peopleCount: [0, 1], count: 5, kind: "photo",
    things: ["rain", "street", "umbrella"], caption: "Monsoon rain on a Pune street.",
    source: px("monsoon rain street", ["rain umbrella street", "heavy rain road"], ["rain"]) },
  { id: "pune-visit-2022/street", event: E.puneVisit, from: "2022-07-15", to: "2022-07-17", place: "FC Road", people: [], count: 3, kind: "photo",
    things: ["street", "city"], caption: "A busy street in Pune.",
    source: px("busy indian street", ["city street shops india", "street market city"], ["street"]) },

  ...([
    [E.diwali2022, "2022-10-22", "2022-10-25"],
    [E.diwali2023, "2023-11-11", "2023-11-13"],
    [E.diwali2024, "2024-10-30", "2024-11-01"],
  ] as [EventDef, string, string][]).flatMap(([event, from, to]): ShotGroup[] => [
    { id: `${event.id}/rangoli`, event, from, to, hours: [10, 18], place: "Parents' home", people: [], count: 2, kind: "photo",
      things: ["rangoli", "flowers"], caption: "A colourful rangoli for Diwali.",
      source: px("rangoli diwali", ["rangoli design colorful", "rangoli flowers"], ["rangoli"]) },
    { id: `${event.id}/diya`, event, from, to, hours: [18, 22], place: "Parents' home", people: [], count: 2, kind: "photo",
      things: ["diya", "lights", "night"], caption: "Diyas lit for Diwali.",
      source: px("diya lamps diwali", ["oil lamps diwali", "diwali lights diya"], ["diya"]) },
    { id: `${event.id}/family`, event, from, to, hours: [18, 22], place: "Parents' home", people: FAMILY, peopleCount: [2, 4], count: 2, kind: "photo",
      things: ["family", "home", "lights"], caption: "Family together for Diwali.",
      source: px("indian family diwali", ["family festival lights", "family celebration festival india"], ["family"]) },
    { id: `${event.id}/sweets`, event, from, to, hours: [12, 20], place: "Parents' home", people: [], count: 1, kind: "photo",
      things: ["sweets", "food"], caption: "A plate of Diwali sweets.",
      source: px("indian sweets mithai", ["mithai plate", "laddoo sweets"], ["sweets"]) },
  ]),

  { id: "jaipur-2022/hawa-mahal", event: null, from: "2022-10-26", hours: [9, 12], place: "Hawa Mahal", people: ["Meera", "Aarav"], count: 2, kind: "photo",
    things: ["palace", "monument", "city"], caption: "The pink façade of Hawa Mahal with its many small windows.",
    source: px("hawa mahal jaipur", ["hawa mahal facade", "jaipur pink palace"], ["palace"]),
    shots: { 1: { takenAt: "2022-10-26T10:15:00+05:30", people: [] }, 2: { people: ["Meera", "Aarav"], things: ["palace", "monument", "family"] } },
    target: { index: 1, taskId: "P0" } },
  { id: "jaipur-2022/amer-fort", event: null, from: "2022-10-26", hours: [13, 16], place: "Amer Fort", people: [], count: 1, kind: "photo",
    things: ["fort", "monument"], caption: "Amer Fort on the hill.",
    source: px("amer fort jaipur", ["jaipur fort", "rajasthan fort"], ["fort"]) },

  // Manali, 18–23 Nov 2022. No snow photo in December (T6).
  { id: "manali-2022/snow", event: E.manali, from: "2022-11-18", to: "2022-11-23", hours: [10, 15], place: "Solang Valley", people: ["Ananya", "Kabir", "Riya"], peopleCount: [1, 3], count: 10, kind: "photo",
    things: ["snow", "mountain", "friends"], caption: "Friends playing in the snow in the mountains.",
    source: px("friends snow mountains", ["people playing snow", "snowball fight"], ["snow", "mountain"]),
    shots: { 4: { takenAt: "2022-11-20T12:40:00+05:30", people: ["Ananya", "Kabir"], caption: "Friends in a snowball fight in the mountains." } },
    target: { index: 4, taskId: "T6" } },
  { id: "manali-2022/mountains", event: E.manali, from: "2022-11-18", to: "2022-11-23", place: ["Solang Valley", "Old Manali"], people: [], count: 5, kind: "photo",
    things: ["mountain", "sky", "tree"], caption: "Mountains around Manali.",
    source: px("himalaya mountains", ["mountain valley pine trees", "manali mountains"], ["mountain"]) },
  { id: "manali-2022/cafe", event: E.manali, from: "2022-11-18", to: "2022-11-23", hours: [9, 20], place: "Old Manali", people: [], count: 3, kind: "photo",
    things: ["cafe", "coffee", "food"], caption: "A cosy café in the mountains.",
    source: px("mountain cafe", ["cozy cafe coffee", "wooden cafe interior"], ["cafe"]) },
  { id: "manali-2022/friends", event: E.manali, from: "2022-11-18", to: "2022-11-23", place: "Old Manali", people: ["Ananya", "Kabir", "Riya"], peopleCount: [2, 3], count: 2, kind: "photo",
    things: ["friends", "group"], caption: "Friends in winter jackets.",
    source: px("friends winter jackets", ["friends winter mountains", "group winter clothes"], ["friends"]) },

  // ---- 2023 -------------------------------------------------------------------------
  // Rohan's wedding at Sunder Bagh lawns: Haldi 10 Feb, Sangeet 11 Feb, Pheras 12 Feb.
  { id: "rohan-wedding-2023/haldi", shotName: "dance", event: E.rohanWedding, subEvent: "Haldi", from: "2023-02-10", hours: [11, 14], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi", "Kabir", "Ananya", "Riya"], peopleCount: [2, 4], count: 4, kind: "photo",
    things: ["dance", "haldi", "yellow", "group"], caption: "A group dance in yellow at the haldi.",
    source: px("haldi ceremony dance", ["haldi dance yellow", "indian wedding haldi friends dancing"], ["haldi", "yellow"]),
    shots: { 2: { takenAt: "2023-02-10T12:20:00+05:30", people: ["Rohan", "Kabir", "Ananya"] } },
    target: { index: 2, taskId: "T5" } },
  { id: "rohan-wedding-2023/haldi", shotName: "ritual", event: E.rohanWedding, subEvent: "Haldi", from: "2023-02-10", hours: [9, 12], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi"], peopleCount: [1, 2], count: 6, kind: "photo",
    things: ["haldi", "yellow", "flowers"], caption: "Turmeric paste and marigolds at the haldi.",
    source: px("haldi ceremony", ["haldi turmeric ceremony", "haldi rituals"], ["haldi"]) },
  { id: "rohan-wedding-2023/haldi", shotName: "group", event: E.rohanWedding, subEvent: "Haldi", from: "2023-02-10", hours: [12, 15], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi", "Kabir", "Ananya", "Riya"], peopleCount: [3, 5], count: 4, kind: "photo",
    things: ["group", "haldi", "yellow"], caption: "Friends in yellow at the haldi.",
    source: px("haldi friends yellow", ["friends yellow outfits wedding", "haldi group photo"], ["yellow"]) },
  { id: "rohan-wedding-2023/sangeet", shotName: "dance", event: E.rohanWedding, subEvent: "Sangeet", from: "2023-02-11", hours: [19, 22], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi", "Kabir", "Ananya", "Riya"], peopleCount: [2, 4], count: 6, kind: "photo",
    things: ["dance", "stage lights", "group", "night"], caption: "A group dance under stage lights at the sangeet.",
    source: px("sangeet dance", ["indian wedding dance night", "wedding sangeet performance"], ["dance"]) },
  { id: "rohan-wedding-2023/sangeet", shotName: "stage", event: E.rohanWedding, subEvent: "Sangeet", from: "2023-02-11", hours: [19, 22], place: "Sunder Bagh lawns", people: [], count: 4, kind: "photo",
    things: ["stage", "stage lights", "lights", "night"], caption: "The lit-up stage at the sangeet.",
    source: px("indian wedding stage lights", ["wedding stage decoration lights", "stage lights night event"], ["stage lights"]) },
  { id: "rohan-wedding-2023/sangeet", shotName: "group", event: E.rohanWedding, subEvent: "Sangeet", from: "2023-02-11", hours: [19, 22], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi", "Kabir", "Ananya", "Riya"], peopleCount: [3, 5], count: 6, kind: "photo",
    things: ["group", "friends", "night"], caption: "Friends dressed up for the sangeet.",
    source: px("indian wedding guests group", ["friends traditional outfits night", "wedding guests group photo"], ["group"]) },
  { id: "rohan-wedding-2023/pheras", shotName: "mandap", event: E.rohanWedding, subEvent: "Pheras", from: "2023-02-12", hours: [18, 22], place: "Sunder Bagh lawns", people: [], count: 4, kind: "photo",
    things: ["mandap", "flowers", "garland"], caption: "The flower-decked mandap.",
    source: px("indian wedding mandap", ["wedding mandap flowers", "hindu wedding mandap"], ["mandap"]) },
  { id: "rohan-wedding-2023/pheras", shotName: "couple", event: E.rohanWedding, subEvent: "Pheras", from: "2023-02-12", hours: [19, 22], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi"], peopleCount: [2, 2], count: 3, kind: "photo",
    things: ["couple", "garland"], caption: "The couple with garlands at the wedding.",
    source: px("indian wedding couple", ["bride groom garland", "indian bride groom"], ["couple"]) },
  { id: "rohan-wedding-2023/pheras", shotName: "group", event: E.rohanWedding, subEvent: "Pheras", from: "2023-02-12", hours: [19, 22], place: "Sunder Bagh lawns", people: ["Rohan", "Tanvi", "Kabir", "Ananya", "Riya"], peopleCount: [3, 5], count: 3, kind: "photo",
    things: ["group", "family"], caption: "A group photo with the couple.",
    source: px("wedding group photo india", ["wedding guests with couple", "family wedding photo"], ["group"]) },

  { id: "bills/ac-service-2023", singleton: true, event: null, from: "2023-03-14", hours: [15, 16], place: "Koramangala flat", people: [], count: 1, kind: "document",
    things: ["bill", "receipt", "ac repair", "document"], caption: "An AC service bill.", source: render("bill_breezecool"),
    shots: { 1: { doc: D.billBreezeCool } } },

  { id: "move-hsr-2023/flat", event: E.moveHsr, from: "2023-08-05", to: "2023-08-12", place: "HSR flat", people: [], count: 6, kind: "photo",
    things: ["boxes", "room"], caption: "Boxes and a new room after moving flat.",
    source: px("moving boxes", ["new apartment room", "unpacking boxes"], ["boxes"]) },

  { id: "fever-2023/prescription", singleton: true, event: null, from: "2023-08-22", place: "HSR flat", people: [], count: 1, kind: "document",
    things: ["prescription", "medicine", "document"], caption: "A doctor's prescription for fever.", source: render("prescription_mehra"),
    shots: { 1: { doc: D.prescriptionMehra, takenAt: "2023-08-22T13:10:00+05:30" } },
    target: { index: 1, taskId: "C1" } },
  { id: "fever-2023/medicine", event: null, from: "2023-08-22", to: "2023-08-24", place: "HSR flat", people: [], count: 2, kind: "photo",
    things: ["medicine"], caption: "Strips of medicine tablets.",
    source: px("medicine tablets strip", ["pills blister pack", "tablets medicine"], ["medicine"]) },
  { id: "fever-2023/thermometer", event: null, from: "2023-08-23", place: "HSR flat", people: [], count: 1, kind: "photo",
    things: ["thermometer"], caption: "A digital thermometer.",
    source: px("digital thermometer", ["thermometer temperature", "medical thermometer"], ["thermometer"]) },

  { id: "gokarna-2023/beach", event: E.gokarna, from: "2023-10-13", to: "2023-10-16", hours: [8, 16], place: ["Om Beach", "Kudle Beach"], people: ["Neha", "Sana", "Riya"], peopleCount: [0, 2], count: 10, kind: "photo",
    things: ["beach", "sea", "sand"], caption: "A beach in Gokarna.",
    source: px("gokarna beach", ["beach cliffs sea", "quiet beach india"], ["beach"]) },
  { id: "gokarna-2023/sunset", event: E.gokarna, from: "2023-10-13", to: "2023-10-16", hours: [17, 18], place: ["Om Beach", "Kudle Beach"], people: [], count: 4, kind: "photo",
    things: ["beach", "sunset", "sea"], caption: "Sunset over the sea from the cliffs.",
    source: px("sunset beach cliffs", ["sunset sea rocks", "beach sunset"], ["sunset", "sea"]) },
  { id: "gokarna-2023/friends", event: E.gokarna, from: "2023-10-13", to: "2023-10-16", place: ["Om Beach", "Kudle Beach"], people: ["Neha", "Sana", "Riya"], peopleCount: [2, 3], count: 4, kind: "photo",
    things: ["friends", "group", "beach"], caption: "Friends on the beach in Gokarna.",
    source: px("friends beach trip", ["women friends beach", "friends on beach"], ["friends"]) },

  // ---- 2024–2025 ----------------------------------------------------------------------
  { id: "prescriptions/skin-2024", singleton: true, event: null, from: "2024-01-18", hours: [17, 18], place: "HSR flat", people: [], count: 1, kind: "document",
    things: ["prescription", "medicine", "document"], caption: "A skin clinic prescription.", source: render("prescription_rao"),
    shots: { 1: { doc: D.prescriptionRao } } },

  // Sprint planning: 9 sessions × 3 boards; boards 10:00 / 10:20 / 10:40 so order within a session is fixed.
  ...D.SPRINT_SESSIONS.map((session): ShotGroup => {
    const event = sprint(session.date);
    const key = session.date.slice(0, 7);
    return {
      id: `sprint-${key}/board`, event, from: session.date, place: "Office", people: [], count: 3, kind: "photo",
      things: ["whiteboard", "notes", "sticky notes", "office"], caption: "A whiteboard from a planning meeting.",
      source: render("whiteboard"),
      shots: Object.fromEntries(session.titles.map((title, i) => [i + 1, {
        doc: { date: session.date, text: D.boardText(session.date, title) },
        takenAt: `${session.date}T10:${String(i * 20).padStart(2, "0")}:00+05:30`,
      }])),
      ...(key === "2024-01" ? { target: { index: 2, taskId: "T4" } } : {}),
    };
  }),

  { id: "bills/ac-repair-2024", singleton: true, event: null, from: "2024-02-12", place: "HSR flat", people: [], count: 1, kind: "document",
    things: ["bill", "receipt", "ac repair", "document"], caption: "An AC repair bill.", source: render("bill_coolair"),
    shots: { 1: { doc: D.billCoolAir, takenAt: "2024-02-12T16:20:00+05:30" } },
    target: { index: 1, taskId: "T3" } },

  { id: "arjun-farewell-2024/cake", event: E.arjunFarewell, from: "2024-07-26", hours: [16, 18], place: "Office", people: [], count: 2, kind: "photo",
    things: ["cake", "dessert"], caption: "The farewell cake at the office.",
    source: px("office farewell cake", ["celebration cake office", "farewell cake"], ["cake"]),
    shots: { 1: { things: ["cake", "chocolate", "dessert"], caption: "A chocolate farewell cake at the office." } } },
  { id: "arjun-farewell-2024/group", event: E.arjunFarewell, from: "2024-07-26", hours: [16, 19], place: "Office", people: ["Arjun", "Sana", "Riya"], peopleCount: [2, 3], count: 4, kind: "photo",
    things: ["group", "office"], caption: "A team photo at the office.",
    source: px("office team photo", ["colleagues group photo office", "team celebration office"], ["group"]) },
  { id: "arjun-farewell-2024/card", event: E.arjunFarewell, from: "2024-07-26", hours: [16, 18], place: "Office", people: [], count: 2, kind: "photo",
    things: ["card", "gift"], caption: "A farewell card and gift.",
    source: px("farewell card gift", ["greeting card gift", "goodbye card"], ["card"]) },

  { id: "kavya-wedding-2024/haldi", event: E.kavyaWedding, subEvent: "Haldi", from: "2024-12-06", hours: [10, 13], place: "Parents' home", people: ["Kavya", "Mom", "Meera", "Riya"], peopleCount: [2, 3], count: 5, kind: "photo",
    things: ["haldi", "yellow", "flowers"], caption: "Turmeric and marigolds at the haldi.",
    source: px("haldi ceremony bride", ["haldi yellow flowers", "haldi rituals family"], ["haldi"]),
    shots: { 1: { things: ["dance", "haldi", "yellow", "group"], caption: "Dancing in yellow at the haldi." }, 2: { things: ["dance", "haldi", "yellow", "group"], caption: "Dancing in yellow at the haldi." } } },
  { id: "kavya-wedding-2024/sangeet", event: E.kavyaWedding, subEvent: "Sangeet", from: "2024-12-06", hours: [19, 22], place: "Parents' home", people: ["Kavya", "Mom", "Meera", "Riya"], peopleCount: [2, 3], count: 5, kind: "photo",
    things: ["group", "lights", "night"], caption: "Family dressed up for the sangeet.",
    source: px("indian wedding family night", ["family sangeet night", "wedding night lights family"], ["group"]),
    shots: Object.fromEntries([1, 2, 3].map((i) => [i, { things: ["dance", "stage lights", "group", "night"] as Thing[], caption: "Dancing under the lights at the sangeet." }])) },
  { id: "kavya-wedding-2024/pheras", event: E.kavyaWedding, subEvent: "Pheras", from: "2024-12-07", hours: [18, 22], place: "Parents' home", people: ["Kavya"], peopleCount: [0, 1], count: 2, kind: "photo",
    things: ["mandap", "flowers", "garland"], caption: "The mandap decorated with flowers.",
    source: px("wedding mandap flowers", ["mandap decoration", "hindu wedding fire ceremony"], ["mandap"]) },

  { id: "pondy-2024/beach", event: E.pondy, from: "2024-12-20", to: "2024-12-23", hours: [8, 16], place: "Promenade Beach", people: ["Kabir", "Neha", "Riya"], peopleCount: [0, 2], count: 8, kind: "photo",
    things: ["beach", "sea"], caption: "The rocky shore of Promenade Beach.",
    source: px("pondicherry beach", ["rocky beach promenade", "sea promenade"], ["beach", "sea"]) },
  { id: "pondy-2024/sunset", event: E.pondy, from: "2024-12-20", to: "2024-12-23", hours: [17, 18], place: "Promenade Beach", people: [], count: 4, kind: "photo",
    things: ["beach", "sunset", "sea"], caption: "Sunset over the sea by the promenade.",
    source: px("sunset sea promenade", ["sea sunset rocks", "sunset ocean"], ["sunset", "sea"]) },
  { id: "pondy-2024/street", event: E.pondy, from: "2024-12-20", to: "2024-12-23", place: "White Town", people: [], count: 4, kind: "photo",
    things: ["street", "city"], caption: "A street of yellow colonial houses.",
    source: px("colonial street yellow houses", ["french colonial street", "yellow house street"], ["street"]) },

  { id: "holi-2025/colours", event: E.holi, from: "2025-03-14", hours: [10, 14], place: "HSR flat", people: ["Sana", "Arjun", "Riya"], peopleCount: [1, 3], count: 8, kind: "photo",
    things: ["holi colors", "friends", "group"], caption: "Friends covered in Holi colours.",
    source: px("holi colors friends", ["holi festival colours", "holi powder people"], ["holi colors"]) },

  // ---- Documents and screenshots spread over the years (App. A, App. B) ----------------
  { id: "bills/citypower", event: null, from: "2024-01-06", place: "flat", people: [], count: 12, kind: "document",
    things: ["bill", "electricity", "document"], caption: "An electricity bill.", source: render("bill_citypower"), shots: docShots(D.billsCityPower) },
  { id: "bills/freshmart", event: null, from: "2023-05-20", place: "flat", people: [], count: 7, kind: "document",
    things: ["bill", "receipt", "document"], caption: "A grocery bill.", source: render("bill_freshmart"), shots: docShots(D.billsFreshMart) },
  { id: "bills/restaurant", event: null, from: "2023-02-18", place: "flat", people: [], count: 5, kind: "document",
    things: ["bill", "receipt", "restaurant", "document"], caption: "A restaurant bill.", source: render("bill_restaurant"), shots: docShots(D.billsRestaurant) },
  { id: "bills/phonehub", singleton: true, event: null, from: "2024-09-02", place: "flat", people: [], count: 1, kind: "document",
    things: ["bill", "receipt", "document"], caption: "A phone accessories bill.", source: render("bill_phonehub"), shots: docShots([D.billPhoneHub]) },
  { id: "bills/pharmacy", event: null, from: "2023-08-23", place: "flat", people: [], count: 3, kind: "document",
    things: ["bill", "receipt", "medicine", "document"], caption: "A pharmacy bill.", source: render("bill_sharma"), shots: docShots(D.billsSharma) },
  { id: "lists/handwritten", event: null, from: "2021-12-14", place: "flat", people: [], count: 4, kind: "document",
    things: ["notes", "list", "document"], caption: "A handwritten list.", source: render("list"), shots: docShots(D.LISTS) },

  { id: "screenshots/payquick", event: null, from: "2021-04-18", place: null, people: [], count: 10, kind: "screenshot",
    things: ["screenshot", "payment"], caption: "A payment app screenshot.", source: render("ss_payquick"), shots: docShots(D.SCREENSHOTS_PAYQUICK) },
  { id: "screenshots/chatbox", event: null, from: "2021-06-12", place: null, people: [], count: 8, kind: "screenshot",
    things: ["screenshot", "chat"], caption: "A chat app screenshot.", source: render("ss_chatbox"), shots: docShots(D.SCREENSHOTS_CHATBOX) },
  { id: "screenshots/ticket", event: null, from: "2021-12-16", place: null, people: [], count: 4, kind: "screenshot",
    things: ["screenshot", "ticket"], caption: "A travel e-ticket screenshot.", source: render("ss_ticket"), shots: docShots(D.SCREENSHOTS_TICKET) },
  { id: "screenshots/weather", event: null, from: "2022-11-20", place: null, people: [], count: 2, kind: "screenshot",
    things: ["screenshot", "weather"], caption: "A weather app screenshot.", source: render("ss_weather"), shots: docShots(D.SCREENSHOTS_WEATHER) },

  // ---- Everyday life in Bengaluru, Mar 2021 – Jun 2025 ---------------------------------
  { id: "everyday/food", event: null, from: "2021-04-01", to: "2025-06-20", hours: [12, 22], place: ["Café, Indiranagar", "flat"], people: [], count: 15, kind: "photo",
    things: ["food", "restaurant"], caption: "A plate of food at a restaurant.",
    source: px("indian food restaurant", ["restaurant meal plate", "biryani plate"], ["food"]) },
  { id: "everyday/selfie", event: null, from: "2021-04-01", to: "2025-06-20", place: ["Cubbon Park", "Office", "flat", "Café, Indiranagar"], people: ["Riya"], peopleCount: [1, 1], count: 10, kind: "photo",
    things: ["selfie", "portrait"], caption: "A selfie.",
    source: px("young woman selfie", ["woman selfie smiling", "girl selfie outdoor"], ["selfie"]) },
  { id: "everyday/office", event: null, from: "2021-04-01", to: "2025-06-20", hours: [10, 18], place: "Office", people: [], count: 3, kind: "photo",
    things: ["office", "desk", "laptop"], caption: "A desk with a laptop at the office.",
    source: px("office desk laptop", ["workspace laptop desk", "office workstation"], ["laptop", "desk"]) },
  { id: "everyday/team-lunch", event: null, from: "2021-04-01", to: "2025-06-20", hours: [13, 14], place: "Office", people: ["Arjun", "Sana", "Riya"], peopleCount: [2, 3], count: 3, kind: "photo",
    things: ["group", "food", "office"], caption: "Team lunch with colleagues.",
    source: px("team lunch", ["colleagues eating lunch", "office lunch group"], ["group", "food"]) },
  { id: "everyday/cubbon", event: null, from: "2021-04-01", to: "2025-06-20", hours: [7, 10], place: "Cubbon Park", people: [], count: 6, kind: "photo",
    things: ["park", "tree"], caption: "Trees in the park in the morning.",
    source: px("park trees morning", ["green park path", "city park trees"], ["park", "tree"]) },
  { id: "everyday/flat-sunset", event: null, from: "2021-04-01", to: "2025-06-20", hours: [18, 19], place: "flat", people: [], count: 8, kind: "photo",
    things: ["sunset", "sky", "balcony", "city"], caption: "The city at sunset from the balcony.",
    source: px("city sunset balcony", ["city skyline sunset", "sunset from balcony"], ["sunset", "city"]) },
  { id: "everyday/dessert", event: null, from: "2023-01-15", to: "2025-06-15", hours: [15, 21], place: "Café, Indiranagar", people: [], count: 6, kind: "photo",
    things: ["dessert", "cafe"], caption: "A pastry at a café.",
    source: px("pastry cafe dessert", ["cafe dessert plate", "croissant pastry"], ["dessert"]),
    // Four of the six are chocolate cake slices (spec App. A): part of the cake cluster (§6.5).
    shots: Object.fromEntries([1, 2, 3, 4].map((i) => [i, { things: ["cake", "chocolate", "dessert", "cafe"] as Thing[], caption: "A slice of chocolate cake at a café." }])) },
];

/** "goa-2021/sunset" + 3 → "goa-2021/sunset/03"; shot names and singletons as the spec's ids need. */
export function shotIdOf(group: ShotGroup, index: number): string {
  const pad2 = (n: number) => String(n).padStart(2, "0");
  if (group.singleton) return group.id;
  return group.shotName ? `${group.id}/${group.shotName}-${pad2(index)}` : `${group.id}/${pad2(index)}`;
}

/** Target facts from spec §6.6, asserted by validate-library (not by this file). */
export const TARGET_FACTS: Record<string, { shotId: string; takenAt: string; people?: string[]; place?: string; title?: string }> = {
  P0: { shotId: "jaipur-2022/hawa-mahal/01", takenAt: "2022-10-26T10:15:00+05:30", place: "Hawa Mahal", people: [] },
  T1: { shotId: "aarav-bday-2020/cake/01", takenAt: "2020-10-18T18:30:00+05:30", people: ["Aarav"] },
  T2: { shotId: "goa-2021/sunset/03", takenAt: "2021-12-18T18:05:00+05:30", place: "Baga Beach", people: [] },
  T3: { shotId: "bills/ac-repair-2024", takenAt: "2024-02-12T16:20:00+05:30", title: "CoolAir Services" },
  T4: { shotId: "sprint-2024-01/board/02", takenAt: "2024-01-15T10:20:00+05:30", title: "ROADMAP 2024" },
  T5: { shotId: "rohan-wedding-2023/haldi/dance-02", takenAt: "2023-02-10T12:20:00+05:30", people: ["Rohan", "Kabir", "Ananya"] },
  T6: { shotId: "manali-2022/snow/04", takenAt: "2022-11-20T12:40:00+05:30", place: "Solang Valley", people: ["Ananya", "Kabir"] },
  C1: { shotId: "fever-2023/prescription", takenAt: "2023-08-22T13:10:00+05:30" },
};
