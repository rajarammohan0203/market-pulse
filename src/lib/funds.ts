import { TOP_FUNDS } from "../../server/topfunds.js";
import { Sector } from "@/lib/sectors";

export { TOP_FUNDS_PERIOD } from "../../server/topfunds.js";

export const FUND_RANGES = ["1M", "3M", "6M", "1Y", "3Y", "5Y"] as const;
export type FundRange = (typeof FUND_RANGES)[number];
export const MAX_COMPARE = 3;
/** Checked for colour-blind readers on the dark card. The names with the same dots are always shown too. */
export const FUND_COLORS = ["#3987e5", "#d95926", "#199e70"];

/** Null always means "we do not know". */
export interface Fund {
  code: number;
  name: string;
  plan: string;
  house: string;
  category: string;
  /** Average size in crore rupees. Only for the listed funds. */
  size: number | null;
  nav: number | null;
  navTime: number | null;
  dayChange: number | null;
  /** Total growth in %, not per year. */
  returns: Record<FundRange, number | null>;
  /** All older prices are there, so an empty return means that the fund is too new. */
  isComplete?: boolean;
}

export interface FoundFund { code: number; name: string; plan: string; house: string; category: string; nav: number | null }

export interface FundChartData {
  start: number;
  isFull: boolean;
  /** The fund that made the chart shorter, because it is new. */
  youngest: number | null;
  rows: { time: number; values: number[] }[];
  funds: Fund[];
}

const noReturns = Object.fromEntries(FUND_RANGES.map((r) => [r, null])) as Fund["returns"];

export type ListedFund = Fund & { group: string };

/** Names show at once. Prices come from the server. */
export const LISTED_FUNDS = (TOP_FUNDS as [number, string, string, number, string, string][]).map(([code, name, group, size, house, category]): ListedFund => ({
  code, name, group, size, house, category, plan: "Direct", nav: null, navTime: null, dayChange: null, returns: noReturns,
}));

export const FUND_GROUPS: Sector[] = [
  { id: "flexi", name: "Flexi Cap", about: "The manager can buy large, medium and small companies in any mix. Many people start with this type or with an index fund." },
  { id: "index", name: "Index Funds", about: "They copy an index such as Nifty 50, so the yearly fee is very low. The result is close to the market itself." },
  { id: "large", name: "Large Cap", about: "The 100 biggest Indian companies. Usually calmer than mid and small cap funds." },
  { id: "largemid", name: "Large & Mid Cap", about: "A mix: at least 35% in large and 35% in medium companies." },
  { id: "mid", name: "Mid Cap", about: "Medium-size companies. More room to grow, and bigger falls. Think of 7 years or more." },
  { id: "small", name: "Small Cap", about: "Small companies. The biggest rises and the biggest falls. They can lose half their value in a bad market." },
  { id: "multi", name: "Multi Cap", about: "At least 25% each in large, medium and small companies, always." },
  { id: "elss", name: "Tax Saving (ELSS)", about: "You can save tax under Section 80C in the old tax system. Your money is locked for 3 years." },
  { id: "banks", name: "Banks & Finance", about: "Only banks, insurance and loan companies. One sector means more risk than a flexi cap fund." },
  { id: "tech", name: "Technology", about: "Mostly IT companies. They depend on orders from the US and Europe." },
  { id: "health", name: "Pharma & Health", about: "Medicine companies and hospitals." },
  { id: "infra", name: "Infrastructure & Energy", about: "Roads, power, oil and building companies. They depend on government spending." },
  { id: "factory", name: "Manufacturing & Defence", about: "Factories, machines and defence. They depend on orders and government plans." },
  { id: "consumer", name: "Consumption", about: "Companies that sell things people use: food, cars, phones and shops." },
  { id: "auto", name: "Cars & Transport", about: "Car makers, parts and delivery companies." },
  { id: "world", name: "US & World", about: "Companies outside India, such as Apple and Nvidia. The dollar rate also changes the result. Some of these funds stop taking new money at times." },
  { id: "gold", name: "Gold & Silver", about: "They follow the gold or silver price. You do not need a locker or a Demat account." },
  { id: "hybrid", name: "Shares + Bonds", about: "A mix of shares and bonds, so they usually fall less than pure share funds, and also rise less." },
  { id: "arbitrage", name: "Arbitrage", about: "They buy a share and sell the same share for a later date at a slightly higher price, and keep the small difference. Calm like a liquid fund, but taxed like a share fund. More in Learn." },
  { id: "bonds", name: "Bonds", about: "Loans to companies and the government for some years. Calmer than shares, but not without risk." },
  { id: "liquid", name: "Liquid (short time)", about: "Very short loans. People use them to keep money for some weeks or months." },
];

export const FUND_SORTS = [["size", "Biggest fund"], ["1Y", "Best 1 year"], ["3Y", "Best 3 years"], ["5Y", "Best 5 years"], ["name", "Name A to Z"]] as const;
export type FundSort = (typeof FUND_SORTS)[number][0];

export function sortFunds<T extends Fund>(funds: T[], sort: FundSort): T[] {
  if (sort === "name") return [...funds].sort((a, b) => a.name.localeCompare(b.name));
  const value = (f: Fund) => (sort === "size" ? f.size : f.returns[sort]) ?? -Infinity; // unknown goes last
  return [...funds].sort((a, b) => (value(a) === value(b) ? 0 : value(b) - value(a)));
}

/** "122639,118955" from the page address -> codes. Anything strange is left out. */
export const readCodes = (part: string) =>
  [...new Set(part.split(",").filter((c) => /^\d{1,7}$/.test(c)).map(Number))].slice(0, MAX_COMPARE);

export const formatNav = (nav: number | null) => (nav === null ? "—" : `₹${nav.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export const formatDay = (time: number) => new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
