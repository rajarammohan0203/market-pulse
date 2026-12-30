import { REPO_CHANGES } from "../../server/bonds.js";
import taxes from "@/data/taxes.json";
import { useServerData } from "@/hooks/useServerData";

// ── From the server. Null always means "we do not know". ────

export interface Economy {
  refreshing: boolean;
  checkedAt: number | null;
  india: {
    repo: number;
    sdf?: number | null;
    msf?: number | null;
    crr?: number | null;
    slr?: number | null;
    tbill91: number | null;
    /** Lowest and highest interest of big banks for deposits of more than 1 year. */
    deposit?: [number, number] | null;
    bonds: { year: number; coupon: number; yield: number }[];
    bondsDate: number | null;
    source: string;
  } | null;
  us: { time: string; yield: number }[] | null;
}

export interface CountryData {
  gdp?: number;
  growth?: number;
  perPerson?: number;
  inflation?: number;
  /** Tonnes in the central bank. */
  gold?: number;
  /** The month of the newest report, such as "2026-11". */
  goldMonth?: string;
  /** Tonnes more or less than one year, or one month, before. */
  goldYear?: number | null;
  goldLast?: number | null;
  /** Main rates in %. Not from the server, see TAXES. */
  incomeTax?: number | null;
  vat?: number | null;
  companyTax?: number | null;
}

/** The main tax rates of each country. 0 means that there is no such tax. */
export const TAXES: Record<string, Pick<CountryData, "incomeTax" | "vat" | "companyTax">> = Object.fromEntries(
  Object.entries(taxes.rates).map(([code, [incomeTax, vat, companyTax]]) => [code, { incomeTax, vat, companyTax }]));
export const TAXES_CHECKED = taxes.checked;

export interface World {
  refreshing: boolean;
  year: number | null;
  hasGold: boolean;
  world: { gdp: number | null; gold: number | null };
  countries: Record<string, CountryData>;
}

export const useEconomy = () => useServerData<Economy>("/api/economy", 5 * 60_000);
export const useWorld = () => useServerData<World>("/api/world", 30 * 60_000);

// ── Repo rate ───────────────────────────────────────────────

/** The newest steps. The last one has no month when the server knows a rate that is newer than our list. */
export function repoSteps(repo: number | null, count = 8): { month: string | null; rate: number; change: number }[] {
  const list: [string | null, number][] = [...(REPO_CHANGES as [string, number][])];
  if (repo !== null && repo !== list[list.length - 1][1]) list.push([null, repo]);
  return list.map(([month, rate], i) => ({ month, rate, change: i ? rate - list[i - 1][1] : 0 })).slice(-count);
}

/** RBI meetings that have a fixed date. Old ones are not shown. */
const MEETINGS = [{ end: "2027-02-05", text: "3 to 5 February 2027" }];
export const nextMeeting = (now: number) => MEETINGS.find((m) => Date.parse(`${m.end}T12:00:00+05:30`) > now)?.text ?? null;

// ── Safe government savings, rates set by the government ─────

export const SAVINGS = {
  period: "October to December 2026",
  until: Date.parse("2027-01-01T00:00:00+05:30"),
  rows: [
    ["Senior Citizens' Savings (SCSS)", 8.2, "5 years, from age 60. Interest every 3 months."],
    ["Sukanya Samriddhi", 8.2, "For a daughter below 10 years. Very long time."],
    ["RBI Floating Rate Bond", 8.05, "7 years. The rate can change every 6 months."],
    ["National Savings Certificate (NSC)", 7.7, "5 years, at the post office."],
    ["PPF", 7.1, "15 years. The interest is tax free."],
  ] as [name: string, rate: number, about: string][],
};

// ── Bond maths ──────────────────────────────────────────────

/** Today's value of a bond that was worth `amount`, when new bonds pay `marketRate`. Interest is paid twice a year. */
export function bondValue(amount: number, bondRate: number, years: number, marketRate: number) {
  const periods = Math.round(years * 2);
  const y = marketRate / 200;
  const interest = (amount * bondRate) / 200;
  if (y === 0) return amount + interest * periods;
  const discount = (1 + y) ** -periods;
  return (interest * (1 - discount)) / y + amount * discount;
}

