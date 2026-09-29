/**
 * Date and number formatting the way Google Photos iOS shows it
 * (reference-capture.md §3, §7), read from each timestamp's own India-time
 * digits, never through Date, so every viewer in every time zone sees the same
 * day and time (edgecase.md E7, §3.2).
 */
import { MONTHS } from "./engine/lexicon";
import { DEMO_TODAY } from "./engine/constants";
import { dayNumber, fromDayNumber, partsOf } from "./seeded";

const WEEKDAYS = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"]; // 1970-01-01 was a Thursday
const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function weekday(ymd: string): string {
  return WEEKDAYS[((dayNumber(ymd) % 7) + 7) % 7];
}

/** "3:23 PM" */
export function time(iso: string): string {
  const { hour, minute } = partsOf(iso);
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** "20 Sep 2026" */
export function shortDate(iso: string): string {
  const { year, month, day } = partsOf(iso);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** "Sun, 20 Sep 2026 · 3:23 PM" (viewer info sheet, §7) */
export function longDateTime(iso: string): string {
  return `${weekday(iso.slice(0, 10))}, ${shortDate(iso)} · ${time(iso)}`;
}

/** Monday-start week containing the date, as [first, last] YYYY-MM-DD. */
function weekOf(ymd: string): [string, string] {
  const n = dayNumber(ymd);
  const dow = (((n + 3) % 7) + 7) % 7; // 0 = Monday
  return [fromDayNumber(n - dow), fromDayNumber(n - dow + 6)];
}

/**
 * The floating date pill's first line (§3): "This week", "Last week",
 * "30 Aug – 5 Sep", or with the year when it isn't the persona's current year.
 */
export function weekLabel(ymd: string): string {
  const [from, to] = weekOf(ymd);
  const [thisFrom] = weekOf(DEMO_TODAY);
  if (from === thisFrom) return "This week";
  if (dayNumber(thisFrom) - dayNumber(from) === 7) return "Last week";
  const a = partsOf(`${from}T00:00`);
  const b = partsOf(`${to}T00:00`);
  const sameYear = a.year === b.year;
  const showYear = b.year !== Number(DEMO_TODAY.slice(0, 4));
  const left = a.month === b.month && sameYear ? `${a.day}` : `${a.day} ${MONTHS[a.month - 1]}${sameYear ? "" : ` ${a.year}`}`;
  return `${left} – ${b.day} ${MONTHS[b.month - 1]}${showYear ? ` ${b.year}` : ""}`;
}

export function monthYear(iso: string): string {
  const { year, month } = partsOf(iso);
  return `${MONTHS[month - 1]} ${year}`;
}

export function fullMonth(iso: string): string {
  return FULL_MONTHS[partsOf(iso).month - 1];
}

export const weekKey = (ymd: string) => weekOf(ymd)[0];
