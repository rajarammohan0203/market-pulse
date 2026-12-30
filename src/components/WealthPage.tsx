import { useEffect, useId, useMemo, useState } from "react";
import { ChevronRight, FileUp, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BackupCard } from "@/components/BackupCard";
import { NumberField, rupees, toAmount } from "@/components/CalculatorCard";
import { readLoans } from "@/lib/loans";
import { Asset } from "@/lib/market";
import { Section } from "@/lib/nav";
import { Holding } from "@/lib/stocks";
import { GroupId, MAX_ITEMS, MAX_MONEY, WEALTH_KINDS, Wealth, WealthItem, WealthKind, depositValue, isMetal, itemValue, kindInfo, readPast, readWealth, rememberWealth, saveWealth, wealthFacts, wealthOf } from "@/lib/wealth";

// The same colours as the ring on My Stocks. Each kind keeps its colour, and its name is always next to it.
const COLORS: Record<GroupId, string> = { shares: "#338ced", metal: "#d28e05", funds: "#00a888", property: "#e76624", bank: "#9887ef", pension: "#e24d8b", other: "#5b616c" };
const OLD_AFTER = 180 * 24 * 3600_000;

interface Row { id: string; kind: WealthKind; name: string; amount: string; rate: string; years: string; start: string; at: number }
const text = (n: number) => (n ? String(n) : "");
const toRow = (i: WealthItem): Row => ({ ...i, amount: text(i.amount), rate: text(i.rate), years: text(i.years) });
const toItem = (r: Row): WealthItem => ({ ...r, amount: Math.min(toAmount(r.amount), MAX_MONEY), rate: Math.min(toAmount(r.rate), 20), years: Math.min(toAmount(r.years), 20) });

const HINTS: Partial<Record<WealthKind, string>> = {
  ppf: "The balance is in your bank app or post office passbook.",
  epf: "The balance is in the UMANG app or on the EPFO passbook website. Log in only there.",
  nps: "The value is in the app of your NPS company (Protean, KFintech or CAMS).",
  gold22: "Weigh only the gold, without stones. A shop pays less than this when you sell, because making charges are lost.",
  gold24: "For coins and bars.",
  property: "What you could really get today. Be careful, and guess low.",
  other: "For example bonds, crypto, or money that a friend owes you.",
};

