import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, cleanRules, dayFalls, lossAlerts, lossesOf, nextSince } from "@/lib/falls";
import { ASSETS, Asset, emptyAsset } from "@/lib/market";
import { Holding } from "@/lib/stocks";

const now = Date.UTC(2026, 11, 29, 10);
const make = (id: string, price: number | null, changePercent = 0, status: Asset["status"] = "live"): Asset => ({ ...emptyAsset(ASSETS.find((a) => a.id === id)!), price, changePercent, status, asOf: now - 3600_000 });
const own = (id: string, quantity = 10, buyPrice = 100): Holding => ({ id, quantity, buyPrice });
const rules = { ...DEFAULT_RULES, stock: 10, total: 15 };

describe("warnings about falling prices", () => {
  it("warns about one day, at the limit and below it", () => {
    const assets = [make("tcs", 95, -5), make("infy", 95, -4.99), make("itc", 80, -12), make("wipro", 80, -30, "stale")];
    const list = dayFalls(["tcs", "infy", "itc", "wipro"].map((id) => own(id)), assets, 5, now);
    expect(list.map((a) => a.id)).toEqual(["dip:tcs:2026-12-29", "fall:itc:2026-12-29", "fall:wipro:2026-12-29"]); // big ones have the id that the server uses; a price some minutes old counts too
    expect(dayFalls([own("tcs", 0, 0)], assets, 5, now)).toHaveLength(1); // only followed
    expect(dayFalls([own("itc")], assets, 0, now)).toEqual([]); // off
    expect(dayFalls([own("itc")], assets, 5, now + 3 * 86400_000)).toEqual([]); // old
  });

  it("warns about one stock and about everything together", () => {
    const holdings = [own("tcs"), own("infy")];
    const losses = lossesOf(holdings, [make("tcs", 60), make("infy", 100)], rules);
    const since = nextSince({}, losses, ["tcs", "infy"], now);
    expect(lossAlerts(losses, since).map((a) => a.title)).toEqual(["TCS is 40.0% below your buy price", "Your stocks together are 20.0% below what you paid"]);
    expect(lossAlerts(losses, since)[1]).toMatchObject({ page: "my-stocks", time: now });
    expect(lossAlerts(lossesOf(holdings, [make("tcs", 60), make("infy", 100)], DEFAULT_RULES), since)).toEqual([]); // off
  });

  it("says nothing about the total while prices are loading", () => {
    const losses = lossesOf([own("tcs"), own("infy")], [make("tcs", 60), make("infy", null, 0, "loading")], rules);
    expect(losses.map((l) => l.key)).toEqual(["tcs"]);
    expect(lossesOf([own("tcs", 0, 0)], [make("tcs", 60)], rules)).toEqual([]);
    expect(lossesOf([], [], rules)).toEqual([]);
  });

  it("warns once when a price jumps around the limit, and again after it really recovered", () => {
    const at = (price: number) => lossesOf([own("tcs")], [make("tcs", price)], { ...rules, total: 0 });
    let since = nextSince({}, at(89), ["tcs"], now);
    expect(since).toEqual({ "tcs|10": now });
    since = nextSince(since, at(90.5), ["tcs"], now + 1);
    expect(since).toEqual({ "tcs|10": now });
    expect(lossAlerts(at(90.5), since)).toEqual([]);
    expect(nextSince(since, at(89), ["tcs"], now + 2)).toBe(since); // the same object: nothing to save
    since = nextSince(since, at(95), ["tcs"], now + 3);
    expect(since).toEqual({});
    expect(nextSince(since, at(80), ["tcs"], now + 4)).toEqual({ "tcs|10": now + 4 });
  });

  it("keeps a warning while a price is missing, and forgets it after a sale", () => {
    const old = { "tcs|10": now, "total|15": now };
    expect(nextSince(old, [], ["tcs"], now + 1)).toBe(old);
    expect(nextSince(old, [], [], now + 1)).toEqual({ "total|15": now });
  });

  it("repairs damaged saved rules", () => {
    for (const bad of [null, 5, "x", [], { day: "5", stock: -3, total: 500, news: 0 }]) expect(cleanRules(bad)).toEqual(DEFAULT_RULES);
    expect(cleanRules({ day: 7.5, stock: 20, total: 0, news: false })).toEqual({ day: 7.5, stock: 20, total: 0, news: false });
  });
});
