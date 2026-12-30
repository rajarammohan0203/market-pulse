import { describe, expect, it } from "vitest";
import { ASSETS, Asset, emptyAsset } from "./market";
import { NSE_SECTORS } from "../../server/nse-sectors.js";
import { factsOf, foldSlices, sectorOf, spreadOf } from "./portfolio";
import { currentId, infoFor, isAddedStock, isFund } from "./stocks";

const known = (id: string, price: number): Asset => ({ ...emptyAsset(ASSETS.find((a) => a.id === id)!, "live"), price });
const added = (id: string, name: string, price: number, industry: string | null): Asset => ({ ...emptyAsset(infoFor(id), "live"), name, price, industry });
const own = (id: string, quantity: number) => ({ id, quantity, buyPrice: 1 });

describe("how the money is spread", () => {
  it("knows the sector of every company and fund in our lists", () => {
    for (const a of ASSETS.filter((x) => x.sector)) expect(sectorOf(emptyAsset(a)), a.id).not.toBe("unknown");
  });
  it("finds the sector of added companies and funds", () => {
    const of = (id: string, name: string, industry: string | null) => sectorOf(added(id, name, 1, industry));
    expect(of("KTKBANK.NS", "Karnataka Bank", "Financial Services|Banks—Regional")).toBe("banks");
    expect(of("THANGAMAYL.NS", "Thangamayil Jewellery", "Consumer Cyclical|Luxury Goods")).toBe("jewellery"); // before and after the NSE sector
    expect(of("THANGAMAYL.NS", "Thangamayil Jewellery", "Consumer Durables|")).toBe("jewellery");
    expect(of("KTKBANK.NS", "The Karnataka Bank", "Financial Services|")).toBe("banks");
    expect(of("VOLTAS.NS", "Voltas", "Consumer Durables|Furnishings")).toBe("durables");
    expect(of("INDHOTEL.NS", "Indian Hotels", "Consumer Services|Lodging")).toBe("retail");
    expect(of("CONCOR.NS", "Container Corporation", "Services|Railroads")).toBe("transport");
    expect(of("BARBEQUE.US", "Gold House", "Technology|Software")).toBe("tech");
    expect(of("SHOP.US", "Shopify", "Technology|Software—Application")).toBe("tech");
    expect(of("GOLDBEES.NS", "Nippon India ETF Gold BeES", "")).toBe("gold");
    expect(of("NIFTYBEES.NS", "Nippon India ETF Nifty 50 BeES", "")).toBe("mixed");
    expect(of("BANKBEES.NS", "Nippon India ETF Nifty Bank BeES", "")).toBe("banks");
    expect(of("ABC.NS", "ABC", null)).toBe("unknown");
    expect(of("ABC.NS", "ABC", "Something New|X")).toBe("unknown");
    expect(of("122639.MF", "Parag Parikh Flexi Cap Fund", "Fund|Flexi Cap Fund")).toBe("mixed");
    expect(of("9999.MF", "Some Gilt Fund", "Fund|Gilt Fund")).toBe("bonds");
    expect(of("9997.MF", "Some Arbitrage Fund", "Fund|Arbitrage Fund")).toBe("arbitrage");
    expect(of("9998.MF", "Some Banking and Financial Services Fund", "Fund|Sectoral/ Thematic")).toBe("banks");
  });
  it("puts the companies of our own list in the same groups", () => {
    const of = (id: string) => sectorOf(emptyAsset(ASSETS.find((a) => a.id === id)!));
    expect(["titan", "asianpaint", "trent", "dlf", "ultracemco", "indigo", "maruti", "pidilitind", "us-amzn"].map(of)).toEqual(
      ["jewellery", "durables", "retail", "property", "cement", "transport", "auto", "chemicals", "retail"]);
  });
  it("knows every sector name that NSE uses", () => {
    for (const sector of new Set(NSE_SECTORS.values() as Iterable<string>)) expect(sectorOf(added("ABC.NS", "ABC", 1, `${sector}|`)), sector).not.toBe("unknown");
    expect(NSE_SECTORS.get("THANGAMAYL")).toBe("Consumer Durables");
  });
  it("adds up in rupees and leaves out what is only followed", () => {
    const assets = [known("usd-inr", 100), known("hdfcbank", 100), known("tcs", 200), known("us-aapl", 1), added("122639.MF", "PPFAS", 50, null)];
    const s = spreadOf([own("hdfcbank", 4), own("tcs", 1), own("us-aapl", 2), own("122639.MF", 4), own("tcs2", 0)], assets);
    expect(s).toMatchObject({ total: 1000, count: 4, missing: 0, biggest: { percent: 40 } });
    expect(s.sectors.map((x) => [x.id, x.percent])).toEqual([["banks", 40], ["tech", 40], ["mixed", 20]]);
    expect(s.types.map((x) => [x.id, x.percent])).toEqual([["india", 60], ["world", 20], ["fund", 20]]);
    expect(factsOf(s)[0]).toMatch(/40% of your money is in Banks/);
  });
  it("is honest when prices are missing, and works with nothing", () => {
    expect(spreadOf([own("us-aapl", 1), own("gone", 1)], [known("us-aapl", 10)])).toMatchObject({ total: 0, count: 0, missing: 2, sectors: [], biggest: null });
    expect(factsOf(spreadOf([], []))).toEqual([]);
    expect(factsOf(spreadOf([own("tcs", 1)], [known("tcs", 1)]))).toHaveLength(1);
  });
  it("puts small parts together", () => {
    const slices = Array.from({ length: 10 }, (_, i) => ({ id: String(i), name: "", value: 10, percent: 10, holdings: [String(i)] }));
    const folded = foldSlices(slices, 8);
    expect(folded).toHaveLength(8);
    expect(folded[7]).toMatchObject({ id: "others", percent: 30, holdings: ["7", "8", "9"] });
    expect(foldSlices(slices.slice(0, 8), 8)).toHaveLength(8);
  });
  it("accepts mutual funds as something you own", () => {
    expect([isFund("122639.MF"), isFund("KTKBANK.NS"), isFund("x.MF"), isAddedStock("122639.MF"), currentId("122639.MF")]).toEqual([true, false, false, true, "122639.MF"]);
  });
});
