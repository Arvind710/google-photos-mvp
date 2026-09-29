/**
 * Document and screenshot contents — spec Appendix B, as text lines.
 *
 * The engine only reads `text`, so the words are complete now; the images are
 * placeholders until render-docs (P5) draws them. Every business is fictional
 * (spec §6.7): no real brands, bank or UPI names, or ID formats.
 *
 * Hard rules checked by validate-library:
 * - "ROADMAP" appears only on the T4 target board.
 * - No line anywhere contains "sent", "forwarded" or "shared" (spec App. B.13,
 *   keeps the §16.1 test "the photo rohan sent me" deterministic).
 */
import { hashString, randInt, seededRandom, shuffled } from "../../lib/seeded";
import { MONTHS } from "../../lib/engine/lexicon";

export type Doc = { date: string; text: string[] };

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const longDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const rng = (key: string) => seededRandom(hashString(key));

// ---- Bills --------------------------------------------------------------------

/** B.1 — the T3 target. Lines verbatim. */
export const billCoolAir: Doc = {
  date: "2024-02-12",
  text: [
    "CoolAir Services",
    "AC Repair & Gas Refill",
    "Invoice No: CA-2024-0212",
    "Date: 12 Feb 2024",
    "Customer: Riya S.",
    "HSR Layout, Bengaluru",
    "Gas refill (1.5 T split AC) — ₹1,800",
    "Service charge — ₹650",
    "Total — ₹2,450",
    "Paid via PayQuick",
  ],
};

/** B.2 — the Mar 2023 look-alike. Lines verbatim. */
export const billBreezeCool: Doc = {
  date: "2023-03-14",
  text: [
    "Breeze Cool AC Service",
    "Date: 14 Mar 2023",
    "Koramangala, Bengaluru",
    "AC servicing — ₹799",
    "Filter cleaning — ₹300",
    "Total — ₹1,099",
  ],
};

/** B.3 — 12 electricity bills, on the months the spec lists. */
export const billsCityPower: Doc[] = [
  "2024-01", "2024-03", "2024-05", "2024-07", "2024-09", "2024-11",
  "2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
].map((ym) => {
  const r = rng(`citypower-${ym}`);
  const [y, m] = ym.split("-").map(Number);
  const units = randInt(r, 120, 260);
  const amount = Math.round(randInt(r, 900, 2400) / 10) * 10;
  return {
    date: `${ym}-06`,
    text: [
      "City Power Distribution",
      `Electricity bill — ${MONTHS[m - 1]} ${y}`,
      `Units used: ${units}`,
      `Amount due: ${rupees(amount)}`,
    ],
  };
});

const GROCERIES = [
  ["Basmati rice 5 kg", 640], ["Toor dal 1 kg", 165], ["Milk 1 L", 62], ["Paneer 200 g", 95],
  ["Tomatoes 1 kg", 48], ["Onions 2 kg", 70], ["Atta 5 kg", 285], ["Curd 400 g", 45],
  ["Bananas 1 dozen", 60], ["Green tea 100 g", 210], ["Eggs 12", 84], ["Coriander", 15],
  ["Olive oil 500 ml", 520], ["Oats 1 kg", 190], ["Detergent 1 kg", 230],
] as const;

/** B.4 — 7 grocery bills on the spec's months. */
export const billsFreshMart: Doc[] = [
  "2023-05-20", "2023-10-14", "2024-01-27", "2024-06-15", "2024-12-07", "2025-03-22", "2025-06-14",
].map((date) => {
  const r = rng(`freshmart-${date}`);
  const lines = shuffled(r, GROCERIES).slice(0, randInt(r, 5, 8));
  const total = lines.reduce((sum, [, price]) => sum + price, 0);
  return {
    date,
    text: ["FreshMart", ...lines.map(([item, price]) => `${item} — ${rupees(price)}`), `Total — ${rupees(total)}`],
  };
});

