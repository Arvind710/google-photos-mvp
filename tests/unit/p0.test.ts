import { describe, expect, it } from "vitest";
import { COPY, fill } from "@/lib/copy";
import { DEMO_TODAY, ONE_SCREEN, RESCUE_PRIORITY } from "@/lib/engine/constants";
import { QR_URL } from "@/components/shell/qr-code";

describe("P0 foundations", () => {
  it("fills copy placeholders and refuses a half-filled string", () => {
    expect(fill("status.tooBroad", { N: 43 })).toBe("43 photos match · too many for one screen");
    expect(() => fill("status.tooBroad")).toThrow(/missing \{N\}/);
  });

  it("keeps the rescue template's exact shape (spec App. E)", () => {
    expect(
      fill("rescue.lead", { term: "2022", isAre: "are", K: 6, photoPhotos: "photos", timePhrase: " — all from Dec 2021" }),
    ).toBe("Without “2022”, there are 6 photos — all from Dec 2021.");
  });

  it("carries the three strings the PM approved on 30 Sep", () => {
    expect(COPY["more.noMatch"]).toBe("No matching details");
    expect(COPY["rescue.closestAction"]).toBe("Show closest in time");
    expect(COPY["final.iosHint"]).toBe("Tap Download results, then Save to Files or share it.");
  });

  it("pins the spec's load-bearing constants", () => {
    expect(ONE_SCREEN).toBe(24);
    expect(DEMO_TODAY).toBe("2025-07-01");
    expect(RESCUE_PRIORITY.when).toBeGreaterThan(RESCUE_PRIORITY.who);
  });

  it("encodes the production URL that goes in the deck", () => {
    expect(QR_URL).toBe("https://google-photos-pinpoint.vercel.app");
  });
});
