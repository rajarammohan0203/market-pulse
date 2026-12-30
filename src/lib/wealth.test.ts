import { beforeEach, describe, expect, it } from "vitest";
import { ASSETS, Asset, emptyAsset } from "@/lib/market";
import { infoFor } from "@/lib/stocks";
import { WealthItem, depositValue, isWealthItem, readPast, readWealth, rememberWealth, wealthFacts, wealthOf } from "@/lib/wealth";
import { makeBackup, readBackup, restoreBackup } from "@/lib/backup";

const now = new Date(2026, 11, 29).getTime();
const priced = (id: string, price: number | null): Asset => ({ ...emptyAsset(ASSETS.find((a) => a.id === id) ?? infoFor(id)), price, status: price === null ? "unavailable" : "live" });
const item = (kind: WealthItem["kind"], amount: number, more: Partial<WealthItem> = {}): WealthItem => ({ id: kind, kind, name: "", amount, rate: 0, years: 0, start: "", at: now, ...more });
const assets = [priced("xau", 13_000), priced("xau22k", 12_000), priced("xag", 165), priced("usd-inr", 90), priced("tcs", 2500), priced("us-aapl", 300), priced("122639.MF", 100)];
beforeEach(() => localStorage.clear());

describe("total wealth", () => {
  it("adds everything in rupees and takes the loans off", () => {
    const wealth = wealthOf(
      [item("gold22", 10), item("silver", 100), item("cash", 50_000), item("ppf", 200_000), item("property", 0)],
      [{ id: "tcs", quantity: 10, buyPrice: 0 }, { id: "us-aapl", quantity: 1, buyPrice: 1 }, { id: "122639.MF", quantity: 100, buyPrice: 90 }, { id: "infy", quantity: 0, buyPrice: 0 }],
      assets, [{ id: "l", kind: "home", balance: 100_000, rate: 8, emi: 1000 }], now,
    );
    expect(Object.fromEntries(wealth.groups.map((g) => [g.id, g.value]))).toEqual({ metal: 136_500, bank: 50_000, pension: 200_000, shares: 25_000 + 27_000, funds: 10_000 });
    expect(wealth).toMatchObject({ owned: 448_500, owed: 100_000, net: 348_500, quick: 50_000, missing: 0 });
    expect(wealth.groups.reduce((sum, g) => sum + g.percent, 0)).toBeCloseTo(100);
  });
  it("never guesses a price", () => {
    const wealth = wealthOf([item("gold24", 5)], [{ id: "us-aapl", quantity: 1, buyPrice: 1 }], [priced("xau", null), priced("us-aapl", 300), priced("usd-inr", null)], [], now);
    expect(wealth).toMatchObject({ owned: 0, missing: 2, groups: [] });
    expect(wealthFacts(wealth)).toEqual([]);
  });
  it("lets a deposit grow every three months, and stop at the end", () => {
    const fd = { amount: 100_000, rate: 8, years: 1, start: "2024-12-29" };
    expect(depositValue(fd, now)).toEqual({ value: 100_000 * 1.02 ** 4, isDone: true });
    expect(depositValue({ ...fd, years: 0 }, now).value).toBeCloseTo(100_000 * 1.02 ** 8, -2);
    for (const strange of [{ start: "" }, { start: "2030-01-01" }, { start: "abc" }, { rate: 0 }]) expect(depositValue({ ...fd, ...strange }, now).value).toBe(100_000);
  });
  it("tells simple facts", () => {
    const facts = (items: WealthItem[], owed = 0) => wealthFacts(wealthOf(items, [], assets, owed ? [{ id: "l", kind: "home", balance: owed, rate: 8, emi: 1 }] : [], now)).join(" ");
    expect(facts([item("property", 900), item("cash", 100)])).toMatch(/90% is in one place: House and land\. A house is hard to sell.*10% is money/);
    expect(facts([item("epf", 100)], 500)).toMatch(/PPF, PF and NPS\. It is safe, but.*You owe more than you own.*not added any bank money/);
  });
  it("ignores damaged data", () => {
    localStorage.setItem("wealth", JSON.stringify([item("cash", 5), null, "x", item("cash", -5), { ...item("cash", 5), kind: "__proto__" }, item("fd", 5, { rate: 500 }), item("cash", 1e300)]));
    expect(readWealth()).toEqual([item("cash", 5)]);
    expect(isWealthItem({ ...item("fd", 1), start: null } as unknown as WealthItem)).toBe(false);
  });
  it("remembers one total per month", () => {
    let past = rememberWealth([], 100, new Date(2026, 10, 5).getTime());
    past = rememberWealth(past, 120, new Date(2026, 11, 1).getTime());
    past = rememberWealth(past, 130.4, now);
    expect(past).toEqual([{ month: "2026-11", net: 100 }, { month: "2026-12", net: 130 }]);
    expect(readPast()).toEqual(past);
  });
});

describe("the copy of all numbers", () => {
  it("comes back the same, and touches nothing else", () => {
    localStorage.setItem("wealth", JSON.stringify([item("cash", 5)]));
    localStorage.setItem("something-else", "1");
    localStorage.setItem("goals", "{damaged");
    const copy = readBackup(makeBackup(now))!;
    expect(Object.keys(copy.data)).toEqual(["wealth"]);
    localStorage.setItem("loans", "[1]");
    restoreBackup(copy.data);
    expect(readWealth()).toEqual([item("cash", 5)]);
    expect(localStorage.getItem("loans")).toBeNull();
    expect(localStorage.getItem("something-else")).toBe("1");
  });
  it("refuses other files", () => {
    for (const text of ["", "x", "null", "[]", '{"app":"other","data":{"wealth":[]}}', '{"app":"marketpulse"}', '{"app":"marketpulse","data":{"evil":[1]}}']) expect(readBackup(text)).toBeNull();
  });
});
