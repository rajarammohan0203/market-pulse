import { ReactNode, Suspense, lazy, useRef, useState } from "react";
import { Check, ChevronRight, Plus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchFilter } from "@/components/SearchFilter";
import { FundSearch } from "@/components/FundSearch";
import { useFunds } from "@/hooks/useFunds";
import { FUND_GROUPS, FUND_SORTS, Fund, FundSort, MAX_COMPARE, TOP_FUNDS_PERIOD, formatDay, formatNav, readCodes, sortFunds } from "@/lib/funds";
import { formatPercent } from "@/lib/market";
import { YEARS, growthColor, perYear } from "@/lib/growth";

// The chart library is big, so the list does not wait for it.
const FundCompare = lazy(() => import("@/components/FundCompare").then((m) => ({ default: m.FundCompare })));

interface FundsPageProps {
  /** From the page address: "" for all, a group such as "flexi", or fund codes such as "122639,118955". */
  part: string;
  onOpen: (part: string) => void;
  /** Opens the Fund Overlap page with these codes. */
  onOverlap: (codes: string) => void;
  choice: ReactNode;
}

const IN_EACH_GROUP = 3;

const Growth = ({ fund, range, isOffline }: { fund: Fund; range: "1Y" | "3Y" | "5Y"; isOffline: boolean }) => {
  const total = fund.returns[range];
  const value = total === null ? null : YEARS[range] ? perYear(total, YEARS[range]) : total;
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{range === "1Y" ? "1 year" : `${range[0]}Y, a year`}</p>
      <p className={`font-mono text-sm font-semibold ${value === null ? "text-muted-foreground" : growthColor(value)}`}>
        {value !== null ? formatPercent(value) : <span className="font-sans text-xs font-normal">{fund.isComplete ? "Too new" : isOffline ? "—" : "Loading…"}</span>}
      </p>
    </div>
  );
};

