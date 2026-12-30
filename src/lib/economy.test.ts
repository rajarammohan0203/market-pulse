import { describe, expect, it } from "vitest";
import { METRICS, SAVINGS, bondValue, colorOf, nextMeeting, rank, repoSteps, tenYear } from "./economy";
import { SHAPES, VIEWS, nameOf } from "./worldmap";

describe("bonds", () => {
  it("values a bond like the textbook", () => {
    expect(bondValue(100, 7, 10, 7)).toBeCloseTo(100);
    expect(bondValue(100, 7, 10, 8)).toBeCloseTo(93.2, 1);
    expect(bondValue(100, 7, 10, 6)).toBeCloseTo(107.44, 1);
    expect(bondValue(100, 0, 1, 10)).toBeCloseTo(90.7, 1);
    expect(bondValue(100, 5, 2, 0)).toBe(110);
    expect(bondValue(0, 0, 0, 0)).toBe(0);
  });
  it("adds a new repo rate that is not in the list yet", () => {
    expect(repoSteps(6).at(-1)).toMatchObject({ month: "2026-12", rate: 6, change: 0.5 });
    expect(repoSteps(6.25).at(-1)).toMatchObject({ month: null, rate: 6.25, change: 0.25 });
    expect(repoSteps(null).at(-1)).toMatchObject({ rate: 6 });
  });
  it("hides old meetings and finds the 10-year bond", () => {
    expect(nextMeeting(Date.parse("2026-12-28"))).toMatch(/February/);
    expect(nextMeeting(Date.parse("2027-02-06"))).toBeNull();
    const now = Date.parse("2026-12-28");
    expect(tenYear([{ year: 2029 }, { year: 2036 }, { year: 2041 }], now)).toEqual({ year: 2036 });
    expect(tenYear([{ year: 2029 }], now)).toBeNull();
    expect(tenYear([], now)).toBeNull();
    expect(new Date(SAVINGS.until).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
});

describe("world map", () => {
  it("has one colour and one label for each step", () => {
    for (const m of METRICS) {
      expect(m.colors).toHaveLength(m.stops.length + 1);
      expect(m.labels).toHaveLength(m.colors.length);
      expect([...m.stops].sort((a, b) => a - b)).toEqual(m.stops);
    }
    const [gdp] = METRICS;
    expect(colorOf(gdp, null)).toBeNull();
    expect(colorOf(gdp, 1e10)).toBe(gdp.colors[0]);
    expect(colorOf(gdp, 3e13)).toBe(gdp.colors[5]);
  });
  it("ranks only known values", () => {
    const year = METRICS.find((m) => m.id === "gold-year")!;
    expect(rank(year, { AAA: { goldYear: 0 }, BBB: { goldYear: -3 }, CCC: { goldYear: null }, DDD: {}, EEE: { goldYear: 5 }, G163: { goldYear: 9 } }).map((r) => r.code)).toEqual(["EEE", "BBB"]);
  });
  it("knows every country once", () => {
    expect(new Set(SHAPES.map((s) => s.code)).size).toBe(SHAPES.length);
    expect(SHAPES.length).toBeGreaterThan(195);
    for (const code of ["IND", "USA", "CHN", "FRA", "NOR", "SGP", "PSE", "SSD"]) expect(nameOf(code)).toBeTruthy();
    expect(SHAPES.every((s) => /^[Mlz\d\s-]*$/.test(s.path))).toBe(true);
    expect(Object.keys(VIEWS)).toHaveLength(5);
  });
});