const DISHES = [
  ["Paneer tikka", 280], ["Dal makhani", 240], ["Butter naan", 60], ["Veg biryani", 260],
  ["Masala dosa", 140], ["Filter coffee", 70], ["Chole bhature", 190], ["Mango lassi", 110],
  ["Hakka noodles", 210], ["Gulab jamun", 90],
] as const;
const RESTAURANTS = ["Spice Route Kitchen", "Café Monsoon", "Tandoor Tales"];

/** B.5 — 5 restaurant bills, 2023–2025, rotating the three names. */
export const billsRestaurant: Doc[] = ["2023-02-18", "2023-09-09", "2024-04-13", "2024-10-19", "2025-05-10"].map(
  (date, i) => {
    const r = rng(`restaurant-${date}`);
    const lines = shuffled(r, DISHES).slice(0, randInt(r, 3, 5));
    const total = lines.reduce((sum, [, price]) => sum + price, 0);
    return {
      date,
      text: [RESTAURANTS[i % 3], ...lines.map(([dish, price]) => `${dish} — ${rupees(price)}`), `Total — ${rupees(total)}`],
    };
  },
);

/** B.6 — lines verbatim. */
export const billPhoneHub: Doc = {
  date: "2024-09-02",
  text: ["PhoneHub", "Screen guard — ₹499", "Back cover — ₹699", "Total — ₹1,198"],
};

const PHARMACY = [
  ["Paracetamol 650 mg (15)", 32], ["ORS sachets (5)", 110], ["Cetirizine 10 mg (10)", 28],
  ["Vitamin C tablets (20)", 95], ["Antiseptic cream 20 g", 78], ["Cough syrup 100 ml", 118],
] as const;

/** B.7 — 3 pharmacy bills on the spec's dates. */
export const billsSharma: Doc[] = ["2023-08-23", "2024-01-19", "2024-11-05"].map((date) => {
  const r = rng(`sharma-${date}`);
  const lines = shuffled(r, PHARMACY).slice(0, randInt(r, 2, 3));
  const total = lines.reduce((sum, [, price]) => sum + price, 0);
  return {
    date,
    text: ["Sharma Medicos", ...lines.map(([item, price]) => `${item} — ${rupees(price)}`), `Total — ${rupees(total)}`],
  };
});

// ---- Prescriptions (B.8) ---------------------------------------------------------

/** The C1 target. Lines verbatim. */
export const prescriptionMehra: Doc = {
  date: "2023-08-22",
  text: [
    "Dr. S. Mehra, MBBS — Family Clinic",
    "Date: 22 Aug 2023",
    "Patient: Riya S., 24",
    "Complaint: Fever, body ache",
    "Rx: Paracetamol 650 mg — 1 tab thrice daily × 3 days",
    "ORS as needed",
    "Review if fever persists",
  ],
};

export const prescriptionRao: Doc = {
  date: "2024-01-18",
  text: [
    "Dr. A. Rao — Skin Clinic",
    "Date: 18 Jan 2024",
    "Patient: Riya S., 25",
    "Rx: Moisturising cream — apply twice daily × 2 weeks",
  ],
};

export const prescriptionSmile: Doc = {
  date: "2022-03-09",
  text: [
    "Smile Dental Care",
    "Date: 9 Mar 2022",
    "Patient: Riya S., 23",
    "Rx: Chlorhexidine mouthwash — rinse twice daily × 7 days",
  ],
};

// ---- Whiteboards (B.10) ---------------------------------------------------------