const ItemRow = ({ row, assets, now, onChange, onRemove }: { row: Row; assets: Asset[]; now: number; onChange: (row: Row) => void; onRemove: () => void }) => {
  const id = useId();
  const item = toItem(row);
  const value = itemValue(item, assets, now);
  const deposit = item.kind === "fd" ? depositValue(item, now) : null;
  const change = (more: Partial<Row>) => onChange({ ...row, ...more, at: Date.now() });
  const title = kindInfo(row.kind)[1];
  return (
    <li>
      <Card role="group" aria-label={row.name || title} className="flex h-full flex-col gap-3 border-border bg-card p-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="text-xs text-muted-foreground">Kind</label>
            <select id={id} value={row.kind} onChange={(e) => change({ kind: e.target.value as WealthKind, ...(isMetal(e.target.value as WealthKind) !== isMetal(row.kind) ? { amount: "" } : {}) })} className="mt-1 h-11 w-full rounded-md border border-border bg-muted px-2 text-base text-foreground sm:text-sm">
              {WEALTH_KINDS.map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
            </select>
          </div>
          <Button variant="ghost" onClick={onRemove} aria-label={`Delete ${row.name || title}`} className="h-11 w-11 shrink-0 p-0 text-muted-foreground"><Trash2 className="h-4 w-4" /></Button>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
          <NumberField label={isMetal(row.kind) ? "Weight (grams)" : row.kind === "fd" ? "Money you put in (₹)" : "Worth now (₹)"} value={row.amount} onChange={(amount) => change({ amount })} />
          <div className="min-w-0">
            <label htmlFor={`${id}n`} className="text-xs text-muted-foreground">Name, if you want</label>
            <Input id={`${id}n`} value={row.name} maxLength={40} placeholder={row.kind === "fd" || row.kind === "cash" ? "Such as SBI" : ""} onChange={(e) => onChange({ ...row, name: e.target.value })} className="mt-1 border-border bg-muted" />
          </div>
        </div>
        {row.kind === "fd" && (
          <div className="grid grid-cols-2 gap-3 min-[430px]:grid-cols-3">
            <NumberField label="Interest (%)" value={row.rate} onChange={(rate) => change({ rate })} />
            <NumberField label="Years" value={row.years} onChange={(years) => change({ years })} />
            <div className="col-span-2 min-w-0 min-[430px]:col-span-1">
              <label htmlFor={`${id}d`} className="text-xs text-muted-foreground">Started on</label>
              <Input id={`${id}d`} type="date" value={row.start} onChange={(e) => change({ start: e.target.value })} className="mt-1 border-border bg-muted [color-scheme:dark]" />
            </div>
          </div>
        )}
        <div className="mt-auto space-y-1 text-xs text-muted-foreground">
          {item.amount > 0 && (isMetal(row.kind) || deposit) && (
            <p className="text-sm text-foreground">{value === null ? <span className="text-muted-foreground">The price is not available right now.</span> : <>Worth now <span className="font-mono font-semibold">{rupees(value)}</span></>}</p>
          )}
          {deposit?.isDone && <p className="text-accent">This deposit has ended. Check if the bank renewed it, and at which rate.</p>}
          {row.kind === "fd" && !deposit?.isDone && <p>{item.rate && row.start ? "We add the interest every 3 months, as most banks do. If your bank pays the interest out to you, leave the interest empty." : "With interest and date, the value grows by itself."}</p>}
          {HINTS[row.kind] && <p>{HINTS[row.kind]}</p>}
          {!isMetal(row.kind) && row.kind !== "fd" && item.amount > 0 && now - item.at > OLD_AFTER && <p className="text-accent">You typed this more than 6 months ago. Is it still right?</p>}
        </div>
      </Card>
    </li>
  );
};

const Total = ({ wealth, before }: { wealth: Wealth; before: { month: string; net: number } | undefined }) => {
  const { groups, owned, owed, net, missing, isLoading } = wealth;
  const change = before ? net - before.net : 0;
  return (
    <Card role="region" aria-label="Your total" className="[overflow-wrap:anywhere] space-y-4 border-primary/40 bg-card p-4 md:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <p className="text-sm text-muted-foreground">Your total wealth</p>
          <p className={`font-mono text-3xl font-bold ${net < 0 ? "text-negative" : "text-primary"}`}>{net < 0 ? "-" : ""}{rupees(Math.abs(net))}</p>
          {before && Math.abs(change) >= 1 && <p className={`text-xs ${change < 0 ? "text-negative" : "text-positive"}`}>{change < 0 ? "-" : "+"}{rupees(Math.abs(change))} since {new Date(`${before.month}-15T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>}
        </div>
        <div><p className="text-sm text-muted-foreground">You own</p><p className="font-mono text-lg font-bold text-foreground">{rupees(owned)}</p></div>
        <div><p className="text-sm text-muted-foreground">You owe</p><p className="font-mono text-lg font-bold text-foreground">{rupees(owed)}</p></div>
      </div>
      {owned > 0 && (
        <>
          <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded">{groups.map((g) => <span key={g.id} style={{ width: `${g.percent}%`, minWidth: 3, background: COLORS[g.id] }} />)}</div>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.id} className="flex items-center gap-3 border-b border-border/50 py-2 text-sm">
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: COLORS[g.id] }} />
                <span className="min-w-0 flex-1 text-foreground">{g.name}</span>
                <span className="font-mono text-foreground">{rupees(g.value)}</span>
                <span className="w-12 text-right font-mono text-muted-foreground">{g.percent < 1 ? "<1" : Math.round(g.percent)}%</span>
              </li>
            ))}
          </ul>
          <ul className="space-y-1 text-sm text-foreground">{wealthFacts(wealth).map((fact) => <li key={fact}>{fact}</li>)}</ul>
        </>
      )}
      {missing > 0 && <p className="text-xs text-accent">{isLoading ? "Prices are loading…" : `${missing} without a price right now, so not counted.`}</p>}
    </Card>
  );
};

const LinkCard = ({ title, about, action, onClick }: { title: string; about: string; action: string; onClick: () => void }) => (
  <button onClick={onClick} className="flex min-h-16 items-center gap-3 rounded-lg border border-border bg-card p-4 text-left hover:border-primary/50">
    <span className="min-w-0 flex-1"><span className="block font-semibold text-foreground">{title}</span><span className="block text-sm text-muted-foreground">{about}</span></span>
    <span className="flex shrink-0 items-center text-sm font-medium text-primary">{action}<ChevronRight className="h-4 w-4" /></span>
  </button>
);

const NO_LOGIN: [name: string, text: string][] = [
  ["Zerodha and Groww", "They allow a connection only with your own login, every day again. Groww takes a monthly fee for it. Zerodha gives an app for many people only after its own approval. Your holdings file has the same numbers, without a login."],
  ["Bank, FD and other accounts", "India has an official and safe way, the Account Aggregator. Only companies under RBI, SEBI, IRDAI or PFRDA may read data through it, and MarketPulse is not one."],
  ["PF and PPF", "We found no official way for a small app to read them."],
];

interface WealthPageProps {
  holdings: Holding[];
  assets: Asset[];
  onOpen: (section: Section, part?: string) => void;
  onImport: () => void;
}

/** Everything the user owns minus the loans. Shares, funds, gold and deposits change by themselves. */
export const WealthPage = ({ holdings, assets, onOpen, onImport }: WealthPageProps) => {
  const [rows, setRows] = useState<Row[]>(() => readWealth().map(toRow));
  const [loans] = useState(readLoans);
  const [now] = useState(() => Date.now());
  const [past, setPast] = useState(readPast);
  const items = useMemo(() => rows.map(toItem), [rows]);
  useEffect(() => saveWealth(items), [items]);

  const wealth = wealthOf(items, holdings, assets, loans, now);
  const isEmpty = !wealth.owned && !wealth.owed && !wealth.missing;
  // Only a complete total is remembered. Half a total would look like a loss next month.
  const complete = isEmpty || wealth.missing ? null : Math.round(wealth.net);
  useEffect(() => {
    if (complete === null) return;
    const timer = window.setTimeout(() => setPast((prev) => rememberWealth(prev, complete, Date.now())), 1500);
    return () => window.clearTimeout(timer);
  }, [complete]);
  const thisMonth = `${new Date(now).getFullYear()}-${String(new Date(now).getMonth() + 1).padStart(2, "0")}`;
  const before = complete === null ? undefined : past.filter((p) => p.month < thisMonth).at(-1);

  const bought = holdings.filter((h) => h.quantity > 0).length;
  const add = (kind: WealthKind) => setRows([...rows, { id: `${Date.now()}-${rows.length}`, kind, name: "", amount: "", rate: "", years: "", start: "", at: Date.now() }]);

  return (
    <>
      <div>
        <h2 className="text-lg font-bold text-foreground">My Total Wealth</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">Everything you own, minus your loans, in one number. No login. Your numbers are saved only in this browser and are never sent.</p>
      </div>

      {isEmpty ? <Card className="border-border bg-card p-5 text-sm text-foreground">Start with one thing below: your bank money, gold or shares. The total appears here.</Card> : <Total wealth={wealth} before={before} />}

      <section aria-label="Changes by itself" className="space-y-3">
        <h3 className="font-bold text-foreground">Comes by itself</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <LinkCard title="Shares and mutual funds" about={bought ? `${bought} from My Stocks, at today's price` : "Add them once, and the price changes by itself"} action={bought ? "Open" : "Add"} onClick={() => onOpen("my-stocks")} />
          <LinkCard title="Loans" about={loans.length ? `${loans.length} from the Loan Planner` : "Home loan, car loan, card bill"} action={loans.length ? "Open" : "Add"} onClick={() => onOpen("loans")} />
        </div>
        <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={onImport}><FileUp className="mr-2 h-4 w-4 shrink-0" />Import from Zerodha or Groww</Button>
      </section>

      <section aria-label="You add this" className="space-y-3">
        <div>
          <h3 className="font-bold text-foreground">You add this</h3>
          <p className="text-sm text-muted-foreground">Gold follows today's price and deposits grow with their interest. For the others, type the new balance now and then.</p>
        </div>
        {rows.length > 0 && <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">{rows.map((row) => <ItemRow key={row.id} row={row} assets={assets} now={now} onChange={(next) => setRows(rows.map((r) => (r.id === row.id ? next : r)))} onRemove={() => setRows(rows.filter((r) => r.id !== row.id))} />)}</ul>}
        {rows.length < MAX_ITEMS && (
          <div role="group" aria-label="Add" className="flex flex-wrap gap-2">
            {WEALTH_KINDS.map(([kind, name]) => <Button key={kind} variant="outline" className="h-11" onClick={() => add(kind)}><Plus className="mr-1 h-4 w-4" />{name}</Button>)}
          </div>
        )}
      </section>

      {!isEmpty && <LinkCard title="Saving for something?" about="The Goal Planner shows how much to invest each month" action="Plan" onClick={() => onOpen("goals")} />}
      <BackupCard />

      <Card className="border-border bg-card p-4">
        <h3 className="mb-2 font-bold text-foreground">Why is there no "Connect my account" button?</h3>
        <dl className="space-y-3 text-sm">{NO_LOGIN.map(([name, about]) => <div key={name}><dt className="font-semibold text-foreground">{name}</dt><dd className="text-muted-foreground">{about}</dd></div>)}</dl>
        <p className="mt-3 text-sm text-foreground">Never give a password, PIN or OTP of your bank or broker to any other app. MarketPulse never asks for one.</p>
      </Card>
      <p className="text-xs text-muted-foreground">Gold and silver: BankBazaar, Tamil Nadu. Shares: Yahoo Finance. Funds: AMFI. Dollars at today's rate. Tax and selling costs are not taken off.</p>
    </>
  );
};
