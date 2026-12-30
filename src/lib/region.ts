import { Asset, formatNumber } from "@/lib/market";

/** Where the user lives. India is the normal view. The others see their own market, money and time first. */
export type RegionId = "IN" | "US" | "IE" | "DE" | "NL";

export interface Region {
  id: RegionId;
  name: string;
  /** Code of the salary and tax pages. */
  country: string;
  /** The index of the own market, see lib/hours.ts */
  market: string;
  unit: "₹" | "$" | "€";
  /** The price that says how many rupees one $ or € is. */
  rate?: string;
  /** The first cards of the dashboard: five in each group. */
  prices: [title: string, ids: string[]][];
}

const WORLD_PRICES = (rate: string): [string, string[]] => ["Gold, oil and rupee", ["gold-usd", "silver-usd", "brent", "natural-gas", rate]];
const abroad = (id: RegionId, name: string, country: string, unit: "$" | "€", rate: string, markets: string[]): Region =>
  ({ id, name, country, market: markets[0], unit, rate, prices: [["Share markets", markets], WORLD_PRICES(rate)] });

export const REGIONS: Region[] = [
  {
    id: "IN", name: "India", country: "IND", market: "nifty50", unit: "₹",
    prices: [
      ["Indian share market", ["nifty50", "nifty100", "niftybank", "niftyit", "niftypharma"]],
      ["Gold, silver, oil and dollar", ["xau22k", "xag", "brent", "petrol", "usd-inr"]],
    ],
  },
  abroad("US", "United States", "USA", "$", "usd-inr", ["sp500", "nasdaq", "dow", "dow-futures", "nifty50"]),
  abroad("IE", "Ireland", "IRL", "€", "eur-inr", ["iseq", "ftse", "dax", "sp500", "nifty50"]),
  abroad("DE", "Germany", "DEU", "€", "eur-inr", ["dax", "aex", "ftse", "sp500", "nifty50"]),
  abroad("NL", "Netherlands", "NLD", "€", "eur-inr", ["aex", "dax", "ftse", "sp500", "nifty50"]),
];

const KEY = "my-country";
const INDIA_ZONE = "Asia/Kolkata";
const ZONES: Record<string, RegionId> = { "Europe/Dublin": "IE", "Europe/Berlin": "DE", "Europe/Busingen": "DE", "Europe/Amsterdam": "NL" };
const US_ZONES = /^(America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Menominee|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)|Pacific\/Honolulu|US\/.+)$/;

/** Only the clock setting of the device is used: no location and no internet address. Every other place gets India. */
export const regionOfZone = (zone: string): RegionId => (Object.prototype.hasOwnProperty.call(ZONES, zone) ? ZONES[zone] : US_ZONES.test(zone) ? "US" : "IN");

export function readRegion(): Region {
  let id: string | null = null;
  try { id = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  const known = REGIONS.find((r) => r.id === id);
  if (known) return known;
  let zone = "";
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""; } catch { /* a very old browser */ }
  return REGIONS.find((r) => r.id === regionOfZone(zone))!;
}

export function saveRegion(id: RegionId) {
  try { localStorage.setItem(KEY, id); } catch { /* it works until the page is closed */ }
}

/** Times are shown in India time, or for somebody abroad in the time of the device. */
export const zoneOf = (region: Region) => (region.id === "IN" ? INDIA_ZONE : undefined);
export const zoneName = (region: Region) => (region.id === "IN" ? "India time" : "your time");

export interface Money {
  unit: string;
  /** Text for an amount in rupees. */
  text: (rupees: number) => string;
}

export const RUPEES: Money = { unit: "₹", text: (rupees) => `₹${formatNumber(rupees)}` };

/** Rupees in the user's own money, at today's rate. Without a rate it stays in rupees: never a guess. */
export function moneyOf(region: Region, assets: Asset[]): Money {
  const rate = region.rate ? assets.find((a) => a.id === region.rate)?.price : null;
  if (!rate || !(rate > 0)) return RUPEES;
  return { unit: region.unit, text: (rupees) => `${region.unit}${(rupees / rate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` };
}
