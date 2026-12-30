import data from "@/data/goals.json";
import { readList, saveList } from "@/lib/storage";

// The Goal Planner: how much to invest every month for a goal.
// The returns are not guesses. They are what monthly investing really gave since 2006, see scripts/update-goals.js.

export interface Goal {
  id: string;
  name: string;
  /** What it costs today, in rupees. */
  amount: number;
  /** Asked when the goal was made. The time that is left gets shorter by itself. */
  years: number;
  /** When the years were typed. */
  since: number;
  /** Money that is already there for this goal. */
  have: number;
  /** How much the price of the goal rises each year, in %. */
  inflation: number;
  /** How much more you invest each year, in %. */
  stepUp: number;
}

const KEY = "goals";
export const MAX_GOALS = 8;
export const MAX_YEARS = 40;
export const MAX_AMOUNT = 1e10;
export const MAX_PERCENT = 25;

export const GOAL_NAMES = ["House", "Children's education", "Wedding", "Car", "Travel", "Retirement", "Other goal"];

const between = (n: number, low: number, high: number) => Number.isFinite(n) && n >= low && n <= high;
export const isGoal = (g: Goal) =>
  typeof g.id === "string" && typeof g.name === "string" && between(g.amount, 0, MAX_AMOUNT) && between(g.have, 0, MAX_AMOUNT) && between(g.years, 0, MAX_YEARS) &&
  between(g.since, 0, 1e14) && between(g.inflation, 0, MAX_PERCENT) && between(g.stepUp, 0, MAX_PERCENT);
export const readGoals = () => readList<Goal>(KEY, isGoal).slice(0, MAX_GOALS).map((g) => ({ ...g, name: g.name.slice(0, 40) }));
export const saveGoals = (goals: Goal[]) => saveList(KEY, goals);

/** Full months that are left. A goal of 8 years has 95 months left after the first month. */
export function monthsLeft(goal: Pick<Goal, "years" | "since">, now: number) {
  const start = new Date(goal.since);
  const today = new Date(now);
  let passed = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth();
  if (today.getDate() < start.getDate()) passed--;
  return Math.max(0, Math.round(goal.years * 12) - Math.max(0, passed));
}

/** How much of the money goes into shares. Less time means fewer shares, because a fall needs years to recover. */
export const shareOf = (years: number) => (years < 3 ? 0 : years < 5 ? 20 : years < 7 ? 40 : years < 10 ? 60 : 80);

export const HISTORY = { from: data.from, to: data.to };
const RETURNS = data.returns as unknown as Record<string, [worst: number, middle: number, good: number][]>;

/** Return a year in % for this time: the worst start month since 2006, the middle one, and one of the best tenth. */
export function returnsFor(months: number) {
  const years = months / 12;
  const rows = RETURNS[shareOf(years)];
  const [worst, middle, good] = rows[Math.min(rows.length, Math.max(1, Math.floor(years))) - 1];
  return { worst, middle, good };
}

const monthly = (percent: number) => (1 + percent / 100) ** (1 / 12) - 1;

/** Money at the end. The monthly amount is paid at the start of each month and rises once a year. */
export function valueAfter(have: number, sip: number, percent: number, stepUp: number, months: number) {
  const rate = monthly(percent);
  let value = have;
  let pay = sip;
  for (let month = 0; month < months; month++) {
    if (month > 0 && month % 12 === 0) pay *= 1 + stepUp / 100;
    value = (value + pay) * (1 + rate);
  }
  return value;
}

/** The first monthly amount that reaches the target. 0 when the money that is there is enough. */
export function sipFor(target: number, have: number, percent: number, stepUp: number, months: number) {
  if (months < 1) return Math.max(0, target - have);
  const missing = target - valueAfter(have, 0, percent, stepUp, months);
  return missing <= 0 ? 0 : missing / valueAfter(0, 1, percent, stepUp, months);
}

/** Rounded up to a number that people really set up: 4,861 -> 4,900 */
export const roundUp = (amount: number) => {
  const step = amount < 1000 ? 50 : amount < 20_000 ? 100 : 500;
  return Math.ceil(Math.round(amount) / step) * step;
};

export function planOf(goal: Goal, now: number) {
  const months = monthsLeft(goal, now);
  const years = months / 12;
  const target = goal.amount * (1 + goal.inflation / 100) ** years;
  const returns = returnsFor(months);
  const sip = roundUp(sipFor(target, goal.have, returns.middle, goal.stepUp, months));
  const end = (percent: number) => valueAfter(goal.have, sip, percent, goal.stepUp, months);
  return {
    months, target, shares: shareOf(years), sip,
    cases: (["worst", "middle", "good"] as const).map((id) => ({ id, percent: returns[id], sip: roundUp(sipFor(target, goal.have, returns[id], goal.stepUp, months)), end: end(returns[id]) })),
  };
}
export type Plan = ReturnType<typeof planOf>;

/** For the chart: one point per year (or per month for a short goal). */
export function pathOf(goal: Goal, plan: Plan) {
  const step = plan.months > 24 ? 12 : 1;
  const at = [...Array(Math.floor(plan.months / step)).keys()].map((i) => i * step);
  return [...at, plan.months].map((month) => {
    const value = (percent: number) => Math.round(valueAfter(goal.have, plan.sip, percent, goal.stepUp, month));
    return { month, paid: value(0), worst: value(plan.cases[0].percent), middle: value(plan.cases[1].percent) };
  });
}

export interface Part {
  name: string;
  percent: number;
  why: string;
  /** Page of the funds of this type. */
  group: string;
}

/** Types of fund, never one fund. The app may explain, but only a registered adviser may tell you what to buy. */
export function partsOf(months: number): Part[] {
  const years = months / 12;
  const shares = shareOf(years);
  const calm: Part = years < 3
    ? { name: "Liquid fund, or a fixed deposit", percent: 100, group: "liquid", why: "You need the money soon, so it must not fall." }
    : { name: "Bond fund, or PPF and fixed deposit", percent: 100 - shares, group: "bonds", why: "The calm part. It grows slowly and holds you up when shares fall." };
  if (!shares) return [calm];
  const index: Part = { name: "Index fund", percent: shares, group: "index", why: "Owns the 50 or 100 biggest Indian companies, for a very low fee." };
  if (shares <= 40) return [index, calm];
  return [
    { ...index, percent: shares / 2 },
    { name: "Flexi cap fund", percent: shares / 2, group: "flexi", why: "A manager picks large, medium and small companies." },
    calm,
  ];
}
