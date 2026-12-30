import { describe, expect, it } from "vitest";
import { Loan, emiLevel, inOrder, inYears, isGrowing, isLoan, payOff } from "./loans";

const loan = (id: string, balance: number, rate: number, emi: number): Loan => ({ id, kind: "home", balance, rate, emi });

describe("loan planner", () => {
  it("agrees with the EMI formula of the banks", () => {
    // ₹10 lakh at 9% for 20 years has an EMI of ₹8,997.26 and ₹11,59,342 interest.
    const result = payOff([loan("a", 1e6, 9, 8997.26)]);
    expect(result.months).toBe(240);
    expect(result.interest).toBeCloseTo(1_159_342, -2);
  });
  it("works without interest", () => expect(payOff([loan("a", 12_000, 0, 1000)])).toMatchObject({ months: 12, interest: 0 }));
  it("puts extra money into the costliest loan and then moves on", () => {
    const loans = [loan("home", 3e6, 8.5, 30_000), loan("card", 80_000, 42, 5000)];
    expect(inOrder(loans).map((l) => l.id)).toEqual(["card", "home"]);
    const now = payOff(loans);
    const plan = payOff(loans, 5000, true);
    expect(plan.ends.get("card")!).toBeLessThan(now.ends.get("card")!);
    expect(plan.months!).toBeLessThan(now.months!);
    expect(plan.interest).toBeLessThan(now.interest);
    // Moving the finished EMI on helps even without extra money.
    expect(payOff(loans, 0, true).interest).toBeLessThan(now.interest);
  });
  it("says when a loan never ends", () => {
    const card = loan("card", 100_000, 42, 3000);
    expect(isGrowing(card)).toBe(true);
    expect(payOff([card]).months).toBeNull();
    expect(payOff([card], 5000, true).months).toBeGreaterThan(0);
  });
  it("handles nothing, and very big numbers, quickly", () => {
    expect(payOff([])).toMatchObject({ months: 0, interest: 0 });
    expect(Number.isFinite(payOff(Array.from({ length: 12 }, (_, i) => loan(String(i), 1e10, 100, 1)), 1, true).interest)).toBe(true);
  });
  it("keeps strange saved data out", () => {
    expect(isLoan(loan("a", 1, 1, 1))).toBe(true);
    for (const bad of [{}, loan("a", -1, 1, 1), loan("a", 1, 500, 1), loan("a", 1e12, 1, 1), loan("a", NaN, 1, 1), { ...loan("a", 1, 1, 1), kind: "<b>" }, { ...loan("a", 1, 1, 1), balance: "5" }]) expect(isLoan(bad as Loan)).toBe(false);
  });
  it("writes months as years, and says how heavy the EMIs are", () => {
    expect([1, 12, 30, 0].map(inYears)).toEqual(["1 month", "1 year", "2 years 6 months", "0 months"]);
    expect([20, 40, 41].map(emiLevel)).toEqual(["light", "ok", "heavy"]);
  });
});
