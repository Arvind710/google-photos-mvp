import { describe, expect, it } from "vitest";
import { dayNumber, fromDayNumber, hashString, istTimestamp, partsOf, seededRandom, shuffled } from "@/lib/seeded";

describe("seeded randomness (edgecase.md E7)", () => {
  it("gives the same sequence for the same seed, and a different one for another", () => {
    const a = seededRandom(20260929);
    const b = seededRandom(20260929);
    const c = seededRandom(1);
    const seqA = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(seqA);
    expect(Array.from({ length: 5 }, c)).not.toEqual(seqA);
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it("shuffles deterministically without mutating the input", () => {
    const input = ["a", "b", "c", "d", "e"];
    expect(shuffled(seededRandom(7), input)).toEqual(shuffled(seededRandom(7), input));
    expect(input).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("hashes strings stably", () => {
    expect(hashString("goa-2021/sunset")).toBe(hashString("goa-2021/sunset"));
    expect(hashString("goa-2021/sunset")).not.toBe(hashString("goa-2021/beach"));
  });
});

describe("calendar days without Date or time zones", () => {
  it("round-trips every day across the library span, leap years included", () => {
    const first = dayNumber("2019-02-08");
    const last = dayNumber("2025-06-23");
    for (let n = first; n <= last; n++) expect(dayNumber(fromDayNumber(n))).toBe(n);
    expect(fromDayNumber(dayNumber("2020-02-28") + 1)).toBe("2020-02-29");
    expect(fromDayNumber(dayNumber("2021-02-28") + 1)).toBe("2021-03-01");
    expect(fromDayNumber(dayNumber("2024-12-31") + 1)).toBe("2025-01-01");
  });

  it("agrees with the calendar's epoch", () => {
    expect(dayNumber("1970-01-01")).toBe(0);
    expect(dayNumber("2025-07-01") - dayNumber("2025-06-30")).toBe(1);
  });

  it("reads parts from the ISO string itself, whatever the machine's time zone", () => {
    // 22:00 IST is 16:30 UTC and 09:30 in Los Angeles: a Date-based reader would slip.
    expect(partsOf("2021-12-31T22:00:00+05:30")).toEqual({ year: 2021, month: 12, day: 31, hour: 22, minute: 0 });
    expect(istTimestamp("2021-12-18", 18, 5)).toBe("2021-12-18T18:05:00+05:30");
  });
});
