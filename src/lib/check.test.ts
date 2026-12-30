import { afterEach, describe, expect, it } from "vitest";
import { Answers, LEVELS, QUESTIONS, isDone, levelOf, nextSteps, questionsFor, readCheck, saveCheck, scoreOf } from "./check";
import { NAV_ITEMS } from "./nav";

const pick = (best: boolean): Answers => Object.fromEntries(QUESTIONS.map((q) => {
  const points = q.options.map((o) => o.points ?? -1);
  const i = best ? points.indexOf(q.max) : points.indexOf(0);
  return [q.id, q.isMulti ? [i] : i];
}));
afterEach(() => localStorage.clear());

describe("money health check", () => {
  it("has questions that give 100 points together, and links that exist", () => {
    expect(QUESTIONS.reduce((sum, q) => sum + q.max, 0)).toBe(100);
    for (const q of QUESTIONS) {
      expect(Math.max(...q.options.map((o) => o.points ?? 0)), q.id).toBe(q.max);
      expect(NAV_ITEMS.some((item) => item.id === q.todo.link.section), q.id).toBe(true);
    }
  });
  it("gives 100 for the best and 0 for the worst answers", () => {
    expect(scoreOf(pick(true))).toBe(100);
    expect(nextSteps(pick(true))).toEqual([]);
    expect(scoreOf(pick(false))).toBe(0);
    expect(nextSteps(pick(false)).map((s) => s.id)).toEqual(["emergency", "loans", "emi"]);
  });
  it("leaves out questions that do not fit, and EMIs without loans", () => {
    const single = { ...pick(true), term: 3, family: 3 };
    expect(scoreOf(single)).toBe(100);
    const free = { ...pick(true) };
    delete free.emi;
    expect(questionsFor(free).some((q) => q.id === "emi")).toBe(false);
    expect(isDone(free)).toBe(true);
    expect(scoreOf(free)).toBe(100);
    expect(isDone({ ...free, loans: [4] })).toBe(false); // a home loan needs the EMI question
  });
  it("counts the worst loan, and puts big holes before small ones", () => {
    const answers = { ...pick(true), emi: 3, loans: [4, 0], emergency: 2 };
    expect(scoreOf(answers)).toBe(84);
    expect(nextSteps(answers).map((s) => s.id)).toEqual(["loans", "emergency"]);
    expect(nextSteps({ ...pick(true), emi: 3, loans: [4, 5] })).toEqual([]); // a normal home loan is fine
  });
  it("reads only real saved answers", () => {
    saveCheck({ answers: pick(false), at: 1, previous: 50 });
    expect(readCheck()).toMatchObject({ at: 1, previous: 50 });
    for (const bad of ["{", "null", "[]", '{"answers":{}}', '{"answers":null,"at":1}', JSON.stringify({ answers: { ...pick(true), health: 99 }, at: 1 }), JSON.stringify({ answers: { ...pick(true), loans: [] }, at: 1 }), JSON.stringify({ answers: { ...pick(true), loans: "0" }, at: 1 }), JSON.stringify({ answers: { ...pick(true), health: "map" }, at: 1 })]) {
      localStorage.setItem("money-check", bad);
      expect(readCheck(), bad).toBeNull();
    }
    localStorage.setItem("money-check", JSON.stringify({ answers: pick(true), at: 1, previous: "<b>" }));
    expect(readCheck()!.previous).toBeNull();
  });
  it("has a level for every score", () => {
    for (let s = 0; s <= 100; s++) expect(LEVELS).toContain(levelOf(s));
    expect([39, 40, 60, 80].map((s) => levelOf(s).name)).toEqual(["Start with the basics", "Needs work", "Good start", "Strong"]);
  });
});
