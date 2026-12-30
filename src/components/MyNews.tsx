import { useMemo, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Choice } from "@/components/Choice";
import { Asset, formatPercent } from "@/lib/market";
import { DATE_ICONS, MyNewsData, Quarter, dayText, moneyText, profitGrowth, tagInfo } from "@/lib/mynews";
import { ago } from "@/lib/news";
import { Holding, isFund } from "@/lib/stocks";

type View = "news" | "results" | "dates";
const FIRST = 15;
const day = (time: number, withYear = false) => new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "Asia/Kolkata" });

const Empty = ({ text }: { text: string }) => <p className="p-6 text-center text-sm text-muted-foreground">{text}</p>;

const QuarterCell = ({ quarter, currency }: { quarter: Quarter; currency: string | null }) => {
  const growth = profitGrowth(quarter);
  const isLoss = quarter.profit < 0;
  return (
    <div>
      <p className="text-xs text-muted-foreground">3 months until {day(quarter.end, true)}</p>
      <p className="font-mono text-sm font-semibold text-foreground">{isLoss ? "Loss" : "Profit"} {moneyText(quarter.profit, currency)}</p>
      <p className="text-xs">
        {growth !== null
          ? <span className={growth < 0 ? "text-negative" : "text-positive"}>{formatPercent(growth)} compared with one year before</span>
          : quarter.before === null ? <span className="text-muted-foreground">One year before: not known</span>
            : <span className="text-muted-foreground">One year before: {quarter.before < 0 ? "loss" : "profit"} {moneyText(quarter.before, currency)}</span>}
      </p>
    </div>
  );
};

interface MyNewsProps {
  data: MyNewsData | null;
  isFailed: boolean;
  holdings: Holding[];
  assets: Asset[];
}