/** One of the bonds is closest to 10 years. That one is in the news as "the 10-year yield". */
export const tenYear = <T extends { year: number }>(bonds: T[], now: number) => {
  const target = new Date(now).getFullYear() + 10;
  const best = [...bonds].sort((a, b) => Math.abs(a.year - target) - Math.abs(b.year - target))[0];
  return best && Math.abs(best.year - target) <= 2 ? best : null;
};

// ── The world map ───────────────────────────────────────────

export const formatDollars = (value: number) =>
  value >= 1e12 ? `$${(value / 1e12).toFixed(2)} trillion` : value >= 1e9 ? `$${(value / 1e9).toFixed(1)} billion` : value >= 1e6 ? `$${Math.round(value / 1e6)} million` : `$${Math.round(value).toLocaleString("en-US")}`;
const plus = (value: number) => (value > 0 ? "+" : value < 0 ? "−" : "");
const tonnes = (value: number) => `${value.toLocaleString("en-IN", { maximumFractionDigits: value < 100 ? 1 : 0 })} t`;
export const formatTonnes = (value: number) => tonnes(value);
export const formatTonnesChange = (value: number) => (Math.abs(value) < 0.05 ? "No change" : `${plus(value)}${tonnes(Math.abs(value))}`);
const percent = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`;

export const formatMonth = (month: string) => new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

// One blue hue from dark (small) to light (big). Checked for colour-blind readers on this dark background.
export const BLUES = ["#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7", "#cce3fd"];
/** Places on a map without a number. */
export const NO_DATA = "#2d323c";
const SAME = "#5b616c";
const SOLD = ["#dc3c3d", "#93383b"];

export type MetricId = "gdp" | "growth" | "per-person" | "inflation" | "gold" | "gold-year" | "gold-month" | "income-tax" | "vat" | "company-tax";

export interface Metric {
  id: MetricId;
  name: string;
  about: string;
  value: (c: CountryData) => number | null | undefined;
  format: (value: number) => string;
  /** A value below stops[i] gets colors[i]. Bigger values get the last colour. */
  stops: number[];
  colors: string[];
  labels: string[];
  /** For the list: countries where nothing happened are not interesting. */
  hidesZero?: boolean;
}

const YEAR_NOTE = "This is the IMF's estimate for the full year. Countries count their GDP only every 3 months, so nobody has a live number.";
const GOLD_NOTE = "Central banks report their gold to the IMF once a month, some later. A part of the buying is never reported by country.";

const taxPercent = (value: number) => `${value}%`;
const TAX_COLORS = [SAME, ...BLUES.slice(1)];

export const METRICS: Metric[] = [
  {
    id: "gdp", name: "GDP", about: `GDP is the value of everything a country makes in one year. ${YEAR_NOTE}`,
    value: (c) => c.gdp, format: formatDollars, stops: [2e10, 1e11, 5e11, 2e12, 1e13], colors: BLUES,
    labels: ["Under $20 billion", "$20 to 100 billion", "$100 to 500 billion", "$500 billion to 2 trillion", "$2 to 10 trillion", "Over $10 trillion"],
  },
  {
    id: "growth", name: "Growth", about: `How much more a country makes than last year, after removing price rises. ${YEAR_NOTE}`,
    value: (c) => c.growth, format: percent, stops: [0, 1.5, 3, 4.5, 6], colors: [SOLD[0], ...BLUES.slice(0, 5)],
    labels: ["Getting smaller", "0 to 1.5%", "1.5 to 3%", "3 to 4.5%", "4.5 to 6%", "Over 6%"],
  },
  {
    id: "per-person", name: "GDP per person", about: `The GDP divided by the number of people. It shows how rich people are on average. ${YEAR_NOTE}`,
    value: (c) => c.perPerson, format: formatDollars, stops: [1500, 5000, 12000, 25000, 50000], colors: BLUES,
    labels: ["Under $1,500", "$1,500 to 5,000", "$5,000 to 12,000", "$12,000 to 25,000", "$25,000 to 50,000", "Over $50,000"],
  },
  {
    id: "inflation", name: "Inflation", about: "How fast prices in shops rise, on average over the year. When it is high, central banks often raise interest rates. This is the IMF's estimate for the full year.",
    value: (c) => c.inflation, format: percent, stops: [1, 2.5, 4, 7, 15], colors: BLUES,
    labels: ["Under 1%", "1 to 2.5%", "2.5 to 4%", "4 to 7%", "7 to 15%", "Over 15%"],
  },
  {
    id: "gold", name: "Gold held", about: `Gold of the central bank, in tonnes. ${GOLD_NOTE}`,
    value: (c) => c.gold, format: formatTonnes, stops: [10, 50, 200, 500, 1500], colors: BLUES, hidesZero: true,
    labels: ["Under 10 tonnes", "10 to 50", "50 to 200", "200 to 500", "500 to 1,500", "Over 1,500 tonnes"],
  },
  {
    id: "gold-year", name: "Gold bought, 1 year", about: `How many tonnes more the central bank has than one year before. ${GOLD_NOTE}`,
    value: (c) => c.goldYear, format: formatTonnesChange, stops: [-5, -0.05, 0.05, 5, 25], colors: [...SOLD, SAME, BLUES[1], BLUES[3], BLUES[5]], hidesZero: true,
    labels: ["Sold over 5 tonnes", "Sold up to 5", "No change", "Bought up to 5", "Bought 5 to 25", "Bought over 25 tonnes"],
  },
  {
    id: "gold-month", name: "Gold bought, last month", about: `The change in the newest monthly report of each country. ${GOLD_NOTE}`,
    value: (c) => c.goldLast, format: formatTonnesChange, stops: [-5, -0.05, 0.05, 1, 10], colors: [...SOLD, SAME, BLUES[1], BLUES[3], BLUES[5]], hidesZero: true,
    labels: ["Sold over 5 tonnes", "Sold up to 5", "No change", "Bought up to 1", "Bought 1 to 10", "Bought over 10 tonnes"],
  },
  {
    id: "income-tax", name: "Income tax", about: "The highest income tax rate on salaries. Only the part of a very high salary is taxed with this rate, so most people pay much less. India: 39% in the new tax regime, only above ₹2 crore. In the US, Japan, Canada, Germany and some other countries, regional or extra taxes come on top.",
    value: (c) => c.incomeTax, format: taxPercent, stops: [0.1, 15, 25, 35, 45], colors: TAX_COLORS,
    labels: ["No income tax", "Under 15%", "15 to 25%", "25 to 35%", "35 to 45%", "45% or more"],
  },
  {
    id: "vat", name: "GST / VAT", about: "The normal tax on things you buy. Food and medicine often have a lower rate. India: 18% for most goods and services, and 5% for daily needs. The US has no national tax like this: each state has its own. Canada: 5%, and up to 15% together with the province.",
    value: (c) => c.vat, format: taxPercent, stops: [0.1, 8, 14, 18, 22], colors: TAX_COLORS,
    labels: ["No GST or VAT", "Under 8%", "8 to 14%", "14 to 18%", "18 to 22%", "22% or more"],
  },
  {
    id: "company-tax", name: "Company tax", about: "The normal tax on the profit of a big company. India: about 25% for most companies. Canada and Germany: a usual total with regional taxes. Oil companies and banks often pay more.",
    value: (c) => c.companyTax, format: taxPercent, stops: [0.1, 12, 18, 23, 28], colors: TAX_COLORS,
    labels: ["No company tax", "Under 12%", "12 to 18%", "18 to 23%", "23 to 28%", "28% or more"],
  },
];

export const isTaxMetric = (id: MetricId) => id === "income-tax" || id === "vat" || id === "company-tax";
export const isGoldMetric = (id: MetricId) => id.startsWith("gold");

export function colorOf(metric: Pick<Metric, "stops" | "colors">, value: number | null | undefined) {
  if (value === null || value === undefined) return null;
  const at = metric.stops.findIndex((stop) => value < stop);
  return metric.colors[at < 0 ? metric.colors.length - 1 : at];
}

/** Countries with a value, biggest first. The IMF also has groups, such as "G163" for the euro area. */
export function rank(metric: Metric, countries: Record<string, CountryData>) {
  return Object.entries(countries).filter(([code]) => /^[A-Z]{3}$/.test(code))
    .map(([code, c]) => ({ code, value: metric.value(c) }))
    .filter((row): row is { code: string; value: number } => row.value !== null && row.value !== undefined && !(metric.hidesZero && Math.abs(row.value) < 0.05))
    .sort((a, b) => b.value - a.value);
}
