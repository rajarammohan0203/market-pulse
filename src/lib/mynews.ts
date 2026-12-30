import { Briefcase, CalendarClock, ChartNoAxesColumn, Gift, Handshake, LucideIcon, Newspaper, ShieldAlert, TrendingDown } from "lucide-react";
import { useServerData } from "@/hooks/useServerData";
import { Asset } from "@/lib/market";
import { NewsAlert } from "@/lib/news";
import { Holding, isFund } from "@/lib/stocks";

export type NewsTag = "fall" | "trouble" | "results" | "payout" | "deal" | "news";

export interface CompanyNews {
  title: string;
  link: string;
  source: string;
  time: number;
  tag: NewsTag;
  /** New, and more than a normal headline. Only these are worth a notification. */
  isBig: boolean;
  ids: string[];
}

export interface ComingDate {
  id: string;
  date: number;
  kind: "results" | "payout" | "meeting";
  title: string;
  source: string;
  link: string | null;
  isEstimate: boolean;
}

export interface Quarter { end: number; profit: number; before: number | null }

export interface MyNewsData {
  refreshing: boolean;
  items: CompanyNews[];
  dates: ComingDate[];
  results: Record<string, { currency: string | null; quarters: Quarter[] }>;
}

export const TAGS: Record<NewsTag, { name: string; icon: LucideIcon; isBad?: boolean }> = {
  fall: { name: "Price fall", icon: TrendingDown, isBad: true },
  trouble: { name: "Warning or change", icon: ShieldAlert, isBad: true },
  results: { name: "Results", icon: ChartNoAxesColumn },
  payout: { name: "Dividend or bonus", icon: Gift },
  deal: { name: "Order or deal", icon: Handshake },
  news: { name: "News", icon: Newspaper },
};
export const tagInfo = (tag: string) => TAGS[tag as NewsTag] ?? TAGS.news;
export const DATE_ICONS = { results: ChartNoAxesColumn, payout: Gift, meeting: CalendarClock } as const;
export const MINE_ICON = Briefcase;

const MAX_COMPANIES = 100;
/** Only ids are sent, in a fixed order. How many shares somebody has stays in the browser. */
export const newsAddress = (holdings: Holding[]) => {
  const ids = holdings.map((h) => h.id).filter((id) => !isFund(id)).slice(0, MAX_COMPANIES).sort();
  return ids.length ? `/api/stocks/news?symbols=${encodeURIComponent(ids.join(","))}` : "";
};

export const useMyNews = (holdings: Holding[], whileHidden: boolean) => useServerData<MyNewsData>(newsAddress(holdings), 5 * 60_000, whileHidden);

const DAY = 24 * 3600_000;
const INDIA = 5.5 * 3600_000;
/** Whole days in India from now: 0 is today, 1 is tomorrow. */
export const daysUntil = (time: number, now: number) => Math.floor((time + INDIA) / DAY) - Math.floor((now + INDIA) / DAY);

export const dayText = (time: number, now: number) => {
  const days = daysUntil(time, now);
  return days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
};

/** Growth of the profit. Null when a loss makes a % meaningless, or the old number is not known. */
export const profitGrowth = ({ profit, before }: Quarter) => (before === null || before <= 0 || profit < 0 ? null : ((profit - before) / before) * 100);

export function moneyText(value: number, currency: string | null) {
  const size = Math.abs(value);
  const digits = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: n < 100 ? 1 : 0 });
  if (currency === "INR") return `₹${digits(size / 1e7)} crore`;
  const unit = currency === "USD" ? "$" : currency ? `${currency} ` : "";
  return size >= 1e9 ? `${unit}${digits(size / 1e9)} billion` : `${unit}${digits(size / 1e6)} million`;
}

/** What goes to the bell: big news about my stocks, and results or dividends today and tomorrow. */
export function newsAlertsOf(data: MyNewsData | null, holdings: Holding[], assets: Asset[], now: number): NewsAlert[] {
  if (!data) return [];
  const mine = new Set(holdings.map((h) => h.id)); // the answer can be older than a stock that was just deleted
  const nameOf = (id: string) => assets.find((a) => a.id === id)?.name ?? "";
  // Many newspapers write about the same fall or the same results. The first headline is enough for the bell.
  const isRepeated = (n: CompanyNews) => (n.tag === "fall" || n.tag === "results") &&
    data.items.some((o) => o.tag === n.tag && o.ids.some((id) => n.ids.includes(id)) && n.time - o.time < DAY && (o.time < n.time || (o.time === n.time && o.link < n.link)));
  const news = data.items.filter((n) => n.isBig && n.ids.some((id) => mine.has(id)) && now - n.time < 2 * DAY && !isRepeated(n)).map((n): NewsAlert => {
    const names = n.ids.filter((id) => mine.has(id)).map(nameOf).filter((name) => name && !n.title.toLowerCase().includes(name.toLowerCase())).slice(0, 2).join(", ");
    return { id: `mynews:${n.link}`, kind: "mine", source: n.source, time: n.time, link: n.link, title: names ? `${names}: ${n.title}` : n.title };
  });
  const dates = data.dates.filter((d) => mine.has(d.id) && !d.isEstimate && d.kind !== "meeting" && daysUntil(d.date, now) >= 0 && daysUntil(d.date, now) <= 1).map((d): NewsAlert => ({
    id: `mydate:${d.id}:${d.kind}:${d.date}`, kind: "mine", source: d.source, page: "my-stocks", part: "news",
    time: Math.min(now, Math.floor((d.date + INDIA) / DAY - 1) * DAY - INDIA), // the start of the day before
    title: `${nameOf(d.id)}: ${d.title}, ${d.kind === "payout" ? "ex-date " : ""}${dayText(d.date, now).toLowerCase()}`,
  }));
  return [...news, ...dates];
}
