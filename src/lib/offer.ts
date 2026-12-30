import { SalaryCountry, atBank, samePower } from "@/lib/salary";
import { takeHome } from "@/lib/tax";

// Is a job offer in another country better than the salary in India? All results are per month.

export interface OfferInput {
  /** Yearly salary in India before tax. */
  salary: number;
  hasPf: boolean;
  /** Monthly living costs in India. */
  costs: number;
  /** Monthly EMIs and card bills in India. They must be paid in rupees after moving too. */
  emis: number;
  code: string;
  /** Yearly offer before tax, in the money of that country. */
  offer: number;
  /** Yearly pay after tax, typed by the user. Used only for countries without tax rules here. */
  netThere?: number;
  /** Monthly living costs there. 0 means: estimate them from average prices. */
  costsThere: number;
}

export interface OfferResult {
  net: number;
  left: number;
  providentFund: number;
  netThere: number;
  costsThere: number;
  /** The Indian EMIs in the money of that country. Null without an exchange rate. */
  emisThere: number | null;
  isCostGuess: boolean;
  leftThere: number;
  /** In rupees at today's exchange rate. Null without a rate. */
  leftThereInRupees: number | null;
  /** The take-home pay there buys as much as this in India. */
  feelsLike: number;
  /** The yearly offer that leaves the same rupees as now. Null when we cannot work it out. */
  fairOffer: number | null;
}

/** The smallest yearly salary that gives this take-home pay. */
export function grossFor(code: string, net: number): number | null {
  if (!takeHome(code, 1) || !Number.isFinite(net)) return null;
  if (net <= 0) return 0;
  let low = 0;
  let high = net;
  for (let i = 0; i < 20 && takeHome(code, high)!.net < net; i++) high *= 2;
  if (takeHome(code, high)!.net < net) return null;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (takeHome(code, middle)!.net < net) low = middle;
    else high = middle;
  }
  return high;
}

/** One clear sentence. Saving in rupees and daily life can point in different directions. `more` is null without an exchange rate. */
export function verdictOf(net: number, feelsLike: number, more: number | null, isSame: boolean) {
  const life = feelsLike > net * 1.05 ? 1 : feelsLike < net * 0.95 ? -1 : 0;
  if (more === null) return life > 0 ? "Daily life would be better there." : life < 0 ? "Daily life would be simpler there." : "Daily life would be about the same.";
  const saving = isSame ? 0 : more > 0 ? 1 : -1;
  if (saving > 0) return life < 0 ? "Good for saving, but daily life is simpler than now." : life > 0 ? "Better for saving and for daily life." : "Better for saving, with about the same daily life.";
  if (saving < 0) return life > 0 ? "Daily life is better, but you save less than now." : life < 0 ? "You save less, and daily life is simpler too." : "About the same daily life, but you save less.";
  return life > 0 ? "You save the same, and daily life is better." : life < 0 ? "You save the same, but daily life is simpler." : "About the same as now.";
}

/** An estimate should not look exact: 74184 -> 74000. */
export const roundEstimate = (value: number) => {
  const step = Math.abs(value) >= 10_000 ? 1000 : 100;
  return Math.round(value / step) * step;
};

/** 83241 -> 83300. Rounded up, because the number is only an estimate. */
export function roundUp(value: number) {
  if (!(value > 0)) return 0;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 2);
  return Math.ceil(value / step) * step;
}

export function compareOffer(input: OfferInput, home: SalaryCountry, there: SalaryCountry): OfferResult | null {
  const pay = takeHome("IND", input.salary, { pf: input.hasPf });
  const yearThere = takeHome(input.code, input.offer)?.net ?? input.netThere ?? 0;
  if (!pay || !(input.salary > 0) || !(yearThere > 0)) return null;
  const net = pay.net / 12;
  const netThere = yearThere / 12;
  const left = net - input.costs - input.emis;
  const isCostGuess = !(input.costsThere > 0);
  const costsThere = isCostGuess ? samePower(input.costs, home, there) : input.costsThere;
  const emisThere = input.emis > 0 ? atBank(input.emis, home, there) : 0;
  const leftThere = netThere - costsThere - (emisThere ?? 0);
  const goal = atBank(left, home, there);
  return {
    net, left, providentFund: pay.lines.find((line) => line.name.startsWith("Provident"))?.amount ?? 0, netThere, costsThere, emisThere, isCostGuess, leftThere,
    leftThereInRupees: atBank(leftThere, there, home), feelsLike: samePower(netThere, there, home),
    fairOffer: goal === null || emisThere === null ? null : grossFor(input.code, (goal + costsThere + emisThere) * 12),
  };
}
