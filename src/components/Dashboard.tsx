import { memo, useState } from "react";
import { BookOpen, ChevronRight, HeartPulse, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ChangeBadge } from "@/components/ChangeBadge";
import { Choice } from "@/components/Choice";
import { CountryChoice } from "@/components/CountryChoice";
import { Flag } from "@/components/Flag";
import { SectorTabs } from "@/components/SectorTabs";
import { METRICS, formatDollars, formatMonth, formatTonnes, rank, repoSteps, tenYear, useEconomy, useWorld } from "@/lib/economy";
import { levelOf, readCheck, scoreOf } from "@/lib/check";
import { MARKETS, ownFirst } from "@/lib/hours";
import { Region, RegionId } from "@/lib/region";
import { Asset, flashClass, formatPercent, formatPrice, topMovers } from "@/lib/market";
import { Section } from "@/lib/nav";
import { SECTORS, US_SECTORS } from "@/lib/sectors";

/** The prices most people of this country look at first. Everything else is on its own page. */
export const KeyPrices = memo(({ assets, region, onRegion, onSelect }: { assets: Asset[]; region: Region; onRegion: (id: RegionId) => void; onSelect: (asset: Asset) => void }) => (
  <>
    {region.prices.map(([title, ids], group) => (
      <section key={title} aria-label={title} className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-foreground">{title}</h2>
          {group === 0 && <CountryChoice region={region} onChange={onRegion} />}
        </div>
        {/* Five cards: on phones the first one is wide, so no hole is left. */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
          {ids.map((id, i) => {
            const asset = assets.find((a) => a.id === id);
            if (!asset) return null;
            return (
              <button key={id} onClick={() => onSelect(asset)} className={`flex min-w-0 gap-x-3 gap-y-1.5 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 sm:p-4 ${i === 0 ? "col-span-2 items-center justify-between lg:col-span-1 lg:flex-col lg:items-start lg:justify-start" : "flex-col"} ${flashClass(asset)}`}>
                <span className="min-w-0 max-w-full">
                  <span className="block truncate text-sm text-muted-foreground">{id === "petrol" ? "Petrol (Chennai)" : asset.name}</span>
                  <span className={`mt-0.5 block truncate font-bold text-foreground ${i === 0 ? "text-2xl lg:text-xl" : "text-lg sm:text-xl"}`}>{formatPrice(asset.price, asset.unit)}{asset.unit.includes("/") && asset.price !== null && <span className="text-xs font-normal text-muted-foreground"> /{asset.unit.split("/")[1]}</span>}</span>
                </span>
                <span className="flex shrink-0"><ChangeBadge asset={asset} /></span>
              </button>
            );
          })}
        </div>
      </section>
    ))}
  </>
));
KeyPrices.displayName = "KeyPrices";

/** The main index of each big country: change today, and if the market is open now. */
export const WorldMarkets = memo(({ assets, region, onSelect, onOpen }: { assets: Asset[]; region: Region; onSelect: (asset: Asset) => void; onOpen: (section: Section) => void }) => (
  <section aria-label="World markets" className="space-y-2">
    <div className="flex items-center justify-between">
      <h2 className="font-bold text-foreground">World markets</h2>
      <button onClick={() => onOpen("global-indices")} className="-my-2 min-h-11 text-sm text-primary hover:underline">See all</button>
    </div>
    <ul className="grid grid-cols-1 gap-x-8 rounded-lg border border-border bg-card px-3 min-[430px]:grid-cols-2 sm:px-4 xl:grid-cols-3">
      {ownFirst(MARKETS, region.market).map(({ id, flag, name }) => {
        const asset = assets.find((a) => a.id === id);
        if (!asset) return null;
        const isOpen = asset.marketState === "REGULAR";
        const change = asset.status === "live" ? asset.changePercent : null;
        return (
          <li key={id}>
            <button onClick={() => onSelect(asset)} className="flex min-h-12 w-full items-center gap-2.5 text-left text-sm hover:text-primary">
              <Flag code={flag} className="h-3.5" />
              <span className="min-w-0 flex-1 truncate"><span className="font-medium">{name}</span> <span className="text-xs text-muted-foreground">{asset.name}</span></span>
              {asset.marketState && <span className={`text-xs ${isOpen ? "font-semibold text-positive" : "text-muted-foreground"}`}>{isOpen ? "open" : "closed"}</span>}
              <span className={`w-16 shrink-0 text-right font-mono text-xs font-semibold ${change === null || change === 0 ? "text-muted-foreground" : change > 0 ? "text-positive" : "text-negative"}`}>{change === null ? "–" : formatPercent(change)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  </section>
));
WorldMarkets.displayName = "WorldMarkets";

const Fact = ({ title, value, note, onClick }: { title: string; value: string; note: string; onClick: () => void }) => (
  <button onClick={onClick} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 sm:p-4">
    <span className="min-w-0">
      <span className="block text-sm text-muted-foreground">{title}</span>
      <span className="mt-1 block text-lg font-bold text-foreground">{value}</span>
      <span className="block text-xs text-muted-foreground">{note}</span>
    </span>
    <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
  </button>
);

/** Repo rate, bond yield, GDP and gold of India. Each opens its page. */
export const EconomyFacts = memo(({ onOpen }: { onOpen: (section: Section, part?: string) => void }) => {
  const { data: economy } = useEconomy();
  const { data: world } = useWorld();
  const repo = economy?.india?.repo ?? null;
  const step = repoSteps(repo).slice(-1)[0];
  const bond = tenYear(economy?.india?.bonds ?? [], Date.now());
  const india = world?.countries.IND;
  const place = world ? rank(METRICS[0], world.countries).findIndex((row) => row.code === "IND") + 1 : 0;
  return (
    <section aria-label="India's economy" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-foreground">India's economy</h2>
        <button onClick={() => onOpen("india")} className="-my-2 min-h-11 text-sm text-primary hover:underline">See all states</button>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Fact title="RBI repo rate" value={repo === null ? "–" : `${repo.toFixed(2)}%`} note={repo === null ? "" : `${step.change > 0 ? "Up" : "Down"} ${Math.abs(step.change).toFixed(2)}${step.month ? ` in ${formatMonth(step.month)}` : " now"}`} onClick={() => onOpen("bonds")} />
        <Fact title="10-year bond" value={bond ? `${bond.yield.toFixed(2)}%` : "–"} note="Yearly yield" onClick={() => onOpen("bonds")} />
        <Fact title="GDP" value={india?.gdp ? formatDollars(india.gdp) : "–"} note={india?.gdp ? `Number ${place} in the world` : ""} onClick={() => onOpen("world")} />
        <Fact title="Gold of the RBI" value={india?.gold ? formatTonnes(india.gold) : "–"} note={india?.goldMonth ? `Report of ${formatMonth(india.goldMonth)}` : ""} onClick={() => onOpen("world", "gold")} />
      </div>
    </section>
  );
});
EconomyFacts.displayName = "EconomyFacts";

const Movers = ({ title, assets, onSelect }: { title: string; assets: Asset[]; onSelect: (asset: Asset) => void }) => (
  <div className="min-w-0">
    <h3 className="text-sm text-muted-foreground">{title}</h3>
    {assets.length === 0 && <p className="py-2 text-sm text-muted-foreground">None right now</p>}
    {assets.map((asset) => (
      <button key={asset.id} onClick={() => onSelect(asset)} className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-border/60 text-left text-sm last:border-0 hover:text-primary">
        <span className="truncate font-medium">{asset.name}</span>
        <span className="flex shrink-0 gap-3 font-mono text-xs">
          <span className="text-muted-foreground">{formatPrice(asset.price, asset.unit)}</span>
          <span className={`w-16 text-right font-semibold ${asset.changePercent! >= 0 ? "text-positive" : "text-negative"}`}>{formatPercent(asset.changePercent)}</span>
        </span>
      </button>
    ))}
  </div>
);

interface ShareMarketProps {
  indian: Asset[];
  american: Asset[];
  onSelect: (asset: Asset) => void;
  onOpenSector: (market: "stocks" | "us-stocks", sector: string) => void;
  /** The market that is open first. */
  first: "in" | "us";
}

/** How the companies are doing: up and down, biggest moves, and sectors. India or US. */
export const ShareMarket = memo(({ indian, american, onSelect, onOpenSector, first }: ShareMarketProps) => {
  const [market, setMarket] = useState<"in" | "us">(first);
  const stocks = market === "in" ? indian : american;
  const known = stocks.filter((a) => a.changePercent !== null);
  const rising = known.filter((a) => a.changePercent! > 0).length;
  const falling = known.filter((a) => a.changePercent! < 0).length;
  const { gainers, losers } = topMovers(known, 3);
  const session = known[0]?.asOf ? new Date(known[0].asOf).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: market === "in" ? "Asia/Kolkata" : "America/New_York" }) : null;

  return (
    <Card role="region" aria-label="Share market" className="space-y-4 border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-foreground">Share market</h2>
        <Choice<"in" | "us"> label="Country" options={[["in", "India"], ["us", "US"]]} selected={market} onSelect={setMarket} />
      </div>
      {known.length > 0 ? (
        <>
          <div>
            <p className="text-sm text-foreground">
              <span className="font-bold text-positive">{rising} up</span>, <span className="font-bold text-negative">{falling} down</span>
              <span className="text-muted-foreground"> of {known.length} big companies{session && `, ${session}`}</span>
            </p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted">
              <div className="bg-positive" style={{ width: `${(rising / known.length) * 100}%` }} />
              <div className="ml-auto bg-negative" style={{ width: `${(falling / known.length) * 100}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-8">
            <Movers title="Biggest rise" assets={gainers} onSelect={onSelect} />
            <Movers title="Biggest fall" assets={losers} onSelect={onSelect} />
          </div>
          <div className="min-w-0 space-y-2">
            <h3 className="text-sm text-muted-foreground">Sectors, average change</h3>
            <SectorTabs stocks={stocks} sectors={market === "in" ? SECTORS : US_SECTORS} selected="none" onOpen={(sector) => onOpenSector(market === "in" ? "stocks" : "us-stocks", sector)} />
          </div>
        </>
      ) : <p className="text-sm text-muted-foreground">Prices are not here yet.</p>}
    </Card>
  );
});
ShareMarket.displayName = "ShareMarket";

/** The first thing that a new visitor sees. After the check it is only a small line with the score. */
export const CheckCard = ({ onOpen }: { onOpen: (section: Section) => void }) => {
  const [saved] = useState(readCheck);
  const score = saved && scoreOf(saved.answers);
  return (
    <button onClick={() => onOpen("check")} className={`flex min-h-14 w-full items-center gap-3 rounded-lg border bg-card text-left transition-colors hover:border-primary ${saved ? "border-border px-4 py-2" : "border-primary/40 px-4 py-3"}`}>
      <HeartPulse className={`${saved ? "h-5 w-5" : "h-7 w-7"} shrink-0 text-primary`} />
      <span className="min-w-0 flex-1">
        {score !== null
          ? <span className="block text-sm text-foreground">Your money health: <strong className="font-mono">{score}/100</strong>, {levelOf(score).name.toLowerCase()}</span>
          : <><span className="block text-lg font-bold leading-snug text-foreground">Is your money healthy?</span><span className="block text-sm text-muted-foreground">Free check in 2 minutes, no login</span></>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
};

/** For people abroad: the check asks about Indian deposits and loans, but this works in every country. */
export const SalaryCard = ({ region, onOpen }: { region: Region; onOpen: (section: Section, part?: string) => void }) => (
  <button onClick={() => onOpen("salary", region.country)} className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-primary/40 bg-card px-4 py-3 text-left transition-colors hover:border-primary">
    <Wallet className="h-7 w-7 shrink-0 text-primary" />
    <span className="min-w-0 flex-1">
      <span className="block text-lg font-bold leading-snug text-foreground">{region.id === "US" || region.id === "NL" ? `The ${region.name}` : region.name} or India: where is more left?</span>
      <span className="block text-sm text-muted-foreground">Compare your salary after tax, and what it buys. No login</span>
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
  </button>
);

export const LearnLink = ({ onLearn }: { onLearn: () => void }) => (
  <button onClick={onLearn} className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-primary/50">
    <BookOpen className="h-5 w-5 shrink-0 text-primary" />
    <span className="flex-1"><span className="block font-bold text-foreground">New to the market? Start here</span><span className="block text-sm text-muted-foreground">Shares, mutual funds, bonds and gold in simple English</span></span>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
  </button>
);
