import { describe, it, expect } from "vitest";
import { formatMarketCap, formatAxis, ASSETS, ServerAsset, compareNullable, emptyAsset, formatPrice, isTriggered, mergeAsset } from "./market";

const gold = emptyAsset(ASSETS[0]);
const data = (more: Partial<ServerAsset> = {}): ServerAsset => ({ price: 12248, change: 0, changePercent: 0, fetchedAt: 1, stale: false, ...more });

describe("mergeAsset", () => {
  it("keeps a real 0% change (it used to show -24.99%)", () => {
    expect(mergeAsset(gold, data(), false)).toMatchObject({ status: "live", price: 12248, changePercent: 0, flashDirection: null });
  });
  it("shows no price when the server has none", () => {
    expect(mergeAsset(gold, undefined, true)).toMatchObject({ status: "loading", price: null });
    expect(mergeAsset(gold, undefined, false)).toMatchObject({ status: "unavailable", price: null });
  });
  it("marks old prices", () => {
    expect(mergeAsset(gold, data({ stale: true }), false).status).toBe("stale");
  });
  it("returns the same object when nothing changed", () => {
    const first = mergeAsset(gold, data(), false);
    expect(mergeAsset(first, data({ fetchedAt: 2 }), false)).toBe(first);
    expect(mergeAsset(first, data({ price: 12300 }), false).flashDirection).toBe("up");
  });
});

describe("helpers", () => {
  it("formats prices and unknown values", () => {
    expect(formatPrice(101750, "₹/ct")).toBe("₹1,01,750");
    expect(formatPrice(null, "₹/g")).toBe("—");
  });
  it("writes company size in rupees or dollars", () => {
    expect(formatMarketCap(8954403880960)).toBe("₹8.95 lakh crore");
    expect([5.02e12, 4.62e11, 2.5e8].map((v) => formatMarketCap(v, "$"))).toEqual(["$5.02 trillion", "$462.0 billion", "$250 million"]);
  });
  it("sorts unknown values last in both directions", () => {
    const sort = (up: boolean) => [null, 2, 1].sort((a, b) => compareNullable(a, b, up));
    expect(sort(true)).toEqual([1, 2, null]);
    expect(sort(false)).toEqual([2, 1, null]);
  });
  it("never triggers an alert without a price", () => {
    expect(isTriggered({ targetPrice: 5, direction: "below" }, null)).toBe(false);
    expect(isTriggered({ targetPrice: 5, direction: "below" }, 4)).toBe(true);
  });
});

describe("formatAxis", () => {
  it("never repeats a label on the price scale", () => {
    const scales = [[1200, 1250, 1300, 1350, 1400], [80, 82.5, 85, 87.5, 90], [0.52, 0.525, 0.53, 0.535, 0.54], [12500, 12510, 12520, 12530, 12540]];
    for (const ticks of scales) {
      const labels = ticks.map((t) => formatAxis(t, ticks[4] - ticks[0]));
      expect(new Set(labels).size).toBe(5);
    }
  });
  it("handles a price that did not move", () => expect(formatAxis(165, 0)).toBe("165.00"));
});
