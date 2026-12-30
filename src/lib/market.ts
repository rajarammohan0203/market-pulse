import { NIFTY100 } from "../../server/nifty100.js";
import { US_LIST, usId } from "../../server/us.js";

export type AssetCategory = "commodities" | "stocks" | "us-stocks" | "crypto" | "indices" | "fuel" | "currencies" | "global-indices" | "funds" | "all";

/** live = fresh, stale = last known price, unavailable = no price at all */
export type AssetStatus = "loading" | "live" | "stale" | "unavailable";

export interface AssetInfo {
  id: string;
  name: string;
  symbol: string;
  category: AssetCategory;
  unit: string;
  /** Two-letter country code, see components/Flag.tsx */
  flag?: string;
  /** Nifty 100 and US lists only, see lib/sectors.ts */
  sector?: string;
}

/** Null always means "we do not know". Never replace it with a made-up number. */
export interface Asset extends AssetInfo {
  status: AssetStatus;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  high24h: number | null;
  low24h: number | null;
  week52High: number | null;
  week52Low: number | null;
  week52Estimated: boolean;
  open: number | null;
  prevClose: number | null;
  sparkline: number[];
  source: string | null;
  asOf: number | null;
  marketState: string | null;
  pe: number | null;
  /** For US funds: the money inside the fund. */
  marketCap: number | null;
  /** US funds only: yearly fee in %. */
  fee: number | null;
  /** Added companies: "Sector|Industry" from Yahoo. "" when Yahoo does not know, null while loading. */
  industry: string | null;
  flashDirection: "up" | "down" | null;
}

export interface ServerAsset {
  /** Only sent for companies the user added. */
  name?: string;
  price: number;
  change?: number | null;
  changePercent?: number | null;
  high24h?: number | null;
  low24h?: number | null;
  week52High?: number | null;
  week52Low?: number | null;
  week52Estimated?: boolean;
  open?: number | null;
  prevClose?: number | null;
  sparkline?: number[];
  source?: string;
  asOf?: number | null;
  marketState?: string | null;
  pe?: number | null;
  marketCap?: number | null;
  fee?: number | null;
  industry?: string | null;
  fetchedAt: number;
  stale: boolean;
}

export interface MarketResponse {
  updatedAt: number | null;
  refreshing: boolean;
  assets: Record<string, ServerAsset>;
}

const make = (category: AssetCategory, unit: string, rows: [id: string, name: string, symbol: string, extra?: string][]) =>
  rows.map(([id, name, symbol, extra]): AssetInfo => ({
    id, name, symbol, category,
    unit: category === "commodities" && extra ? extra : unit,
    ...(category !== "commodities" && extra ? { flag: extra } : {}),
  }));