/** Indian mutual funds by type, with search and comparison. */
export const FundsPage = ({ part, onOpen, onOverlap, choice }: FundsPageProps) => {
  const { funds, isLoading, isOffline } = useFunds();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<FundSort>("size");
  const [picked, setPicked] = useState<{ code: number; name: string }[]>([]);
  const lastList = useRef("");

  const codes = readCodes(part);
  if (codes.length) {
    return (
      <Suspense fallback={<div className="h-[440px]" />}>
        <FundCompare
          codes={codes}
          onChange={(next) => onOpen(next.join(","))}
          onOverlap={() => onOverlap(codes.join(","))}
          onBack={() => { setPicked([]); onOpen(lastList.current); }}
        />
      </Suspense>
    );
  }
  const open = FUND_GROUPS.find((g) => g.id === part);
  lastList.current = open?.id ?? "";
  const query = search.trim();

  const isPicked = (code: number) => picked.some((p) => p.code === code);
  const toggle = (fund: { code: number; name: string }) =>
    setPicked(isPicked(fund.code) ? picked.filter((p) => p.code !== fund.code) : [...picked, { code: fund.code, name: fund.name }].slice(0, MAX_COMPARE));

  const compareButton = (fund: { code: number; name: string }) => {
    const on = isPicked(fund.code);
    return (
      <Button
        size="sm"
        variant={on ? "default" : "outline"}
        aria-pressed={on}
        aria-label={`Compare ${fund.name}`}
        disabled={!on && picked.length >= MAX_COMPARE}
        onClick={() => toggle(fund)}
        className="h-9 shrink-0 px-3 text-xs"
      >
        {on ? <Check className="mr-1 h-3.5 w-3.5" /> : <Plus className="mr-1 h-3.5 w-3.5" />}Compare
      </Button>
    );
  };

  const renderCards = (list: Fund[]) => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((fund) => (
        <Card key={fund.code} className={`flex flex-col justify-between gap-3 border-border bg-card p-4 ${isPicked(fund.code) ? "border-primary" : ""}`}>
          <button onClick={() => onOpen(String(fund.code))} aria-label={fund.name} className="group text-left">
            <p className="text-xs text-muted-foreground">{fund.house} · {fund.category}</p>
            <p className="font-semibold leading-snug text-foreground group-hover:text-primary">{fund.name}</p>
            <p className="mt-1 font-mono text-lg font-bold text-foreground">
              {fund.nav === null ? <span className="font-sans text-sm font-normal text-muted-foreground">{isLoading ? "Loading…" : "Unavailable"}</span> : formatNav(fund.nav)}
              {fund.dayChange !== null && <span className={`ml-2 text-xs ${growthColor(fund.dayChange)}`}>{formatPercent(fund.dayChange)}</span>}
            </p>
          </button>
          <div className="grid grid-cols-3 gap-2">{(["1Y", "3Y", "5Y"] as const).map((range) => <Growth key={range} fund={fund} range={range} isOffline={isOffline} />)}</div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Size ₹{fund.size?.toLocaleString("en-IN")} crore</p>
            {compareButton(fund)}
          </div>
        </Card>
      ))}
    </div>
  );

  // The middle date, because liquid funds also have a price on Sundays.
  const dates = funds.map((f) => f.navTime).filter((t): t is number => t !== null).sort((a, b) => a - b);
  const priceDay = dates[Math.floor(dates.length / 2)];
  const groups = open ? [open] : FUND_GROUPS;

  return (
    <>
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">Mutual Funds</h2>
        {choice}
        <p className="text-sm text-muted-foreground">
          A mutual fund collects money from many people and buys many shares or bonds. Here are the biggest funds of each type, by AMFI's official size ({TOP_FUNDS_PERIOD}). Big does not mean best.
          These are Direct plans: they cost less than Regular plans. Search to find any other fund.
        </p>
        <p className="text-xs text-muted-foreground">
          {isOffline ? "Fund prices are not available right now. Trying again." : priceDay ? `Prices of ${formatDay(priceDay)}. Fund prices change once a day, in the evening.` : ""}
        </p>
      </div>

      <div role="group" aria-label="Types of fund" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:px-0">
        {[{ id: "", name: "All" }, ...FUND_GROUPS].map(({ id, name }) => {
          const isSelected = !query && (open?.id ?? "") === id;
          return (
            <button key={id} onClick={() => { setSearch(""); onOpen(id); }} aria-pressed={isSelected} className={`min-h-11 shrink-0 rounded-lg border px-3 text-sm font-medium transition-colors ${isSelected ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
              {name}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1"><SearchFilter value={search} onChange={setSearch} placeholder="Search any mutual fund" /></div>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as FundSort)} className="h-10 w-32 rounded-md border border-border bg-muted px-2 text-sm text-foreground sm:w-auto">
          {FUND_SORTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>

      {query.length >= 2
        ? <FundSearch query={search} onPick={(fund) => { setSearch(""); onOpen(String(fund.code)); }} renderAction={compareButton} />
        : groups.map((group) => {
          const list = sortFunds(funds.filter((f) => f.group === group.id), sort);
          return (
            <section key={group.id} aria-label={group.name} className="space-y-2">
              {open ? <h3 className="font-bold text-foreground">{group.name}</h3> : (
                <button onClick={() => onOpen(group.id)} className="flex min-h-11 items-center gap-2 text-left hover:text-primary">
                  <h3 className="font-bold">{group.name}</h3><span className="text-sm text-muted-foreground">See {list.length}</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              )}
              <p className="text-sm text-muted-foreground">{group.about}</p>
              {renderCards(open ? list : list.slice(0, IN_EACH_GROUP))}
            </section>
          );
        })}

      <p className="text-xs text-muted-foreground">Prices and returns: AMFI, the official body of the fund companies, and mfapi.in, a free copy of its prices. "Too new" means the fund did not exist yet that long ago.</p>

      {picked.length > 0 && (
        <div role="region" aria-label="Chosen funds" className="sticky bottom-20 z-30 flex flex-wrap items-center gap-2 rounded-lg border border-primary bg-card p-3 shadow-lg md:bottom-4">
          <div className="flex min-w-0 flex-1 basis-60 flex-wrap gap-2">
            {picked.map((fund) => (
              <span key={fund.code} className="flex max-w-full items-center gap-1 rounded-md bg-muted pl-2 text-xs text-foreground">
                <span className="truncate">{fund.name}</span>
                <button onClick={() => toggle(fund)} aria-label={`Remove ${fund.name}`} className="flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
              </span>
            ))}
          </div>
          <Button disabled={picked.length < 2} onClick={() => onOpen(picked.map((p) => p.code).join(","))}>
            {picked.length < 2 ? "Choose one more" : `Compare ${picked.length} funds`}
          </Button>
        </div>
      )}
    </>
  );
};
