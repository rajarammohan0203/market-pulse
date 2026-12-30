import { Asset, formatPercent } from "@/lib/market";
import { NewsAlert } from "@/lib/news";
import { Holding, isFund, totalOf, valueOf } from "@/lib/stocks";

/** When to warn about falling prices, in %. 0 means off. */
export interface FallRules {
  /** One of my stocks falls this much in one day. */
  day: number;
  /** One of my stocks is this much below my buy price. */
  stock: number;
  /** All my stocks together are this much below what I paid. */
  total: number;
  /** Big news, results and dividends of my companies. */
  news: boolean;
}

export const DEFAULT_RULES: FallRules = { day: 10, stock: 0, total: 0, news: true };
export const FALL_STEPS = [5, 10, 15, 20];
export const MAX_FALL = 95;
const BIG_FALL = 10; // from here on the server warns everybody, with the same id
const SHOWN_FOR = 48 * 3600_000;

const toRule = (value: unknown, other: number) => (typeof value === "number" && value >= 0 && value <= MAX_FALL ? value : other);
/** Damaged or strange saved data gives the normal rules. */
export const cleanRules = (saved: unknown): FallRules => {
  const s = (typeof saved === "object" && saved ? saved : {}) as Partial<FallRules>;
  return { day: toRule(s.day, DEFAULT_RULES.day), stock: toRule(s.stock, 0), total: toRule(s.total, 0), news: s.news !== false };
};

const owned = (holdings: Holding[], assets: Asset[]) =>
  holdings.flatMap((holding) => {
    const asset = assets.find((a) => a.id === holding.id);
    return asset ? [{ holding, asset }] : [];
  });

/** Falls of one day, also for stocks that the user only follows. */
export const dayFalls = (holdings: Holding[], assets: Asset[], limit: number, now: number): NewsAlert[] =>
  limit <= 0 ? [] : owned(holdings, assets).flatMap(({ asset: a }) => {
    // A price that is some minutes old is fine here: the fall happened. Otherwise the warning would come and go.
    if ((a.status !== "live" && a.status !== "stale") || a.changePercent === null || a.changePercent > -limit || !a.asOf || now - a.asOf > SHOWN_FOR) return [];
    const isBig = a.changePercent <= -BIG_FALL;
    return [{
      id: `${isBig ? "fall" : "dip"}:${a.id}:${new Date(a.asOf).toISOString().slice(0, 10)}`, kind: isBig ? "fall" as const : "mine" as const,
      assetId: a.id, source: isFund(a.id) ? "AMFI" : "Yahoo Finance", time: a.asOf, title: `${a.name} fell ${Math.abs(a.changePercent).toFixed(1)}% in one day`,
    }];
  });

export interface Loss { key: string; percent: number; limit: number; title: string; assetId?: string }

/**
 * How far everything is below the buy price. Null in "total" means: some prices are still on their way,
 * so nothing can be said yet. Without this, half loaded prices would look like a crash.
 */
export function lossesOf(holdings: Holding[], assets: Asset[], rules: FallRules): Loss[] {
  const bought = owned(holdings, assets).filter(({ holding }) => holding.quantity > 0);
  const list: Loss[] = bought.flatMap(({ holding, asset }) => {
    const result = asset.status === "live" ? valueOf(holding, asset.price) : null;
    return result ? [{ key: asset.id, percent: result.percent, limit: rules.stock, assetId: asset.id, title: `${asset.name} is ${Math.abs(result.percent).toFixed(1)}% below your buy price` }] : [];
  });
  const total = totalOf(holdings, assets);
  if (total.invested > 0 && !bought.some(({ asset }) => asset.status === "loading") && bought.some(({ asset }) => asset.status === "live")) {
    list.push({ key: "total", percent: total.percent, limit: rules.total, title: `Your stocks together are ${Math.abs(total.percent).toFixed(1)}% below what you paid` });
  }
  return list;
}

/** key and limit -> since when it is below the limit. */
export type Since = Record<string, number>;
const keyOf = (loss: Loss) => `${loss.key}|${loss.limit}`;
const isBelow = (loss: Loss) => loss.limit > 0 && loss.percent <= -loss.limit;

/** Remembers when each loss began. It ends only one point above the limit, so a price that jumps around the limit warns once. */
export function nextSince(old: Since, losses: Loss[], ids: string[], now: number): Since {
  const known = new Map(losses.map((loss) => [keyOf(loss), loss]));
  const next: Since = {};
  for (const [key, time] of Object.entries(old)) {
    const loss = known.get(key);
    // No price right now: keep it. Sold, or another limit: forget it.
    const isWaiting = !losses.some((l) => l.key === key.split("|")[0]) && [...ids, "total"].includes(key.split("|")[0]);
    if (loss ? loss.percent <= -loss.limit + 1 : isWaiting) next[key] = time;
  }
  for (const loss of losses) if (isBelow(loss)) next[keyOf(loss)] ??= now;
  const isSame = Object.keys(next).length === Object.keys(old).length && Object.keys(next).every((key) => key in old);
  return isSame ? old : next;
}

export const lossAlerts = (losses: Loss[], since: Since): NewsAlert[] =>
  losses.filter((loss) => isBelow(loss) && since[keyOf(loss)]).map((loss) => ({
    id: `loss:${keyOf(loss)}:${since[keyOf(loss)]}`, kind: "mine", source: `Your limit: ${formatPercent(-loss.limit)}`, time: since[keyOf(loss)], title: loss.title,
    ...(loss.assetId ? { assetId: loss.assetId } : { page: "my-stocks" as const }),
  }));
