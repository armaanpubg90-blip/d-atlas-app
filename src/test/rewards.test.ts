import { describe, expect, it } from "vitest";

import { progressCardSvg, ringStyle, yearReview, type Rewards } from "@/lib/rewards";

const data = (awards: string[]) => ({ rank: "Relentless", total: 4100, streak: 3, today: "2027-01-01", awards: awards.map((award) => ({ award, earned_at: "", seen_at: null })) }) as unknown as Rewards;

describe("rewards", () => {
  it("reports missing figures as null, never zero", () => {
    const r = yearReview({ points: [], habits: [], journal: [], reading: [], sleep: [{ hours: 7 }, { hours: 8 }], exercise: [] });
    expect(r["Points earned"]).toBeNull();
    expect(r["Average sleep (h)"]).toBe(7.5);
  });

  it("picks the highest earned ring", () => {
    expect(ringStyle(data(["Anchor", "Momentum"]))).toBe("Momentum");
    expect(ringStyle(data([]))).toBeUndefined();
  });

  it("only builds a share card once unlocked", () => {
    expect(() => progressCardSvg(data([]))).toThrow();
    expect(progressCardSvg(data(["Relentless"]))).toContain("4100");
  });
});
