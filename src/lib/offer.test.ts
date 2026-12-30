import { describe, expect, it } from "vitest";
import { compareOffer, grossFor, roundEstimate, roundUp, verdictOf } from "./offer";
import { TAX_RULES, takeHome } from "./tax";

const home = { currency: "INR", ppp: 20, rate: 90 };
const uae = { currency: "AED", ppp: 2, rate: 3.6 };
const input = { salary: 1_200_000, hasPf: false, costs: 40_000, emis: 0, code: "ARE", offer: 240_000, costsThere: 0 };

describe("foreign job offer", () => {
  it("compares what is left in rupees", () => {
    const r = compareOffer(input, home, uae)!;
    expect(r).toMatchObject({ net: 100_000, left: 60_000, netThere: 20_000, costsThere: 4000, isCostGuess: true, leftThere: 16_000, feelsLike: 200_000 });
    expect(r.leftThereInRupees).toBeCloseTo(400_000);
    // To save ₹60,000 (AED 2,400) with costs of AED 4,000: AED 6,400 a month.
    expect(r.fairOffer).toBeCloseTo(76_800, 0);
  });
  it("counts Indian EMIs on both sides, at the bank rate and not at local prices", () => {
    const r = compareOffer({ ...input, emis: 45_000 }, home, uae)!;
    expect(r.left).toBe(15_000);
    expect(r.emisThere).toBeCloseTo(1800);
    expect(r.leftThere).toBeCloseTo(14_200);
    expect(r.fairOffer).toBeCloseTo(76_800, 0); // the EMI is the same everywhere, so this does not change
  });
  it("uses the real costs when they are typed, and can be negative", () => {
    expect(compareOffer({ ...input, costsThere: 25_000 }, home, uae)).toMatchObject({ isCostGuess: false, leftThere: -5000 });
  });
  it("is honest without a rate, tax rules or numbers", () => {
    const noRate = compareOffer({ ...input, emis: 1000 }, home, { ...uae, rate: null })!;
    expect(noRate).toMatchObject({ leftThereInRupees: null, fairOffer: null, emisThere: null });
    expect(compareOffer({ ...input, code: "FRA" }, home, uae)).toBeNull();
    expect(compareOffer({ ...input, code: "FRA", offer: 0, netThere: 60_000 }, home, uae)).toMatchObject({ netThere: 5000, fairOffer: null });
    expect(compareOffer({ ...input, salary: 0 }, home, uae)).toBeNull();
    expect(compareOffer({ ...input, offer: 0 }, home, uae)).toBeNull();
  });
  it("finds the salary before tax for every country", () => {
    for (const code of Object.keys(TAX_RULES)) {
      const gross = grossFor(code, 50_000)!;
      expect(takeHome(code, gross)!.net, code).toBeGreaterThanOrEqual(49_999);
      expect(takeHome(code, gross * 0.98)!.net, code).toBeLessThan(50_000);
    }
    expect(grossFor("FRA", 1)).toBeNull();
    expect(grossFor("DEU", -5)).toBe(0);
  });
  it("says in one sentence what it means", () => {
    expect(verdictOf(150_000, 99_000, 74_000, false)).toBe("Good for saving, but daily life is simpler than now.");
    expect(verdictOf(150_000, 250_000, 74_000, false)).toBe("Better for saving and for daily life.");
    expect(verdictOf(150_000, 99_000, -5000, false)).toBe("You save less, and daily life is simpler too.");
    expect(verdictOf(150_000, 150_000, 10, true)).toBe("About the same as now.");
    expect(verdictOf(150_000, 99_000, null, false)).toBe("Daily life would be simpler there.");
    expect([74_184, -1234, 0].map(roundEstimate)).toEqual([74_000, -1200, 0]);
  });
  it("rounds up to three digits", () => expect([83_241, 99_950, 0, 7].map(roundUp)).toEqual([83_300, 100_000, 0, 7]));
});
