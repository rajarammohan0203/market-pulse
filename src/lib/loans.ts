// The Loan Planner: which loan to pay first, and what a little extra money every month changes.

import { readList } from "@/lib/storage";

export const LOAN_KINDS = [
  ["home", "Home loan"], ["car", "Car or bike loan"], ["education", "Education loan"], ["personal", "Personal loan"], ["gold", "Gold loan"],
  ["card", "Credit card bill"], ["app", "Loan app or pay later"], ["other", "Other EMI"],
] as const;
export type LoanKind = (typeof LOAN_KINDS)[number][0];
export const kindName = (kind: LoanKind) => LOAN_KINDS.find(([id]) => id === kind)![1];

export interface Loan {
  id: string;
  kind: LoanKind;
  /** What is still to pay, in rupees. */
  balance: number;
  /** Interest in % a year. */
  rate: number;
  /** What is paid every month. */
  emi: number;
}

export const MAX_LOANS = 12;
export const MAX_MONEY = 1e10;
export const MAX_RATE = 100;
const MAX_MONTHS = 600;

export const isLoan = (loan: Loan) =>
  typeof loan.id === "string" && LOAN_KINDS.some(([id]) => id === loan.kind) && [loan.balance, loan.rate, loan.emi].every((n) => Number.isFinite(n) && n >= 0) &&
  loan.balance <= MAX_MONEY && loan.emi <= MAX_MONEY && loan.rate <= MAX_RATE;

/** The loans that the Loan Planner saved in this browser. */
export const LOANS_KEY = "loans";
export const readLoans = <T extends Loan = Loan>() => readList<T>(LOANS_KEY, isLoan).slice(0, MAX_LOANS);

export const interestOf = (loan: Loan) => (loan.balance * loan.rate) / 1200;
/** The payment is smaller than the interest, so the loan never ends. */
export const isGrowing = (loan: Loan) => loan.balance > 0 && loan.emi <= interestOf(loan);
/** Highest interest first: that saves the most money. */
export const inOrder = (loans: Loan[]) => [...loans].filter((l) => l.balance > 0).sort((a, b) => b.rate - a.rate || a.balance - b.balance);

export interface Payoff {
  /** Null: not finished within 50 years. */
  months: number | null;
  interest: number;
  /** Loan id -> the month in which it ends. */
  ends: Map<string, number>;
}

/**
 * Month by month. With `isSmart`, the extra money goes to the loan with the highest interest,
 * and the EMI of a finished loan is used for the next one.
 */
export function payOff(loans: Loan[], extra = 0, isSmart = false): Payoff {
  const open = inOrder(loans).map((loan) => ({ ...loan }));
  const budget = open.reduce((sum, loan) => sum + loan.emi, 0) + extra;
  const ends = new Map<string, number>();
  let interest = 0;
  for (let month = 1; month <= MAX_MONTHS; month++) {
    let spent = 0;
    for (const loan of open) {
      if (loan.balance <= 0) continue;
      const cost = interestOf(loan);
      interest += cost;
      const paid = Math.min(loan.emi, loan.balance + cost);
      loan.balance += cost - paid;
      spent += paid;
    }
    let free = isSmart ? budget - spent : 0;
    for (const loan of open) {
      if (free <= 0) break;
      const paid = Math.min(free, loan.balance);
      loan.balance -= paid;
      free -= paid;
    }
    for (const loan of open) {
      if (loan.balance > 0.005 || ends.has(loan.id)) continue;
      loan.balance = 0;
      ends.set(loan.id, month);
    }
    if (ends.size === open.length) return { months: open.length ? month : 0, interest, ends };
  }
  return { months: null, interest, ends };
}

/** 30 -> "2 years 6 months" */
export function inYears(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const text = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? "" : "s"}` : "");
  return [text(years, "year"), text(rest, "month")].filter(Boolean).join(" ") || "0 months";
}

/** How heavy the EMIs are. Above about 40% most banks see a risk. */
export const emiLevel = (share: number) => (share <= 20 ? "light" : share <= 40 ? "ok" : "heavy");
