import { beforeEach, describe, expect, it } from "vitest";
import { Goal, monthsLeft, partsOf, pathOf, planOf, readGoals, returnsFor, roundUp, saveGoals, shareOf, sipFor, valueAfter } from "@/lib/goals";

const now = new Date(2026, 11, 29).getTime();
const goal = (more: Partial<Goal> = {}): Goal => ({ id: "a", name: "House", amount: 2_000_000, years: 8, since: now, have: 0, inflation: 6, stepUp: 0, ...more });
beforeEach(() => localStorage.clear());

describe("goal planner", () => {
  it("knows how money grows", () => {
    expect(valueAfter(100_000, 0, 10, 0, 12)).toBeCloseTo(110_000);
    expect(valueAfter(0, 1000, 0, 0, 24)).toBe(24_000);
    expect(valueAfter(0, 1000, 0, 10, 24)).toBeCloseTo(12_000 + 13_200); // 10% more in the second year
  });
  it("finds the monthly amount that reaches the target exactly", () => {
    for (const [have, percent, step, months] of [[0, 10, 0, 96], [300_000, 7.5, 10, 100], [0, 0, 0, 5], [0, -5, 5, 40]]) {
      expect(valueAfter(have, sipFor(2e6, have, percent, step, months), percent, step, months)).toBeCloseTo(2e6, 2);
    }
    expect(sipFor(100, 1000, 5, 0, 12)).toBe(0);
    expect(sipFor(100, 40, 5, 0, 0)).toBe(60);
  });
  it("plans 20 lakh in 8 years", () => {
    const plan = planOf(goal(), now);
    expect(plan.months).toBe(96);
    expect(plan.target).toBeCloseTo(2_000_000 * 1.06 ** 8);
    expect(plan.shares).toBe(60);
    expect(plan.cases[1].end).toBeGreaterThanOrEqual(plan.target);
    expect(plan.cases[0].end).toBeLessThan(plan.target);
    expect(plan.cases[0].sip).toBeGreaterThan(plan.cases[1].sip);
    expect(plan.cases[2].sip).toBeLessThan(plan.cases[1].sip);
    const path = pathOf(goal(), plan);
    expect(path).toHaveLength(9);
    expect(path[0]).toEqual({ month: 0, paid: 0, worst: 0, middle: 0 });
    expect(path.at(-1)!.paid).toBe(plan.sip * 96);
  });
  it("lets the time get shorter by itself", () => {
    const since = new Date(2026, 0, 31).getTime();
    expect(monthsLeft({ years: 8, since }, new Date(2026, 1, 28).getTime())).toBe(96); // not a full month yet
    expect(monthsLeft({ years: 8, since }, new Date(2027, 1, 1).getTime())).toBe(84);
    expect(monthsLeft({ years: 1, since }, new Date(2030, 0, 1).getTime())).toBe(0);
    expect(monthsLeft({ years: 1, since }, new Date(2020, 0, 1).getTime())).toBe(12); // a wrong clock
  });
  it("takes less risk when there is less time", () => {
    const shares = [1, 2.9, 3, 5, 7, 10, 40].map(shareOf);
    expect(shares).toEqual([0, 0, 20, 40, 60, 80, 80]);
    for (let months = 1; months <= 480; months++) {
      const { worst, middle, good } = returnsFor(months);
      expect(worst).toBeLessThan(middle);
      expect(middle).toBeLessThan(good);
      expect(good).toBeLessThan(15); // nothing that sounds like a promise
      expect(partsOf(months).reduce((sum, p) => sum + p.percent, 0)).toBe(100);
    }
  });
  it("rounds up to amounts that people use", () => {
    expect([0, 1, 951, 4861, 19_950, 20_100].map(roundUp)).toEqual([0, 50, 1000, 4900, 20_000, 20_500]);
  });
  it("ignores damaged saved goals", () => {
    localStorage.setItem("goals", JSON.stringify([goal(), null, 5, { id: "x" }, goal({ amount: -1 }), goal({ years: 1e9 }), { ...goal(), name: 7 }]));
    expect(readGoals()).toEqual([goal()]);
    saveGoals([goal({ id: "b" })]);
    expect(readGoals()[0].id).toBe("b");
  });
});