export const ASSETS: AssetInfo[] = [
  ...make("commodities", "₹/g", [
    ["xau", "Gold (24K)", "XAU"],
    ["xau22k", "Gold (22K)", "XAU22"],
    ["xag", "Silver", "XAG"],
    ["gold-usd", "Gold (world price)", "GC", "$/oz"],
    ["silver-usd", "Silver (world price)", "SI", "$/oz"],
    ["platinum", "Platinum", "XPT", "$/oz"],
    ["palladium", "Palladium", "PA", "$/oz"],
    ["copper", "Copper", "HG", "$/lb"],
    ["steel", "Steel", "STEEL", "CNY/T"],
    ["diamond", "Diamond (1ct)", "DIA", "₹/ct"],
    ["coal", "Coal", "COAL", "$/ton"],
    ["crude", "Crude Oil (WTI)", "CL", "$/bbl"],
    ["brent", "Crude Oil (Brent)", "BZ", "$/bbl"],
    ["natural-gas", "Natural Gas", "NG", "$/MMBtu"],
  ]),
  ...make("indices", "pts", [
    ["nifty50", "Nifty 50", "NIFTY"],
    ["niftyit", "Nifty IT", "NIFTYIT"],
    ["sensex", "Sensex", "SENSEX"],
    ["niftybank", "Nifty Bank", "BANKNIFTY"],
    ["nifty100", "Nifty 100", "NIFTY100"],
    ["niftymidcap", "Nifty Midcap 100", "MIDCAP100"],
    ["niftysmallcap", "Nifty Small Cap", "SMLCAP"],
    ["niftypharma", "Nifty Pharma", "PHARMA"],
    ["india-vix", "India VIX", "INDIAVIX"],
  ]),
  ...(NIFTY100 as [string, string, string][]).map(([symbol, name, sector]): AssetInfo => ({
    id: symbol.toLowerCase(), name, symbol, category: "stocks", unit: "₹", sector,
  })),
  ...(US_LIST as [string, string, string, string][]).map(([symbol, name, sector]): AssetInfo => ({
    id: usId(symbol), name, symbol: symbol.replace("-", ".").replace(".KS", ""), category: "us-stocks", unit: symbol.endsWith(".KS") ? "₩" : "$", sector,
  })),
  ...make("crypto", "₹", [
    ["btc", "Bitcoin", "BTC"],
    ["eth", "Ethereum", "ETH"],
  ]),
  ...make("fuel", "₹/L", [
    ["petrol", "Petrol", "PETROL"],
    ["diesel", "Diesel", "DIESEL"],
  ]),
  ...make("currencies", "₹", [
    ["usd-inr", "US Dollar", "USD/INR", "US"],
    ["eur-inr", "Euro", "EUR/INR", "EU"],
    ["gbp-inr", "British Pound", "GBP/INR", "GB"],
    ["jpy-inr", "Japanese Yen", "JPY/INR", "JP"],
    ["cny-inr", "Chinese Yuan", "CNY/INR", "CN"],
    ["rub-inr", "Russian Ruble", "RUB/INR", "RU"],
    ["aed-inr", "UAE Dirham", "AED/INR", "AE"],
    ["myr-inr", "Malaysian Ringgit", "MYR/INR", "MY"],
    ["sgd-inr", "Singapore Dollar", "SGD/INR", "SG"],
    ["nzd-inr", "New Zealand Dollar", "NZD/INR", "NZ"],
    ["aud-inr", "Australian Dollar", "AUD/INR", "AU"],
    ["krw-inr", "South Korean Won", "KRW/INR", "KR"],
    ["thb-inr", "Thai Baht", "THB/INR", "TH"],
  ]),
  ...make("global-indices", "pts", [
    ["dow-futures", "Dow Futures", "DJIA-F", "US"],
    ["dow", "Dow Jones", "DJIA", "US"],
    ["sp500", "S&P 500", "SPX", "US"],
    ["nasdaq", "NASDAQ", "IXIC", "US"],
    ["nikkei", "NIKKEI 225", "N225", "JP"],
    ["hangseng", "Hang Seng", "HSI", "HK"],
    ["dax", "DAX", "DAX", "DE"],
    ["ftse", "FTSE 100", "FTSE", "GB"],
    ["aex", "AEX", "AEX", "NL"],
    ["iseq", "ISEQ All Share", "ISEQ", "IE"],
    ["shanghai", "Shanghai Composite", "SSEC", "CN"],
  ]),
];

export const emptyAsset = (info: AssetInfo, status: AssetStatus = "loading"): Asset => ({
  ...info,
  status,
  price: null,
  change: null,
  changePercent: null,
  high24h: null,
  low24h: null,
  week52High: null,
  week52Low: null,
  week52Estimated: false,
  open: null,
  prevClose: null,
  sparkline: [],
  source: null,
  asOf: null,
  marketState: null,
  pe: null,
  marketCap: null,
  fee: null,
  industry: null,
  flashDirection: null,
});

