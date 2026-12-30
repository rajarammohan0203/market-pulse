import { Asset } from "@/lib/market";
import { Holding, isFund, rupeeRate } from "@/lib/stocks";
import { Loan } from "@/lib/loans";
import { readList, saveList } from "@/lib/storage";

// My Total Wealth: everything you own minus everything you owe. The numbers stay in this browser.

export const WEALTH_KINDS = [
  ["cash", "Bank account or cash", "bank"], ["fd", "Fixed deposit (FD)", "bank"], ["ppf", "PPF", "pension"], ["epf", "PF (EPF)", "pension"], ["nps", "NPS", "pension"],
  ["gold22", "Gold, 22K (jewellery)", "metal"], ["gold24", "Gold, 24K (coin, bar)", "metal"], ["silver", "Silver", "metal"],
  ["property", "House or land", "property"], ["other", "Something else", "other"],
] as const;
export type WealthKind = (typeof WEALTH_KINDS)[number][0];

export const GROUPS = {
  shares: "Shares and ETFs", funds: "Mutual funds", metal: "Gold and silver", bank: "Bank and deposits", pension: "PPF, PF and NPS", property: "House and land", other: "Other",
} as const;
export type GroupId = keyof typeof GROUPS;

export interface WealthItem {
  id: string;
  kind: WealthKind;
  name: string;
  /** Rupees. For gold and silver: grams. For a fixed deposit: the money that was put in. */
  amount: number;
  /** Fixed deposit only. */
  rate: number;
  years: number;
  /** Fixed deposit only: "2026-01-31", or "" when not typed. */
  start: string;
  /** When the user typed it, so an old number is easy to see. */
  at: number;
}

const KEY = "wealth";
export const MAX_ITEMS = 40;
export const MAX_MONEY = 1e11;
const DAY = 24 * 3600_000;

export const isMetal = (kind: WealthKind) => kind === "gold22" || kind === "gold24" || kind === "silver";
export const kindInfo = (kind: WealthKind) => WEALTH_KINDS.find(([id]) => id === kind)!;
const between = (n: number, high: number) => Number.isFinite(n) && n >= 0 && n <= high;
export const isWealthItem = (i: WealthItem) =>
  typeof i.id === "string" && typeof i.name === "string" && WEALTH_KINDS.some(([id]) => id === i.kind) && between(i.amount, MAX_MONEY) && between(i.rate, 20) && between(i.years, 20) &&
  typeof i.start === "string" && between(i.at, 1e14);
export const readWealth = () => readList<WealthItem>(KEY, isWealthItem).slice(0, MAX_ITEMS);
export const saveWealth = (items: WealthItem[]) => saveList(KEY, items);

/** Indian banks add the interest every three months. */
export function depositValue(item: Pick<WealthItem, "amount" | "rate" | "years" | "start">, now: number) {
  const start = Date.parse(`${item.start}T00:00:00`);
  if (!Number.isFinite(start) || !item.rate || start > now) return { value: item.amount, isDone: false };
  const passed = (now - start) / (365.25 * DAY);
  const isDone = item.years > 0 && passed >= item.years;
  return { value: item.amount * (1 + item.rate / 400) ** (4 * (isDone ? item.years : passed)), isDone };
}

const METAL_PRICE = { gold22: "xau22k", gold24: "xau", silver: "xag" } as const;

/** Rupees today. Null when the gold or silver price is not known. */
export function itemValue(item: WealthItem, assets: Asset[], now: number): number | null {
  if (item.kind === "gold22" || item.kind === "gold24" || item.kind === "silver") {
    const price = assets.find((a) => a.id === METAL_PRICE[item.kind as keyof typeof METAL_PRICE])?.price ?? null;
    return price === null ? null : price * item.amount;
  }
  return item.kind === "fd" ? depositValue(item, now).value : item.amount;
}

export function wealthOf(items: WealthItem[], holdings: Holding[], assets: Asset[], loans: Loan[], now: number) {
  const sums = new Map<GroupId, number>();
  const add = (group: GroupId, value: number) => sums.set(group, (sums.get(group) ?? 0) + value);
  let missing = 0;
  let isLoading = false;
  for (const holding of holdings) {
    if (!holding.quantity) continue;
    const asset = assets.find((a) => a.id === holding.id);
    const rate = rupeeRate(asset, assets);
    if (!asset || asset.price === null || rate === null) {
      missing++;
      isLoading ||= !asset || asset.status === "loading";
      continue;
    }
    add(isFund(holding.id) ? "funds" : "shares", holding.quantity * asset.price * rate);
  }
  for (const item of items) {
    if (!item.amount) continue;
    const value = itemValue(item, assets, now);
    if (value === null) {
      missing++;
      isLoading ||= assets.some((a) => a.id === "xau" && a.status === "loading");
    } else add(kindInfo(item.kind)[2], value);
  }
  const owned = [...sums.values()].reduce((sum, v) => sum + v, 0);
  const owed = loans.reduce((sum, loan) => sum + loan.balance, 0);
  const groups = (Object.keys(GROUPS) as GroupId[]).filter((id) => sums.get(id)).map((id) => ({ id, name: GROUPS[id], value: sums.get(id)!, percent: (sums.get(id)! / owned) * 100 }))
    .sort((a, b) => b.value - a.value);
  const quick = items.filter((i) => i.kind === "cash" || i.kind === "fd").reduce((sum, i) => sum + (itemValue(i, assets, now) ?? 0), 0);
  return { groups, owned, owed, net: owned - owed, quick, missing, isLoading };
}
export type Wealth = ReturnType<typeof wealthOf>;

const FALLS = "If this has a bad year, most of your money has a bad year.";
const ONE_PLACE: Record<GroupId, string> = {
  shares: FALLS, funds: FALLS, metal: FALLS, other: FALLS,
  property: "A house is hard to sell quickly, so keep other savings too.",
  bank: "It is safe and easy to reach, but over many years prices can rise as fast as the interest.",
  pension: "It is safe, but you cannot take it out at any time.",
};

/** Short facts. They describe, and never tell what to buy. */
export function wealthFacts({ groups, owned, owed, quick }: Wealth): string[] {
  if (!owned) return [];
  const facts: string[] = [];
  const share = (value: number) => `${Math.round((value / owned) * 100)}%`;
  const first = groups[0];
  if (first.percent >= 60) facts.push(`${share(first.value)} is in one place: ${first.name}. ${ONE_PLACE[first.id]}`);
  if (owed > owned) facts.push("You owe more than you own. That is normal in the first years of a home loan, but pay costly loans first.");
  else if (owed > 0) facts.push(`Loans are ${share(owed)} of what you own.`);
  facts.push(quick > 0 ? `${share(quick)} is money that you can use quickly (bank and deposits).` : "You have not added any bank money or deposit. That is the money that helps in an emergency.");
  return facts;
}

// ── How it grows ────────────────────────────────────────────

const PAST = "wealth-history";
export interface PastWealth { month: string; net: number }
export const readPast = () => readList<PastWealth>(PAST, (p) => /^\d{4}-\d{2}$/.test(p.month) && Number.isFinite(p.net));

/** One number per month, the newest one of that month. */
export function rememberWealth(past: PastWealth[], net: number, now: number): PastWealth[] {
  const day = new Date(now);
  const month = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`;
  const next = [...past.filter((p) => p.month !== month), { month, net: Math.round(net) }].sort((a, b) => a.month.localeCompare(b.month)).slice(-60);
  saveList(PAST, next);
  return next;
}
