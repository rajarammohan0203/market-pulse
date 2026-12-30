import { describe, expect, it } from "vitest";
import { currentId, infoFor, isAddedStock, knownId, totalOf, valueOf } from "./stocks";
import { ASSETS, emptyAsset, formatMarketCap, formatPrice } from "./market";

const asset = (id: string, price: number | null) => ({ ...emptyAsset(infoFor(id)), price });

describe("my stocks", () => {
  it("works out profit and loss", () => {
    expect(valueOf({ id: "A.NS", quantity: 10, buyPrice: 100 }, 90)).toEqual({ invested: 1000, value: 900, profit: -100, percent: -10 });
    expect(valueOf({ id: "A.NS", quantity: 0, buyPrice: 0 }, 90)).toBeNull();
  });
  it("does not count a missing price as a loss", () => {
    const holdings = [{ id: "A.NS", quantity: 1, buyPrice: 100 }, { id: "B.NS", quantity: 5, buyPrice: 100 }, { id: "C.NS", quantity: 0, buyPrice: 0 }];
    expect(totalOf(holdings, [asset("A.NS", 110), asset("B.NS", null)])).toMatchObject({ invested: 100, value: 110, profit: 10, missing: 1 });
  });
  it("changes dollars to rupees in the total", () => {
    const holdings = [{ id: "A.NS", quantity: 1, buyPrice: 100 }, { id: "SHOP.US", quantity: 2, buyPrice: 50 }];
    const usd = { ...emptyAsset({ id: "usd-inr", name: "", symbol: "", category: "currencies", unit: "₹" }), price: 90 };
    const prices = [asset("A.NS", 110), { ...asset("SHOP.US", 60), change: 1 }];
    expect(totalOf(holdings, [...prices, usd])).toMatchObject({ invested: 9100, value: 10910, profit: 1810, today: 180, missing: 0 });
    // Without a dollar rate, leave the US share out. Never add dollars to rupees.
    expect(totalOf(holdings, prices)).toMatchObject({ invested: 100, value: 110, missing: 1 });
  });
  it("changes won to rupees, never counting won as rupees", () => {
    const samsung = { ...emptyAsset(ASSETS.find((a) => a.id === "samsung")!), price: 200000, change: 1000 };
    const won = { ...emptyAsset(ASSETS.find((a) => a.id === "krw-inr")!), price: 0.07 };
    const holdings = [{ id: "samsung", quantity: 1, buyPrice: 100000 }];
    const total = totalOf(holdings, [samsung, won]);
    expect([total.invested, total.value, total.today].map(Math.round)).toEqual([7000, 14000, 70]);
    expect(totalOf(holdings, [samsung])).toMatchObject({ invested: 0, value: 0, missing: 1 });
    expect(formatPrice(178700, "₩")).toBe("₩178,700");
    expect(formatMarketCap(8.7e11, "₩")).toBe("$870.0 billion");
    expect(currentId("samsung")).toBe("samsung");
  });
  it("uses the company already in the app", () => {
    expect(knownId({ id: "TCS.NS", symbol: "TCS", name: "TCS", exchange: "NSE" })).toBe("tcs");
    expect(knownId({ id: "KTKBANK.NS", symbol: "KTKBANK", name: "x", exchange: "NSE" })).toBe("KTKBANK.NS");
  });
  it("keeps saved stocks when the Nifty 100 list changes", () => {
    expect(currentId("HCLTECH.NS")).toBe("hcltech"); // joined the list
    expect(currentId("idbi")).toBe("IDBI.NS"); // left the list
    expect(currentId("xau")).toBe("xau");
    expect(currentId("KTKBANK.NS")).toBe("KTKBANK.NS");
    expect(currentId("BRK-B.US")).toBe("us-brk-b");
    expect(currentId("us-nke")).toBe("NKE.US");
    expect(currentId("us-aapl")).toBe("us-aapl");
  });
  it("accepts only Indian and US share names", () => {
    expect(["M&M.NS", "BAJAJ-AUTO.NS", "500325.BO"].every(isAddedStock)).toBe(true);
    expect(["SHOP.US", "BRK-B.US"].every(isAddedStock)).toBe(true);
    expect(["AAPL", "tcs", "us-aapl", "X.NS,Y.NS", "<b>.NS", ""].some(isAddedStock)).toBe(false);
  });
});