/** Sessions and board titles, in the spec's table order. "ROADMAP" only on the T4 target. */
export const SPRINT_SESSIONS: { date: string; titles: [string, string, string] }[] = [
  { date: "2024-01-15", titles: ["SPRINT 12 GOALS", "ROADMAP 2024", "RISKS"] },
  { date: "2024-04-10", titles: ["SPRINT 18 GOALS", "RETRO", "BACKLOG"] },
  { date: "2024-07-08", titles: ["SPRINT 24 GOALS", "RETRO", "OKRs Q3"] },
  { date: "2024-09-16", titles: ["SPRINT 28 GOALS", "RETRO", "BUGS"] },
  { date: "2024-11-12", titles: ["SPRINT 32 GOALS", "RETRO", "Q1 PLAN"] },
  { date: "2025-01-13", titles: ["SPRINT 36 GOALS", "RETRO", "HIRING"] },
  { date: "2025-03-10", titles: ["SPRINT 40 GOALS", "RETRO", "BACKLOG"] },
  { date: "2025-05-12", titles: ["SPRINT 44 GOALS", "RETRO", "OKRs Q3"] },
  { date: "2025-06-23", titles: ["SPRINT 46 GOALS", "RETRO", "LAUNCH CHECKLIST"] },
];

const BOARD_LINES: Record<string, string[]> = {
  GOALS: ["Ship search filters", "Fix login timeout", "Payments A/B test", "Faster app start", "Onboarding copy", "Crash-free 99.5%"],
  RETRO: ["Went well: pairing", "Went well: demo day", "Improve: estimates", "Improve: code review time", "Action: fewer meetings", "Action: better tickets"],
  RISKS: ["Vendor API delays", "Two people on leave", "Unclear scope for Q1", "Design not final"],
  BACKLOG: ["Dark mode", "Export to CSV", "Bulk edit", "Push reminders", "Settings cleanup"],
  OKR: ["O1: Grow weekly users", "KR: +15% retention", "KR: NPS 45", "O2: Faster releases", "KR: weekly deploys"],
  BUGS: ["Checkout crash on iOS 17", "Wrong totals in report", "Slow list scroll", "Login loop on Android"],
  PLAN: ["Hire 2 engineers", "Payments v2", "Offline drafts", "Partner integrations"],
  HIRING: ["2 backend roles", "1 designer", "Interview loop v2", "Referral drive"],
  LAUNCH: ["Release notes", "Store screenshots", "Support FAQ", "Rollout 10% → 100%", "Monitor dashboards"],
};

function boardPool(title: string): string[] {
  if (title.includes("GOALS")) return BOARD_LINES.GOALS;
  if (title === "RETRO") return BOARD_LINES.RETRO;
  if (title === "RISKS") return BOARD_LINES.RISKS;
  if (title === "BACKLOG") return BOARD_LINES.BACKLOG;
  if (title.startsWith("OKRs")) return BOARD_LINES.OKR;
  if (title === "BUGS") return BOARD_LINES.BUGS;
  if (title === "Q1 PLAN") return BOARD_LINES.PLAN;
  if (title === "HIRING") return BOARD_LINES.HIRING;
  return BOARD_LINES.LAUNCH;
}

/** Text for one board: the title, then 3–6 bullet lines (the target's lines are the spec's). */
export function boardText(date: string, title: string): string[] {
  if (title === "ROADMAP 2024") {
    return ["ROADMAP 2024", "Q1 Search revamp", "Q2 Onboarding v2", "Q3 Payments", "Q4 Offline mode"];
  }
  const r = rng(`board-${date}-${title}`);
  return [title, ...shuffled(r, boardPool(title)).slice(0, randInt(r, 3, Math.min(6, boardPool(title).length)))];
}

// ---- Notebooks (B.11) and lists (B.12) ---------------------------------------------

export const NOTEBOOKS: { title: string; lines: string[] }[] = [
  { title: "Operating Systems — Unit 3", lines: ["Process scheduling", "Round robin vs SJF", "Deadlock: 4 conditions"] },
  { title: "DBMS: Normalisation", lines: ["1NF, 2NF, 3NF", "BCNF example", "Functional dependencies"] },
  { title: "Computer Networks — TCP/IP", lines: ["3-way handshake", "Sliding window", "Congestion control"] },
  { title: "Maths: Probability", lines: ["Bayes theorem", "Binomial distribution", "Expected value"] },
  { title: "Compiler Design notes", lines: ["Lexical analysis", "LL(1) parsing", "Syntax trees"] },
  { title: "Software Engineering — SDLC", lines: ["Waterfall vs Agile", "Requirements", "Testing levels"] },
];

