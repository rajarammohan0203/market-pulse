import { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectorTabs } from "@/components/SectorTabs";
import { Asset, SortId, formatPercent, sortAssets } from "@/lib/market";
import { Sector, sectorDay } from "@/lib/sectors";

interface StocksPageProps {
  title: string;
  about: string;
  /** Buttons to change between India, US companies and US funds. */
  choice: ReactNode;
  /** Extra information above the sectors. */
  extra?: ReactNode;
  stocks: Asset[];
  sectors: Sector[];
  /** Sector id from the page address, or "" for all. */
  sector: string;
  onOpenSector: (sector: string) => void;
  sort: SortId;
  /** Cards are shown sector by sector. A table is one long list. */
  isGrouped: boolean;
  toolbar: ReactNode;
  renderList: (assets: Asset[]) => ReactNode;
  /** Shown in place of the list while the user searches. */
  searchResults: ReactNode;
}

const Average = ({ value }: { value: number | null }) =>
  value === null ? null : <span className={`font-mono text-sm font-semibold ${value < 0 ? "text-negative" : "text-positive"}`}>{formatPercent(value)}</span>;

/** A list of companies or funds, arranged by sector. */
export const StocksPage = ({ title, about, choice, extra, stocks, sectors, sector, onOpenSector, sort, isGrouped, toolbar, renderList, searchResults }: StocksPageProps) => {
  const groups = sectors
    .map((s) => ({ ...s, stocks: sortAssets(stocks.filter((a) => a.sector === s.id), sort === "default" ? "size" : sort) }))
    .filter((s) => s.stocks.length > 0);
  const open = groups.find((s) => s.id === sector);
  const day = open && sectorDay(open.stocks);
  const showGroups = !open && isGrouped && sort === "default";

  const list = open && day ? (
    <>
      <Card className="border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-foreground">{open.name}</h3>
          {day.average !== null && <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-positive">{day.up} up</span>, <span className="font-semibold text-negative">{day.down} down</span> · average <Average value={day.average} />
          </p>}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{open.about}</p>
      </Card>
      {renderList(open.stocks)}
    </>
  ) : showGroups ? groups.map((group) => (
    <section key={group.id} aria-label={group.name}>
      <button onClick={() => onOpenSector(group.id)} className="mb-2 flex min-h-11 items-center gap-2 text-left hover:text-primary">
        <h3 className="font-bold">{group.name}</h3>
        <span className="text-sm text-muted-foreground">{group.stocks.length}</span>
        <Average value={sectorDay(group.stocks).average} />
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </button>
      {renderList(group.stocks)}
    </section>
  )) : renderList(sortAssets(stocks, sort === "default" ? "size" : sort));

  return (
    <>
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        {choice}
        <p className="text-sm text-muted-foreground">{about}</p>
      </div>
      {extra}
      <SectorTabs stocks={stocks} sectors={sectors} selected={searchResults ? "none" : open?.id ?? ""} onOpen={onOpenSector} />
      {toolbar}

      {searchResults ?? list}
    </>
  );
};
