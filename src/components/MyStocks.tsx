import { ReactNode } from "react";
import { BellRing, ChevronRight, FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/Choice";
import type { AddKind } from "@/components/HoldingDialog";
import { ChangeBadge } from "@/components/ChangeBadge";
import { SpreadChart } from "@/components/SpreadChart";
import { AssetRanges } from "@/components/RangeBar";
import { Asset, formatNumber, formatPercent, formatPrice } from "@/lib/market";
import { Money, RUPEES } from "@/lib/region";
import { Holding, isFund, totalOf, valueOf } from "@/lib/stocks";

interface MyStocksProps {
  holdings: Holding[];
  assets: Asset[];
  onAdd: (kind?: AddKind) => void;
  onImport: () => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  onSelect: (asset: Asset) => void;
  /** "" = the stocks, "news" = news and results. */
  part: string;
  onOpenPart: (part: string) => void;
  /** Opened with the button "My warnings". */
  isWarningsOpen: boolean;
  onWarnings: () => void;
  warnings: ReactNode;
  news: ReactNode;
  /** The totals are in this money. */
  money: Money;
  /** What "Add stock" searches first: Indian or US companies. */
  first: "IN" | "US";
}

const colour = (value: number) => (value < 0 ? "text-negative" : "text-positive");
const signed = (value: number, unit: string) => `${value < 0 ? "-" : "+"}${formatPrice(Math.abs(value), unit)}`;

const Totals = ({ holdings, assets, money }: Pick<MyStocksProps, "holdings" | "assets" | "money">) => {
  const signedMoney = (rupees: number) => `${rupees < 0 ? "-" : "+"}${money.text(Math.abs(rupees))}`;
  const total = totalOf(holdings, assets);
  const isLoading = holdings.some((h) => h.quantity > 0 && assets.find((a) => a.id === h.id)?.status === "loading");
  return (
    <>
      {total.invested > 0 && (
        <dl className="[overflow-wrap:anywhere] grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-sm lg:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">You paid</dt><dd className="font-mono font-semibold">{money.text(total.invested)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Value now</dt><dd className="font-mono font-semibold">{money.text(total.value)}{money !== RUPEES && <span className="block text-xs font-normal text-muted-foreground">{RUPEES.text(total.value)}</span>}</dd></div>
          <div>
            <dt className="text-xs text-muted-foreground">{total.profit < 0 ? "Total loss" : "Total profit"}</dt>
            <dd className={`font-mono font-bold ${colour(total.profit)}`}>{signedMoney(total.profit)} ({formatPercent(total.percent)})</dd>
          </div>
          <div><dt className="text-xs text-muted-foreground">Change today</dt><dd className={`font-mono font-semibold ${colour(total.today)}`}>{signedMoney(total.today)}</dd></div>
        </dl>
      )}
      {total.missing > 0 && !isLoading && <p className="mt-2 text-xs text-accent">{total.missing} without a price right now, so not counted in the total.</p>}
    </>
  );
};

const AddButton = ({ onAdd }: { onAdd: () => void }) => (
  <Button size="sm" onClick={onAdd} className="h-11 shrink-0"><Plus className="mr-1 h-4 w-4" /> Add stock</Button>
);

/** Short version for the dashboard. */
export const MyStocksSummary = ({ holdings, assets, onAdd, onOpenPage, money, first }: Pick<MyStocksProps, "holdings" | "assets" | "onAdd" | "money" | "first"> & { onOpenPage: () => void }) => (
  <Card className="space-y-3 border-border bg-card p-4" role="region" aria-label="My stocks">
    <div className="flex items-center justify-between gap-3">
      {holdings.length > 0 ? (
        <button onClick={onOpenPage} className="flex min-h-11 items-center gap-1 font-bold text-foreground hover:text-primary">
          My stocks <span className="font-normal text-muted-foreground">({holdings.length})</span> <ChevronRight className="h-4 w-4" />
        </button>
      ) : (
        <div>
          <h2 className="font-bold text-foreground">My stocks</h2>
          <p className="text-sm text-muted-foreground">Add a company to follow its price, or to see your profit or loss.</p>
        </div>
      )}
      <AddButton onAdd={() => onAdd(first)} />
    </div>
    <Totals holdings={holdings} assets={assets} money={money} />
  </Card>
);

const SMALL = "h-auto min-h-11 justify-start whitespace-normal px-3 text-left sm:justify-center";

export const MyStocks = ({ holdings, assets, onAdd, onImport, onEdit, onRemove, onSelect, part, onOpenPart, isWarningsOpen, onWarnings, warnings, news, money, first }: MyStocksProps) => {
  const hasForeign = holdings.some((h) => h.quantity > 0 && assets.find((a) => a.id === h.id)?.category === "us-stocks");
  return (
  <div className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold text-foreground">My Stocks</h2>
      <AddButton onAdd={() => onAdd(first)} />
    </div>
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <Button variant="outline" className={SMALL} onClick={() => onAdd(first === "US" ? "IN" : "US")}><Plus className="mr-2 h-4 w-4 shrink-0" />{first === "US" ? "Add Indian stock" : "Add US stock"}</Button>
      <Button variant="outline" className={SMALL} onClick={() => onAdd("MF")}><Plus className="mr-2 h-4 w-4 shrink-0" />Add mutual fund</Button>
      <Button variant="outline" className={SMALL} onClick={onImport}><FileUp className="mr-2 h-4 w-4 shrink-0" />Import from Zerodha or Groww</Button>
      <Button variant="outline" className={SMALL} aria-expanded={isWarningsOpen} onClick={onWarnings}><BellRing className="mr-2 h-4 w-4 shrink-0" />My warnings</Button>
    </div>
    {isWarningsOpen && warnings}
    {holdings.length > 0 && <Choice label="My Stocks pages" options={[["", "My stocks"], ["news", "News & results"]]} selected={part === "news" ? "news" : ""} onSelect={onOpenPart} />}

    {holdings.length > 0 && part === "news" ? news : holdings.length === 0 ? (
      <Card className="border-border bg-card p-8 text-center">
        <p className="font-medium text-foreground">No stocks yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Add any Indian or US company, or a mutual fund. If you bought shares, you can see your profit or loss here.</p>
      </Card>
    ) : (
      <>
        <div><Totals holdings={holdings} assets={assets} money={money} /></div>
        <SpreadChart holdings={holdings} assets={assets} money={money} />
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {holdings.map((holding) => {
            const asset = assets.find((a) => a.id === holding.id);
            if (!asset) return null;
            const result = valueOf(holding, asset.price);
            return (
              <li key={holding.id}>
                <Card className="flex h-full flex-col border-border bg-card">
                  <button onClick={() => onSelect(asset)} className="flex w-full items-start justify-between gap-3 p-4 pb-2 text-left hover:text-primary">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{asset.name}</span>
                      <span className="block text-xs text-muted-foreground">{asset.symbol}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-mono font-semibold text-foreground">{formatPrice(asset.price, asset.unit)}</span>
                      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">{asset.status === "live" && "Today"} <ChangeBadge asset={asset} /></span>
                    </span>
                  </button>
                  {!isFund(holding.id) && <div className="px-4 pb-2"><AssetRanges asset={asset} /></div>}
                  <div className="mt-auto flex items-center justify-between gap-2 pb-1 pl-4 pr-1">
                    <p className="min-w-0 text-xs text-muted-foreground">
                      {holding.quantity ? `${formatNumber(holding.quantity)} ${isFund(holding.id) ? "unit" : "share"}${holding.quantity === 1 ? "" : "s"} × ${formatPrice(holding.buyPrice, asset.unit)}` : "Only following"}
                      {result && <span className={`block font-mono text-sm font-semibold ${colour(result.profit)}`}>{signed(result.profit, asset.unit)} ({formatPercent(result.percent)})</span>}
                    </p>
                    <div className="flex shrink-0">
                      <button onClick={() => onEdit(holding.id)} aria-label={`Edit ${asset.name}`} title="Edit" className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:text-primary">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => onRemove(holding.id)} aria-label={`Delete ${asset.name}`} title="Delete" className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:text-negative">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted-foreground">Profit and loss are before brokerage, charges and tax. {money !== RUPEES ? `The totals are in ${money.unit === "€" ? "euros" : "dollars"}, at today's exchange rate. Gain or loss from the exchange rate itself is not counted. ` : hasForeign && "The total is in rupees, with foreign shares changed at today's dollar rate (won for Samsung). Gain or loss from the exchange rate itself is not counted. "} Your stocks are saved only in this browser.</p>
      </>
    )}
  </div>
  );
};
