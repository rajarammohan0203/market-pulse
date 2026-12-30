import { Bot, Briefcase, Building2, ChartLine, Cpu, Flame, Globe, Landmark, LucideIcon, Percent, Scale, ShieldAlert, TrendingDown, Wheat } from "lucide-react";
import { Asset } from "@/lib/market";
import { readRegion, zoneOf } from "@/lib/region";
import { isAddedStock } from "@/lib/stocks";

export interface NewsItem {
  title: string;
  link: string;
  source: string;
  time: number;
  topics: string[];
  /** One or two lines, written by the source itself. */
  summary?: string;
  /** Other publishers with the same story. */
  also?: { source: string; link: string }[];
  /** Written by the office itself, for example RBI. */
  official?: boolean;
  /** Only the day is known, not the hour. */
  isDay?: boolean;
}

export interface News {
  refreshing: boolean;
  items: NewsItem[];
}

export const TOPICS: { id: string; name: string; icon: LucideIcon }[] = [
  { id: "markets", name: "Markets", icon: ChartLine },
  { id: "economy", name: "Economy", icon: Building2 },
  { id: "banks", name: "Banks", icon: Landmark },
  { id: "world", name: "World", icon: Globe },
  { id: "ai", name: "AI & Tech", icon: Bot },
  { id: "chips", name: "AI Chips", icon: Cpu },
  { id: "food", name: "Food & Farming", icon: Wheat },
];

export const OFFICIAL = "official";

/** Offices that write about their own decisions. The addresses of the feeds are in server/news.js. */
export const OFFICIAL_SOURCES: [name: string, site: string][] = [
  ["RBI", "https://www.rbi.org.in"], ["SEBI", "https://www.sebi.gov.in"], ["US Federal Reserve", "https://www.federalreserve.gov"], ["European Central Bank", "https://www.ecb.europa.eu"],
  ["Bank of England", "https://www.bankofengland.co.uk"], ["US Bureau of Economic Analysis", "https://www.bea.gov"], ["BIS", "https://www.bis.org"], ["WTO", "https://www.wto.org"],
  ["FAO", "https://www.fao.org"], ["NIST", "https://www.nist.gov"],
];

/** Newspapers and news websites. */
export const NEWS_SOURCES: [name: string, site: string][] = [
  ["Economic Times", "https://economictimes.indiatimes.com"], ["Mint", "https://www.livemint.com"], ["BusinessLine", "https://www.thehindubusinessline.com"], ["Business Standard", "https://www.business-standard.com"],
  ["The Hindu", "https://www.thehindu.com"], ["BBC", "https://www.bbc.com/news"], ["CNBC", "https://www.cnbc.com"], ["Al Jazeera", "https://www.aljazeera.com"],
  ["TechCrunch", "https://techcrunch.com"], ["EE Times", "https://www.eetimes.com"], ["Tom's Hardware", "https://www.tomshardware.com"],
  ["FoodNavigator", "https://www.foodnavigator.com"],
];

const DAY = 24 * 3600_000;
const dayOf = (time: number, zone?: string) => new Date(time).toLocaleDateString("en-CA", { timeZone: zone });

/** Today, Yesterday, or the date, on the calendar of the user. */
export const dayName = (time: number, now: number, isShort = false, zone = zoneOf(readRegion())) =>
  dayOf(time, zone) === dayOf(now, zone) ? "Today" : dayOf(time, zone) === dayOf(now - DAY, zone) ? "Yesterday"
    : new Date(time).toLocaleDateString("en-IN", { day: "numeric", timeZone: zone, ...(isShort ? { month: "short" } : { weekday: "long", month: "long" }) });

/** "rbi.org.in", so everybody sees where a link goes. */
export const siteOf = (link: string) => {
  try { return new URL(link).hostname.replace(/^www\./, ""); } catch { return ""; }
};

const LEADING = ["markets", "economy", "banks", "world"];
/** The stories that most publishers have, then the newest one of each main topic. */
export function topStories(items: NewsItem[], count: number, now: number): NewsItem[] {
  const fresh = items.filter((n) => !n.official && now - n.time < 1.5 * DAY);
  const size = (n: NewsItem) => n.also?.length ?? 0;
  const top = fresh.filter((n) => size(n) > 0).sort((a, b) => size(b) - size(a) || b.time - a.time).slice(0, count);
  for (const topic of LEADING) {
    const next = fresh.find((n) => n.topics.includes(topic) && !top.includes(n));
    if (next && top.length < count) top.push(next);
  }
  return top;
}

/** RBI and SEBI first when they wrote something this week, because they matter most in India. */
export function officialFirst(items: NewsItem[], now: number) {
  const isIndia = (n: NewsItem) => (n.source === "RBI" || n.source === "SEBI") && now - n.time < 7 * DAY;
  const list = items.filter((n) => n.official);
  const india = list.filter(isIndia).slice(0, 3);
  return [...india, ...list.filter((n) => !india.includes(n))];
}

/** Every word must be in the title, the text or the name of the source. */
export function findNews(items: NewsItem[], search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((n) => {
    const text = [n.title, n.summary, n.source, ...(n.also ?? []).map((a) => a.source)].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// ── Important news ──────────────────────────────────────────

export type AlertKind = "crash" | "fall" | "rates" | "war" | "trade" | "trouble" | "mine";

export interface NewsAlert {
  id: string;
  kind: AlertKind;
  title: string;
  source: string;
  time: number;
  note?: string;
  /** One of these says what opens: an article, a price, or a page of the app. */
  link?: string;
  assetId?: string;
  page?: "bonds" | "my-stocks";
  part?: string;
}

export interface Alerts {
  refreshing: boolean;
  alerts: NewsAlert[];
}

export const KINDS: Record<AlertKind, { name: string; icon: LucideIcon }> = {
  crash: { name: "Market crash", icon: Flame },
  fall: { name: "Big fall", icon: TrendingDown },
  rates: { name: "Interest rate", icon: Percent },
  war: { name: "War", icon: ShieldAlert },
  trade: { name: "Trade", icon: Scale },
  trouble: { name: "Bank or company in trouble", icon: Landmark },
  mine: { name: "My stocks", icon: Briefcase },
};
/** A newer server may send a kind that an open page does not know yet. */
export const kindInfo = (kind: string) => (KINDS[kind as AlertKind] ?? KINDS.trouble);

/** The server watches the big companies. Other companies with a star are watched here. For My Stocks see lib/falls.ts. */
export const ownFalls = (assets: Asset[], mine: Set<string>, now: number): NewsAlert[] =>
  assets
    .filter((a) => isAddedStock(a.id) && mine.has(a.id) && a.status === "live" && a.changePercent !== null && a.changePercent <= -10 && a.asOf !== null && now - a.asOf < 48 * 3600_000)
    .map((a) => ({
      id: `fall:${a.id}:${new Date(a.asOf!).toISOString().slice(0, 10)}`, kind: "fall", assetId: a.id, source: "Yahoo Finance", time: a.asOf!,
      title: `${a.name} fell ${Math.abs(a.changePercent!).toFixed(1)}% in one day`,
    }));

export const ago = (time: number, now = Date.now()) => {
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  return new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
