import { describe, expect, it } from "vitest";
import { Share, commonShares, overlapOf, sectorName, sectorRows, together, verdictOf } from "@/lib/overlap";

const share = (id: string, weight: number, industry = "Banks", isForeign = false): Share => ({ id, name: id, industry, isForeign, weight });
const a = [share("HDFC", 8), share("ICICI", 6), share("TCS", 4, "IT - Software")];
const b = [share("ICICI", 7), share("HDFC", 5), share("ITC", 3, "Diversified FMCG")];

describe("fund overlap", () => {
  it("counts the smaller weight of every common share", () => {
    expect(overlapOf(a, b)).toEqual({ percent: 11, count: 2 });
    expect(overlapOf(b, a)).toEqual({ percent: 11, count: 2 });
    expect(overlapOf(a, a).percent).toBe(18);
    expect(overlapOf(a, [])).toEqual({ percent: 0, count: 0 });
  });
  it("lists the common shares, also for three funds", () => {
    expect(commonShares([a, b]).map((r) => [r.id, r.weights, r.common])).toEqual([["ICICI", [6, 7], 6], ["HDFC", [8, 5], 5]]);
    expect(commonShares([a, b, [share("TCS", 9)]]).map((r) => r.id)).toEqual(["ICICI", "HDFC", "TCS"]);
    expect(commonShares([a])).toEqual([]);
  });
  it("shows what you own together", () => {
    expect(together([a, b]).slice(0, 2).map((s) => [s.id, s.weight])).toEqual([["HDFC", 6.5], ["ICICI", 6.5]]);
  });
  it("uses the sector names of the app", () => {
    const names = {
      Banks: "Banks", Finance: "Finance & Insurance", "Pharmaceuticals and Biotechnology": "Pharma & Health", "It - Software": "Technology", "Auto Components": "Automobile",
      "Agricultural, Commercial and Construction Vehicles": "Automobile", "Agricultural Food & other Products": "Daily Goods (FMCG)", "Diversified Fmcg": "Daily Goods (FMCG)", "Diversified Metals": "Metals & Mining",
      Construction: "Engineering & Defence", "Cement and Cement Products": "Cement & Building Materials", Gas: "Oil & Gas", Oil: "Oil & Gas", Power: "Power & Utilities", "Transport Infrastructure": "Transport & Services",
      "Industrial Products": "Engineering & Defence", Realty: "Real Estate", "Telecom - Services": "Telecom & Media", "N.A.": "Sector not known", "": "Sector not known", Diversified: "Other sectors",
      "Consumer Durables": "Consumer Durables", Retailing: "Retail, Food & Travel", "Fertilizers & Agrochemicals": "Chemicals", "Commercial Services & Supplies": "Transport & Services",
    };
    for (const [industry, name] of Object.entries(names)) expect([industry, sectorName({ industry, isForeign: false })]).toEqual([industry, name]);
    expect(sectorName({ industry: "Semiconductors", isForeign: true })).toBe("Companies outside India");
    expect(sectorRows([a, b])[0]).toEqual({ name: "Banks", weights: [14, 12] });
  });
  it("has a word for every number", () => {
    expect([0, 19.9, 20, 45, 60, 100].map((p) => verdictOf(p).level)).toEqual(["low", "low", "some", "much", "high", "high"]);
  });
});
