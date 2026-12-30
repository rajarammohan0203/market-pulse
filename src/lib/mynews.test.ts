import { describe, expect, it } from "vitest";
import { ASSETS, emptyAsset } from "@/lib/market";
import { MyNewsData, dayText, daysUntil, moneyText, newsAddress, newsAlertsOf, profitGrowth } from "@/lib/mynews";

const now = Date.UTC(2026, 11, 29, 14); // 19:30 in India
const own = (id: string) => ({ id, quantity: 1, buyPrice: 1 });
const assets = ASSETS.map((a) => emptyAsset(a));

describe("my news", () => {
  it("asks only about companies, never says how many shares, and always in the same order", () => {
    expect(decodeURIComponent(newsAddress([{ id: "tcs", quantity: 77, buyPrice: 99 }, own("122639.MF"), own("infy")]))).toBe("/api/stocks/news?symbols=infy,tcs");
    expect(newsAddress([own("122639.MF")])).toBe("");
  });
  it("counts days in India", () => {
    const midnight = Date.UTC(2026, 11, 29, 18, 30); // 30 December, 00:00 in India
    expect(daysUntil(midnight, now)).toBe(1);
    expect(dayText(midnight - 1, now)).toBe("Today");
    expect(dayText(midnight, now)).toBe("Tomorrow");
    expect(dayText(midnight + 3 * 86400_000, now)).toBe("In 4 days");
  });
  it("shows a growth only when it means something", () => {
    expect(profitGrowth({ end: 0, profit: 120, before: 100 })).toBeCloseTo(20);
    for (const q of [{ profit: 5, before: null }, { profit: 5, before: -5 }, { profit: -5, before: 5 }, { profit: 5, before: 0 }]) expect(profitGrowth({ end: 0, ...q })).toBeNull();
  });
  it("writes money for each currency", () => {
    expect(moneyText(4358600000, "INR")).toBe("₹436 crore");
    expect(moneyText(-18180000, "INR")).toBe("₹1.8 crore");
    expect(moneyText(30711000000, "USD")).toBe("$30.7 billion");
    expect(moneyText(817000000, "USD")).toBe("$817 million");
    expect(moneyText(5e6, null)).toBe("5 million");
  });
  it("sends only big, new things about my own companies to the bell", () => {
    const item = { source: "NSE", time: now - 3600_000, tag: "deal" as const, isBig: true };
    const data: MyNewsData = {
      refreshing: false, results: {},
      items: [{ ...item, title: "Order", link: "https://a/1", ids: ["tcs", "wipro"] }, { ...item, title: "Small", link: "https://a/2", ids: ["tcs"], isBig: false }, { ...item, title: "Not mine", link: "https://a/3", ids: ["wipro"] }, { ...item, title: "Old", link: "https://a/4", ids: ["tcs"], time: now - 3 * 86400_000 }],
      dates: [
        { id: "tcs", date: now + 86400_000, kind: "payout", title: "Interim dividend", source: "NSE", link: null, isEstimate: false },
        { id: "tcs", date: now + 86400_000, kind: "results", title: "Quarterly results", source: "Yahoo Finance", link: null, isEstimate: true },
        { id: "tcs", date: now + 9 * 86400_000, kind: "results", title: "Quarterly results", source: "NSE", link: null, isEstimate: false },
      ],
    };
    const list = newsAlertsOf(data, [own("tcs")], assets, now);
    expect(list.map((a) => a.title)).toEqual(["TCS: Order", "TCS: Interim dividend, ex-date tomorrow"]);
    expect(list.every((a) => a.time <= now)).toBe(true);
    // One fall, many newspapers: only the first headline, and the name only when the headline does not have it.
    const fall = (title: string, hours: number, isBig = true) => ({ title, link: `https://a.example/${title}`, source: "Mint", time: now - hours * 3600_000, tag: "fall" as const, isBig, ids: ["tcs"] });
    const many = { ...data, dates: [], items: [fall("TCS shares crash", 1), fall("Tata company tanks", 3), fall("TCS falls more", 2)] };
    expect(newsAlertsOf(many, [own("tcs")], assets, now).map((a) => a.title)).toEqual(["TCS: Tata company tanks"]);
    expect(newsAlertsOf({ ...many, items: [fall("TCS shares crash", 1), fall("Too old for the bell", 24, false)] }, [own("tcs")], assets, now)).toEqual([]);
    expect(newsAlertsOf({ ...many, items: [fall("TCS shares crash", 1), fall("Last week", 90, false)] }, [own("tcs")], assets, now)).toHaveLength(1);
    expect(newsAlertsOf(data, [], assets, now)).toEqual([]);
    expect(newsAlertsOf(null, [own("tcs")], assets, now)).toEqual([]);
  });
});
