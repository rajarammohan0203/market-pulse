import { beforeEach, describe, expect, it } from "vitest";
import { MARKETS } from "@/lib/hours";
import { ASSETS, Asset, emptyAsset } from "@/lib/market";
import { REGIONS, RUPEES, moneyOf, readRegion, regionOfZone, saveRegion } from "@/lib/region";
import { TAX_RULES } from "@/lib/tax";

const region = (id: string) => REGIONS.find((r) => r.id === id)!;
const rates = (price: number | null) => ASSETS.map((a): Asset => ({ ...emptyAsset(a), price: a.id === "eur-inr" ? price : a.id === "usd-inr" ? 90 : null }));

describe("where the user lives", () => {
  beforeEach(() => localStorage.clear());
  it("finds the country from the clock setting, and India for all others", () => {
    expect(["Europe/Dublin", "Europe/Berlin", "Europe/Amsterdam", "America/New_York", "America/Indiana/Knox", "Pacific/Honolulu"].map(regionOfZone)).toEqual(["IE", "DE", "NL", "US", "US", "US"]);
    for (const zone of ["Asia/Kolkata", "Asia/Calcutta", "UTC", "", "America/Sao_Paulo", "America/Toronto", "Europe/London", "constructor", "__proto__"]) expect(regionOfZone(zone), zone).toBe("IN");
  });
  it("remembers a choice, and ignores damaged data", () => {
    saveRegion("NL");
    expect(readRegion().name).toBe("Netherlands");
    for (const bad of ["XX", "", "{}", "__proto__"]) { localStorage.setItem("my-country", bad); expect(REGIONS).toContain(readRegion()); }
  });
  it("has only prices, markets and tax rules that exist", () => {
    for (const r of REGIONS) {
      expect(MARKETS.some((m) => m.id === r.market && m.flag === r.id), r.id).toBe(true);
      expect(TAX_RULES[r.country], r.id).toBeDefined();
      for (const [, ids] of r.prices) {
        expect(ids).toHaveLength(5);
        for (const id of [...ids, r.rate ?? "nifty50"]) expect(ASSETS.some((a) => a.id === id), id).toBe(true);
      }
      expect(r.prices[0][1]).toContain("nifty50"); // India stays in sight for everybody
    }
  });
  it("changes rupees into the own money, and never guesses a rate", () => {
    expect(moneyOf(region("IE"), rates(100)).text(1_23_456_78)).toBe("€123,456.78");
    expect(moneyOf(region("US"), rates(100)).text(9000)).toBe("$100.00");
    for (const none of [null, 0, -1]) expect(moneyOf(region("DE"), rates(none))).toBe(RUPEES);
    expect(moneyOf(region("IN"), rates(100)).text(1_23_456)).toBe("₹1,23,456");
  });
});
