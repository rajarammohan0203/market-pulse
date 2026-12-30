import { describe, expect, it } from "vitest";
import data from "@/data/states.json";
import { SECTORS } from "./sectors";
import { INDIA, STATES, STATE_GROUPS, STATE_SHAPES, findMetric, formatCrore, formatIncome, formatPeople, industryName, rankStates, stateOf } from "./states";
import { SHAPES } from "./worldmap";

const all = Object.values(STATES);
const metrics = STATE_GROUPS.flatMap((g) => g.metrics);

describe("numbers of the states", () => {
  it("has all 36 states and union territories, each with a place on the map", () => {
    expect(all).toHaveLength(36);
    expect(new Set(all.map((s) => s.name)).size).toBe(36);
    for (const s of STATE_SHAPES) {
      expect(/^[Mlz\d\s-]*$/.test(s.path)).toBe(true);
      expect(Boolean(s.path || s.dot)).toBe(true);
      if (s.dot) { expect(s.dot[0]).toBeGreaterThan(0); expect(s.dot[0]).toBeLessThan(data.width); expect(s.dot[1]).toBeGreaterThan(0); expect(s.dot[1]).toBeLessThan(data.height); }
    }
  });
  it("adds up to the official total of India", () => {
    const sum = (pick: (s: (typeof all)[number]) => number) => all.reduce((n, s) => n + pick(s), 0);
    expect(Math.abs(sum((s) => s.people) - INDIA.people)).toBeLessThan(30_000); // rounded to thousands
    expect(sum((s) => s.factories)).toBe(INDIA.factories);
    expect(sum((s) => s.output) / 15_327_166).toBeCloseTo(1, 4);
    expect(sum((s) => s.software ?? 0) / data.software).toBeCloseTo(1, 4);
  });
  it("has believable numbers", () => {
    for (const s of all) {
      expect(s.literacy).toBeGreaterThan(60); expect(s.literacy).toBeLessThanOrEqual(100);
      if (s.debt !== undefined) { expect(s.debt).toBeGreaterThan(0); expect(s.debt).toBeLessThan(70); }
      // Income per person is a bit smaller than GDP per person of the same year.
      if (s.gdp && s.income && s.gdpYear === s.incomeYear) { const ratio = s.income / ((s.gdp * 1e7) / s.people); expect(ratio).toBeGreaterThan(0.7); expect(ratio).toBeLessThan(1.15); }
      expect(s.top.reduce((n, [, share]) => n + share, 0)).toBeLessThanOrEqual(100);
      for (const [code] of s.top) expect(industryName(code)).not.toBe("Other goods");
    }
  });
  it("agrees between the two official industry tables", () => {
    const industries = data.industries as unknown as Record<string, { output: number; states: [string, number][] }>;
    for (const [state, s] of Object.entries(STATES)) {
      for (const [code, share] of s.top) {
        const other = industries[code].states.find(([c]) => c === state);
        if (other) expect(((share / 100) * s.output) / industries[code].output * 100).toBeCloseTo(other[1], 0);
      }
    }
  });
});

describe("maps of the states", () => {
  it("has one colour and one label for each step, and a different address for each map", () => {
    expect(new Set(metrics.map((m) => m.id)).size).toBe(metrics.length);
    for (const m of metrics) {
      expect(m.colors).toHaveLength(m.stops.length + 1);
      expect(m.labels).toHaveLength(m.colors.length);
      expect([...m.stops].sort((a, b) => a - b)).toEqual(m.stops);
      expect(rankStates(m).length).toBeGreaterThan(3);
      if (m.sector) expect(SECTORS.map((s) => s.id)).toContain(m.sector[0]);
    }
  });
  it("puts the right states first", () => {
    const first = (id: string) => rankStates(findMetric(id).metric)[0].name;
    expect([first("gdp"), first("people"), first("literacy"), first("factories"), first("software"), first("cars"), first("leather"), first("metals")])
      .toEqual(["Maharashtra", "Uttar Pradesh", "Mizoram", "Tamil Nadu", "Karnataka", "Maharashtra", expect.any(String), "Odisha"]);
  });
  it("opens the first map for strange addresses", () => {
    for (const id of ["", "constructor", "__proto__", "<b>"]) expect(findMetric(id).metric.id).toBe("gdp");
    for (const id of ["", "constructor", "__proto__", "ZZ"]) expect(stateOf(id)).toBeNull();
  });
  it("writes Indian numbers", () => {
    expect(formatPeople(242_859_000)).toBe("24.3 crore");
    expect(formatPeople(13_896_000)).toBe("1.39 crore");
    expect(formatPeople(70_000)).toBe("0.7 lakh");
    expect(formatCrore(4_531_518)).toBe("₹45.32 lakh crore");
    expect(formatCrore(8304)).toBe("₹8,304 crore");
    expect(formatIncome(69_321)).toBe("₹69,321");
    expect(formatIncome(380_906)).toBe("₹3.81 lakh");
  });
  it("draws each country of the world once: a shape or a dot", () => {
    expect(SHAPES.filter((s) => s.path && s.dot)).toEqual([]);
  });
});
