import { usId } from "../../server/us.js";
import { ASSETS, Asset, AssetInfo } from "@/lib/market";

// Companies the user adds. Their id is the Yahoo name, such as "KTKBANK.NS" (NSE) or "XYZ.BO" (BSE).
// US shares and mutual funds have our own endings: "SHOP.US" and "122639.MF" (the AMFI number).

export type StockMarket = "IN" | "US";

export interface FoundStock {
  id: string;
  symbol: string;
  name: string;
  exchange: string;
}

/** What the user bought. 0 means "only following". */
export interface Holding {
  id: string;
  quantity: number;
  buyPrice: number;
}

export const isFund = (id: string) => /^\d{1,7}\.MF$/.test(id);
export const isAddedStock = (id: string) => /^[A-Z0-9&-]{1,20}\.(NS|BO|US)$/.test(id) || isFund(id);

export const infoFor = (id: string): AssetInfo => {
  if (isFund(id)) return { id, name: `Fund ${parseInt(id, 10)}`, symbol: "Mutual fund", category: "funds", unit: "₹" };
  const symbol = id.replace(/\.(NS|BO|US)$/, "");
  return id.endsWith(".US") ? { id, name: symbol, symbol, category: "us-stocks", unit: "$" } : { id, name: symbol, symbol, category: "stocks", unit: "₹" };
};

/** The app already has the Nifty 100 and the US list. Use those instead of adding them a second time. */
export const knownId = (stock: { id: string; symbol: string } & Partial<FoundStock>) =>
  ASSETS.find((a) => (stock.id.endsWith(".US") ? a.id === usId(stock.symbol) : a.category === "stocks" && a.symbol === stock.symbol))?.id ?? stock.id;

/**
 * The Nifty 100 and US lists change. A saved "HCLTECH.NS" becomes "hcltech" when the company joins the list,
 * and a saved "hcltech" becomes "HCLTECH.NS" when it leaves, so nobody loses a saved stock.
 */
export function currentId(id: string) {
  if (isFund(id)) return id;
  if (isAddedStock(id)) return knownId(infoFor(id));
  const outside = id.startsWith("us-") ? `${id.slice(3).toUpperCase()}.US` : `${id.toUpperCase()}.NS`;
  return ASSETS.some((a) => a.id === id) || !isAddedStock(outside) ? id : outside;
}

export function valueOf(holding: Holding, price: number | null | undefined) {
  const invested = holding.quantity * holding.buyPrice;
  if (!invested || price === null || price === undefined) return null;
  const value = holding.quantity * price;
  return { invested, value, profit: value - invested, percent: ((value - invested) / invested) * 100 };
}

const RATES: Record<string, string> = { $: "usd-inr", "₩": "krw-inr" };

/** Rupees for one unit of this price. Null when the dollar or won rate is not known. */
export const rupeeRate = (asset: Asset | undefined, assets: Asset[]) =>
  asset && RATES[asset.unit] ? assets.find((a) => a.id === RATES[asset.unit])?.price ?? null : 1;

/** Totals in rupees, at today's exchange rate, for shares with a known price. "missing" counts the ones we had to leave out. */
export function totalOf(holdings: Holding[], assets: Asset[]) {
  let invested = 0;
  let value = 0;
  let missing = 0;
  let today = 0;
  for (const holding of holdings) {
    if (!holding.quantity) continue;
    const asset = assets.find((a) => a.id === holding.id);
    const result = valueOf(holding, asset?.price);
    const rate = rupeeRate(asset, assets);
    if (!result || rate === null) { missing++; continue; }
    invested += result.invested * rate;
    value += result.value * rate;
    today += holding.quantity * (asset?.change ?? 0) * rate;
  }
  return { invested, value, today, profit: value - invested, percent: invested ? ((value - invested) / invested) * 100 : 0, missing };
}
