import { describe, expect, it } from "vitest";
import { NewsItem, dayName, findNews, officialFirst, siteOf, topStories } from "@/lib/news";

const HOUR = 3600_000;
const now = Date.UTC(2026, 11, 29, 20); // 30 December, 01:30 in India
const item = (title: string, hours: number, more: Partial<NewsItem> = {}): NewsItem => ({ title, link: `https://a.example/${title}`, source: "Mint", time: now - hours * HOUR, topics: ["markets"], ...more });
const also = (...names: string[]) => names.map((source) => ({ source, link: `https://b.example/${source}` }));

describe("news", () => {
  it("names the day in India", () => {
    expect(dayName(now, now)).toBe("Today");
    expect(dayName(now - 2 * HOUR, now)).toBe("Yesterday"); // 23:30 the evening before
    expect(dayName(now - 30 * HOUR, now)).toMatch(/28 December/);
  });
  it("puts the stories that most publishers have first, then one of each topic", () => {
    const list = [
      item("new", 1), item("newer market", 2), item("two", 5, { also: also("BBC") }), item("three", 9, { also: also("BBC", "CNBC") }), item("old but many", 60, { also: also("BBC", "CNBC", "Mint 2") }),
      item("office", 1, { official: true }), item("bank", 3, { topics: ["banks"] }),
    ];
    expect(topStories(list, 5, now).map((n) => n.title)).toEqual(["three", "two", "new", "bank"]);
    expect(topStories(list, 1, now).map((n) => n.title)).toEqual(["three"]);
    expect(topStories([], 5, now)).toEqual([]);
  });
  it("puts RBI and SEBI first in the official news, but not when they are old", () => {
    const office = (source: string, hours: number) => item(`${source} ${hours}`, hours, { source, official: true });
    const list = [office("WTO", 1), item("a newspaper", 1), office("RBI", 5), ...[6, 7, 8].map((h) => office("SEBI", h)), office("RBI", 200)];
    expect(officialFirst(list, now).map((n) => n.title)).toEqual(["RBI 5", "SEBI 6", "SEBI 7", "WTO 1", "SEBI 8", "RBI 200"]);
  });
  it("searches in title, text and source, with all words", () => {
    const list = [item("RBI cuts rate", 1, { summary: "The repo rate is lower" }), item("Gold up", 2, { source: "BBC", also: also("CNBC") })];
    const found = (search: string) => findNews(list, search).map((n) => n.title);
    expect(found("REPO rbi")).toEqual(["RBI cuts rate"]);
    expect(found("cnbc")).toEqual(["Gold up"]);
    expect(found("rbi gold")).toEqual([]);
    for (const strange of ["(", "\\", ".*", "[a-"]) expect(found(strange)).toEqual([]);
  });
  it("shows the website of a link", () => {
    expect(siteOf("https://www.rbi.org.in/a?b=1")).toBe("rbi.org.in");
    expect(siteOf("nonsense")).toBe("");
  });
});
