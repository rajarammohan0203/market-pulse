import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, ChevronRight, Search, X } from "lucide-react";
import { AlertList } from "@/components/AlertList";
import { SourceLink } from "@/components/SourceLink";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useServerData } from "@/hooks/useServerData";
import { NEWS_SOURCES, News, NewsAlert, NewsItem, OFFICIAL, OFFICIAL_SOURCES, TOPICS, ago, dayName, findNews, officialFirst, siteOf, topStories } from "@/lib/news";

interface NewsPanelProps {
  /** Topic from the page address, or "" for all. */
  part: string;
  onOpen: (part: string) => void;
  alerts: NewsAlert[];
  onOpenAlert: (alert: NewsAlert) => void;
  onSeen: () => void;
  /** Opens the news about My Stocks. Missing when there are no stocks. */
  onOpenMine?: () => void;
}

const IN_EACH_TOPIC = 4;
const IN_LIST = 14;
const IN_TOP = 5;
const IN_OFFICIAL = 5;
const IMPORTANT = 3;
const PAGES = [{ id: "", name: "Top news" }, { id: OFFICIAL, name: "Official" }, ...TOPICS];

interface StoryProps {
  item: NewsItem;
  now: number;
  /** With the text of the source and the other publishers. */
  isLong?: boolean;
  isFirst?: boolean;
}

/** The whole row opens the article. The other publishers have their own links. Headlines you opened become grey. */
const Story = ({ item, now, isLong, isFirst }: StoryProps) => (
  <li className="relative px-4 py-3.5 transition-colors hover:bg-muted/40">
    <a href={item.link} target="_blank" rel="noopener noreferrer" className={`block break-words font-semibold text-foreground visited:text-muted-foreground after:absolute after:inset-0 hover:text-primary ${isFirst ? "text-lg leading-7 md:text-xl" : "text-[15px] leading-6"}`}>
      {item.title}
    </a>
    {isLong && item.summary && <p className={`mt-1 break-words text-sm leading-6 text-muted-foreground ${isFirst ? "" : "line-clamp-2"}`}>{item.summary}</p>}
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
      {item.official && <BadgeCheck className="h-4 w-4 text-primary" aria-label="Official" />}
      <span className="font-medium text-foreground">{item.source}</span>
      <span aria-hidden>·</span>
      <span>{item.isDay ? dayName(item.time, now, true) : ago(item.time, now)}</span>
      {item.official && <><span aria-hidden>·</span><span>{siteOf(item.link)}</span></>}
      {isLong && Boolean(item.also?.length) && (
        <span className="basis-full sm:basis-auto">
          Also in {item.also!.map((other, i) => <span key={other.link}>{i > 0 && ", "}<a href={other.link} target="_blank" rel="noopener noreferrer" className="relative z-10 inline-block py-1 text-foreground underline underline-offset-2 hover:text-primary">{other.source}</a></span>)}
        </span>
      )}
    </p>
  </li>
);

const Heading = ({ name, icon: Icon, onOpen }: { name: string; icon: typeof BadgeCheck; onOpen: () => void }) => (
  <button onClick={onOpen} className="flex min-h-12 w-full items-center gap-2 border-b border-border px-4 text-left hover:text-primary">
    <Icon className="h-4 w-4 shrink-0 text-primary" /><h3 className="flex-1 font-bold">{name}</h3>
    <span className="text-xs text-muted-foreground">See all</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
  </button>
);