/** News, results of the last 6 months and coming dates, only for the user's own companies. */
export const MyNews = ({ data, isFailed, holdings, assets }: MyNewsProps) => {
  const [view, setView] = useState<View>("news");
  const [only, setOnly] = useState("");
  const [count, setCount] = useState(FIRST);
  const now = Date.now();
  const companies = useMemo(() => holdings.filter((h) => !isFund(h.id)).map((h) => ({ id: h.id, name: assets.find((a) => a.id === h.id)?.name ?? h.id })).sort((a, b) => a.name.localeCompare(b.name)), [holdings, assets]);
  const nameOf = (id: string) => companies.find((c) => c.id === id)?.name;
  // A company that was just deleted can still be in the last answer.
  const chosen = companies.some((c) => c.id === only) ? only : "";
  const isShown = (id: string) => (chosen ? id === chosen : nameOf(id) !== undefined);

  if (!companies.length) return <Card className="border-border bg-card"><Empty text="Add a company first. Then its news, results and coming dates appear here. Mutual funds have no company news." /></Card>;
  if (!data) {
    return isFailed
      ? <Card className="border-border bg-card"><Empty text="The news is not available right now. We try again by ourselves." /></Card>
      : <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Looking for news about your stocks…</p>;
  }

  const items = data.items.filter((n) => n.ids.some(isShown));
  const dates = data.dates.filter((d) => isShown(d.id));
  const results = companies.filter((c) => isShown(c.id) && data.results[c.id]);
  const withoutResults = companies.filter((c) => isShown(c.id) && !data.results[c.id]);
  const forWhom = chosen ? nameOf(chosen) : "your stocks";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Choice<View> label="What to show" options={[["news", "News"], ["results", "Results"], ["dates", `Dates${dates.length ? ` (${dates.length})` : ""}`]]} selected={view} onSelect={setView} />
        <select aria-label="Company" value={chosen} onChange={(e) => { setOnly(e.target.value); setCount(FIRST); }} className="h-11 w-full min-w-0 rounded-md border border-border bg-muted px-2 text-sm text-foreground sm:w-56">
          <option value="">All my companies</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {data.refreshing && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Still reading more companies…</p>}

      {view === "news" && (
        <Card className="overflow-hidden border-border bg-card">
          {items.length === 0 ? <Empty text={data.refreshing ? "Nothing yet." : `No news about ${forWhom} in the last days.`} /> : (
            <ul aria-label="News about my stocks" className="divide-y divide-border">
              {items.slice(0, count).map((n) => {
                const { name, icon: Icon, isBad } = tagInfo(n.tag);
                return (
                  <li key={n.link}>
                    <a href={n.link} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 hover:bg-muted/40">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isBad ? "bg-negative/10 text-negative" : "bg-primary/10 text-primary"}`}><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 text-xs"><span className="font-semibold text-foreground">{n.ids.filter(isShown).map(nameOf).join(", ")}</span><span className={isBad ? "text-negative" : "text-primary"}>{name}</span></span>
                        <span className="mt-0.5 block break-words text-sm text-foreground">{n.title}</span>
                        <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{n.source === "NSE" ? "NSE, official message" : n.source} · {ago(n.time)} <ExternalLink className="h-3 w-3" aria-label="opens the website" /></span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
          {items.length > count && <Button variant="ghost" className="h-11 w-full rounded-none border-t border-border" onClick={() => setCount(count + FIRST)}>Show {Math.min(FIRST, items.length - count)} more</Button>}
        </Card>
      )}

      {view === "results" && (
        <Card className="overflow-hidden border-border bg-card">
          {results.length === 0 ? <Empty text={data.refreshing ? "The results are on their way." : `No results of the last 6 months are known for ${forWhom}.`} /> : (
            <ul aria-label="Results of my companies" className="divide-y divide-border">
              {results.map((c) => (
                <li key={c.id} className="grid gap-3 p-4 sm:grid-cols-3">
                  <p className="font-semibold text-foreground">{c.name}</p>
                  {data.results[c.id].quarters.map((q) => <QuarterCell key={q.end} quarter={q} currency={data.results[c.id].currency} />)}
                </li>
              ))}
            </ul>
          )}
          {!data.refreshing && results.length > 0 && withoutResults.length > 0 && <p className="border-t border-border p-4 text-xs text-muted-foreground">Not known: {withoutResults.map((c) => c.name).join(", ")}.</p>}
        </Card>
      )}

      {view === "dates" && (
        <Card className="overflow-hidden border-border bg-card">
          {dates.length === 0 ? <Empty text={data.refreshing ? "Nothing yet." : `No coming dates are known for ${forWhom}.`} /> : (
            <ul aria-label="Coming dates of my companies" className="divide-y divide-border">
              {dates.map((d) => {
                const Icon = DATE_ICONS[d.kind] ?? DATE_ICONS.meeting;
                return (
                  <li key={`${d.id}${d.kind}${d.date}${d.title}`} className="flex items-start gap-3 p-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold text-foreground">{nameOf(d.id)}</span>
                      <span className="block break-words text-foreground">{d.title}{d.kind === "payout" && " (ex-date)"}</span>
                      <span className="block text-xs text-muted-foreground">{d.source}{d.isEstimate && " · estimate, the date can change"}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm"><span className="block font-mono font-semibold text-foreground">{day(d.date)}</span><span className="block text-xs text-muted-foreground">{dayText(d.date, now)}</span></span>
                  </li>
                );
              })}
            </ul>
          )}
          {dates.some((d) => d.kind === "payout") && <p className="border-t border-border p-4 text-xs text-muted-foreground">Ex-date: you must own the share before this day to get the dividend or bonus. The price often falls by about the dividend on this day.</p>}
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Sources: official company messages, meetings and dividends from{" "}
        <a href="https://www.nseindia.com/static/rss-feed" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">NSE</a>, profits and US news from{" "}
        <a href="https://finance.yahoo.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">Yahoo Finance</a>, and headlines from Economic Times, Mint, BusinessLine and Business Standard. Headlines are found by the company's name, so sometimes one is missing or does not fit. News goes back some days, results 6 months.
      </p>
    </div>
  );
};