export const LISTS: Doc[] = [
  { date: "2021-12-14", text: ["Packing list — Goa", "Sunscreen", "Swimwear", "Sunglasses", "Charger", "Flip-flops"] },
  { date: "2022-05-08", text: ["Groceries", "Rice", "Dal", "Milk", "Vegetables", "Bread"] },
  { date: "2023-11-19", text: ["To-do", "Pay electricity", "Call Mom", "Renew gym", "Book tickets"] },
  { date: "2024-12-01", text: ["Gift ideas", "Book for Meera", "Toy car for Aarav", "Scarf for Mom", "Watch strap for Dad"] },
];

// ---- Screenshots (B.13) --------------------------------------------------------------

const PAYEES = ["Green Leaf Café", "Auto fare", "Anand Stores", "Metro recharge", "Kabir", "Book Nook", "Fresh Juice Bar", "Gym monthly", "Ananya", "Flower Mart"];

export const SCREENSHOTS_PAYQUICK: Doc[] = [
  "2021-04-18", "2021-09-27", "2022-02-11", "2022-08-06", "2023-01-21",
  "2023-06-30", "2023-12-16", "2024-05-25", "2024-10-03", "2025-04-19",
].map((date, i) => {
  const r = rng(`payquick-${date}`);
  const amount = randInt(r, 40, 2400);
  return {
    date,
    text: ["PayQuick", "Payment successful", rupees(amount), `To: ${PAYEES[i]}`, longDate(date)],
  };
});

const CHATS: string[][] = [
  ["Dinner at 8?", "Sure, where?", "Spice Route?", "Done 👍"],
  ["Movie on Saturday?", "Which one?", "The new thriller", "I'm in", "Booking now"],
  ["Did you reach home?", "Yes, just now", "Good night!"],
  ["Call Mom when free", "Will do after work", "She made laddoos 😄"],
  ["Standup moved to 10:30", "Noted", "Thanks!"],
  ["Trip plan: Friday night bus?", "Friday works", "I'll book seats", "Perfect"],
  ["Happy birthday!! 🎂", "Thank you ❤️", "Party at 7?", "See you there"],
  ["Lunch tomorrow?", "Yes please", "12:30 at the usual place"],
];

export const SCREENSHOTS_CHATBOX: Doc[] = [
  "2021-06-12", "2021-11-02", "2022-04-23", "2022-10-15", "2023-03-04", "2023-09-23", "2024-06-14", "2025-02-08",
].map((date, i) => ({ date, text: ["ChatBox", ...CHATS[i]] }));

export const SCREENSHOTS_TICKET: Doc[] = [
  { date: "2021-12-16", text: ["SkyJet", "E-ticket", "BLR → GOI", "16 Dec 2021", "Passenger: Riya S."] },
  { date: "2022-11-18", text: ["SkyJet", "E-ticket", "DEL → KUU", "18 Nov 2022", "Passenger: Riya S."] },
  { date: "2022-07-14", text: ["RailYatra", "E-ticket", "Bengaluru → Pune", "14 Jul 2022", "Passenger: Riya S."] },
  { date: "2023-02-09", text: ["SkyJet", "E-ticket", "BLR → JAI", "9 Feb 2023", "Passenger: Riya S."] },
];

export const SCREENSHOTS_WEATHER: Doc[] = [
  { date: "2022-11-20", text: ["Weather", "Manali", "−2°C", "Snow"] },
  { date: "2024-07-15", text: ["Weather", "Bengaluru", "24°C", "Rain"] },
];