/** Returns the same object when nothing changed, so React can skip redrawing that card. */
export function mergeAsset(asset: Asset, data: ServerAsset | undefined, refreshing: boolean): Asset {
  let next: Asset;
  if (!data) {
    next = emptyAsset(asset, refreshing ? "loading" : "unavailable");
  } else {
    const moved = asset.price === null ? 0 : data.price - asset.price;
    next = {
      ...emptyAsset(asset),
      name: data.name ?? asset.name,
      status: data.stale ? "stale" : "live",
      price: data.price,
      change: data.change ?? null,
      changePercent: data.changePercent ?? null,
      high24h: data.high24h ?? null,
      low24h: data.low24h ?? null,
      week52High: data.week52High ?? null,
      week52Low: data.week52Low ?? null,
      week52Estimated: data.week52Estimated ?? false,
      open: data.open ?? null,
      prevClose: data.prevClose ?? null,
      sparkline: data.sparkline ?? [],
      source: data.source ?? null,
      asOf: data.asOf ?? data.fetchedAt,
      marketState: data.marketState ?? null,
      pe: data.pe ?? null,
      marketCap: data.marketCap ?? null,
      fee: data.fee ?? null,
      industry: data.industry ?? asset.industry,
      flashDirection: moved > 0 ? "up" : moved < 0 ? "down" : null,
    };
    // Pages without their own time only tell us when we fetched them. That alone is not a change.
    if (!data.asOf && !moved && asset.asOf && !data.stale) next.asOf = asset.asOf;
  }
  return JSON.stringify(next) === JSON.stringify(asset) ? asset : next;
}

export function isTriggered(alert: { targetPrice: number; direction: "above" | "below" }, price: number | null | undefined) {
  if (price === null || price === undefined) return false;
  return alert.direction === "above" ? price >= alert.targetPrice : price <= alert.targetPrice;
}

// ── Text helpers ────────────────────────────────────────────

export function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("en-IN", { maximumFractionDigits: Math.abs(value) < 10 ? 4 : 2 });
}

export function formatPrice(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined) return "—";
  if (unit.startsWith("₹")) return `₹${formatNumber(value)}`;
  if (unit.startsWith("$")) return `$${value.toLocaleString("en-US", { maximumFractionDigits: Math.abs(value) < 10 ? 4 : 2 })}`;
  if (unit === "₩") return `₩${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  return formatNumber(value);
}

export function formatPercent(value: number | null) {
  if (value === null) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export const isUp = (asset: Asset) => (asset.changePercent ?? 0) >= 0;

export const flashClass = (asset: Asset) =>
  asset.flashDirection === "up" ? "flash-positive" : asset.flashDirection === "down" ? "flash-negative" : "";

/** 16628784824320 -> "₹16.63 lakh crore", or in dollars "$5.02 trillion" */
export function formatMarketCap(value: number, unit = "₹") {
  // The server sends the size of a Korean company in dollars, so all companies can be compared.
  if (unit !== "₹") return value >= 1e12 ? `$${(value / 1e12).toFixed(2)} trillion` : value >= 1e9 ? `$${(value / 1e9).toFixed(1)} billion` : `$${Math.round(value / 1e6)} million`;
  const crore = value / 1e7;
  return crore >= 1e5 ? `₹${(crore / 1e5).toFixed(2)} lakh crore` : `₹${Math.round(crore).toLocaleString("en-IN")} crore`;
}

export function topMovers(assets: Asset[], count: number) {
  const known = assets.filter((a) => a.changePercent !== null).sort((a, b) => b.changePercent! - a.changePercent!);
  return {
    gainers: known.filter((a) => a.changePercent! > 0).slice(0, count),
    losers: known.filter((a) => a.changePercent! < 0).slice(-count).reverse(),
  };
}

export const SORTS = [["default", "Usual order"], ["up", "Biggest rise"], ["down", "Biggest fall"], ["name", "Name A to Z"], ["size", "Biggest company"]] as const;
export type SortId = (typeof SORTS)[number][0];

export function sortAssets(assets: Asset[], sort: SortId) {
  if (sort === "default") return assets;
  if (sort === "size") return [...assets].sort((a, b) => compareNullable(a.marketCap, b.marketCap, false));
  return [...assets].sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name) : compareNullable(a.changePercent, b.changePercent, sort === "down"));
}

/** For table sorting: unknown values always go last. */
export function compareNullable(a: number | null, b: number | null, ascending: boolean) {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return ascending ? a - b : b - a;
}

/** Labels for the chart's price scale. Shows enough decimals that two neighbours never look the same. */
export const formatAxis = (value: number, span: number): string => {
  const step = span / 4;
  const decimals = step > 0 ? Math.min(6, Math.max(0, Math.ceil(-Math.log10(step)) + 1)) : 2;
  return value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};