/** One topic or the search: newest first, with a heading for each day. */
const DayList = ({ label, items, now }: { label: string; items: NewsItem[]; now: number }) => {
  const days = new Map<string, NewsItem[]>();
  for (const item of items) {
    const day = dayName(item.time, now);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return (
    <div role="region" aria-label={label} className="max-w-4xl space-y-4">
      {[...days].map(([day, stories]) => (
        <section key={day} aria-label={day}>
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{day}</h3>
          <Card className="overflow-hidden bg-card"><ul className="divide-y divide-border">{stories.map((item) => <Story key={item.link} item={item} now={now} isLong />)}</ul></Card>
        </section>
      ))}
    </div>
  );
};

/** Headlines by topic, with the most important ones first. */
export const NewsPanel = ({ part, onOpen, alerts, onOpenAlert, onSeen, onOpenMine }: NewsPanelProps) => {
  const { data, isFailed } = useServerData<News>("/api/news", 5 * 60_000);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(onSeen, [onSeen]);

  // On phones the open topic can be outside the row of buttons.
  const topics = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setShowAll(false);
    topics.current?.querySelector("[aria-pressed=true]")?.scrollIntoView?.({ inline: "center", block: "nearest" });
  }, [part]);

  const now = Date.now();
  const items = useMemo(() => data?.items ?? [], [data]);
  const page = PAGES.find((p) => p.id === part) ?? PAGES[0];
  const isSearching = search.trim().length > 1;
  const inPage = page.id === "" ? items : items.filter((item) => (page.id === OFFICIAL ? item.official : item.topics.includes(page.id)));
  const list = isSearching ? findNews(inPage, search) : inPage;
  const isSummary = page.id === "" && !isSearching;

  // In the summary each story is shown once.
  const important = alerts.slice(0, IMPORTANT);
  const used = new Set(important.map((alert) => alert.link));
  const take = (stories: NewsItem[], count: number) => {
    const chosen = stories.filter((item) => !used.has(item.link)).slice(0, count);
    chosen.forEach((item) => used.add(item.link));
    return chosen;
  };
  const top = take(topStories(items.filter((item) => !used.has(item.link)), IN_TOP, now), IN_TOP);
  const official = take(officialFirst(items, now), IN_OFFICIAL);
  const groups = TOPICS.map((t) => ({ ...t, stories: take(items.filter((item) => !item.official && item.topics.includes(t.id)), IN_EACH_TOPIC) })).filter((group) => group.stories.length > 0);

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-foreground">Market News</h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="text" inputMode="search" aria-label="Search the news" placeholder={page.id ? `Search in ${page.name}` : "Search the news"} maxLength={60} value={search} onChange={(e) => { setSearch(e.target.value); setShowAll(false); }} className="h-11 border-border bg-card pl-9 pr-11" />
            {search && <button onClick={() => setSearch("")} aria-label="Clear the search" className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
          </div>
        </div>
        <div ref={topics} role="group" aria-label="Topics" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:px-0">
          {PAGES.map(({ id, name }) => (
            <button key={id} onClick={() => onOpen(id)} aria-pressed={page.id === id} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${page.id === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
              {id === OFFICIAL && <BadgeCheck className="h-4 w-4 text-primary" />}{name}
            </button>
          ))}
        </div>
      </div>

      {isSummary && important.length > 0 && (
        <Card role="region" aria-label="Important now" className="overflow-hidden border-negative/40 bg-card">
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <h3 className="font-bold text-foreground">Important now</h3>
            {onOpenMine && <Button variant="ghost" className="h-11 px-2 text-sm text-primary" onClick={onOpenMine}>News about my stocks<ChevronRight className="ml-1 h-4 w-4" /></Button>}
          </div>
          <AlertList alerts={important} onOpen={onOpenAlert} />
        </Card>
      )}

      {items.length === 0 && (
        <p role="status" className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {isFailed || (data && !data.refreshing) ? "News is not available right now. Trying again by itself." : "Loading news…"}
        </p>
      )}

      {items.length > 0 && !isSummary && (
        <>
          {page.id === OFFICIAL && !isSearching && <p className="max-w-4xl text-sm text-muted-foreground">Written by the offices themselves: central banks, SEBI and government bodies. Daily formalities are left out. Every link opens the office's own website.</p>}
          {(isSearching || list.length === 0) && (
            <p role="status" className="text-sm text-muted-foreground">
              {isSearching ? `${list.length || "No"} ${list.length === 1 ? "headline" : "headlines"} with "${search.trim()}"${page.id ? ` in ${page.name}` : ""}.` : "No news about this right now."}
              {isSearching && page.id !== "" && <Button variant="link" className="h-11 px-2" onClick={() => onOpen("")}>Search in all news</Button>}
            </p>
          )}
          <DayList label={isSearching ? "Search results" : page.name} items={showAll ? list : list.slice(0, IN_LIST)} now={now} />
          {!showAll && list.length > IN_LIST && <Button variant="outline" className="h-11" onClick={() => setShowAll(true)}>Show {list.length - IN_LIST} more</Button>}
        </>
      )}

      {items.length > 0 && isSummary && (
        <>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
            {top.length > 0 && (
              <Card role="region" aria-label="Top stories" className="overflow-hidden bg-card lg:col-span-2">
                <h3 className="flex min-h-12 items-center border-b border-border px-4 font-bold">Top stories</h3>
                <ul className="divide-y divide-border">{top.map((item, i) => <Story key={item.link} item={item} now={now} isLong isFirst={i === 0} />)}</ul>
              </Card>
            )}
            {official.length > 0 && (
              <Card role="region" aria-label="Official" className="overflow-hidden bg-card">
                <Heading name="Official" icon={BadgeCheck} onOpen={() => onOpen(OFFICIAL)} />
                <ul className="divide-y divide-border">{official.map((item) => <Story key={item.link} item={item} now={now} />)}</ul>
              </Card>
            )}
          </div>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {groups.map(({ id, name, icon, stories }) => (
              <Card key={id} role="region" aria-label={name} className="overflow-hidden bg-card">
                <Heading name={name} icon={icon} onOpen={() => onOpen(id)} />
                <ul className="divide-y divide-border">{stories.map((item) => <Story key={item.link} item={item} now={now} />)}</ul>
              </Card>
            ))}
          </div>
        </>
      )}

      <div className="space-y-1 text-xs leading-6 text-muted-foreground">
        <p><BadgeCheck className="mr-1 inline h-4 w-4 text-primary" aria-hidden />Official: {OFFICIAL_SOURCES.map(([name, site], i) => <span key={name}>{i > 0 && ", "}<SourceLink href={site}>{name}</SourceLink></span>)}.</p>
        <p>Newspapers and news websites: {NEWS_SOURCES.map(([name, site], i) => <span key={name}>{i > 0 && ", "}<SourceLink href={site}>{name}</SourceLink></span>)}.</p>
        <p>Every headline opens the website of its source. Long headlines are cut, and share tips are left out.</p>
      </div>
    </>
  );
};
