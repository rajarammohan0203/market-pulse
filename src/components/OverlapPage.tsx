import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { rupees } from "@/components/CalculatorCard";
import { FundSearch } from "@/components/FundSearch";
import { SearchFilter } from "@/components/SearchFilter";
import { SourceLink } from "@/components/SourceLink";
import { FUND_COLORS, LISTED_FUNDS, MAX_COMPARE, readCodes } from "@/lib/funds";
import { Asset } from "@/lib/market";
import { Section } from "@/lib/nav";
import { FundShares, Share, commonShares, overlapOf, sectorRows, together, verdictOf } from "@/lib/overlap";
import { Holding, isFund } from "@/lib/stocks";

interface OverlapPageProps {
  /** Fund codes from the page address, such as "122639,118955". */
  part: string;
  onOpen: (part: string) => void;
  onOpenPage: (section: Section, part?: string) => void;
  holdings: Holding[];
  assets: Asset[];
}

const EXAMPLES: [name: string, codes: string][] = [
  ["Two flexi cap funds", "122639,118955"],
  ["Two large cap funds", "120586,119598"],
];
const SHORT_LIST = 10;
const RETRY_MS = 1000;
const EXAMPLE_MONEY = 10_000;
const percent = (n: number) => `${n.toFixed(n > 0 && n < 9.95 ? 1 : 0)}%`;
const monthName = (month: string) => new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const LEVEL_COLOR = { low: "text-positive", some: "text-foreground", much: "text-accent", high: "text-negative" };

const Dot = ({ index }: { index: number }) => <span aria-hidden className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: FUND_COLORS[index] }} />;

type Fund = FundShares & { index: number; shares: Share[] };

const Pair = ({ a, b, isOnly }: { a: Fund; b: Fund; isOnly: boolean }) => {
  const { percent: same, count } = overlapOf(a.shares, b.shares);
  const verdict = verdictOf(same);
  return (
    <div className="space-y-3">
      {!isOnly && <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-foreground">{[a, b].map((f) => <span key={f.code} className="flex gap-2"><Dot index={f.index} />{f.name}</span>)}</p>}
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className={`font-mono font-bold ${isOnly ? "text-4xl" : "text-2xl"} ${LEVEL_COLOR[verdict.level]}`}>{percent(same)}</span>
        <span className="font-semibold text-foreground">the same. {verdict.title}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${percent(same)} the same`}><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, same)}%` }} /></div>
      <p className="text-sm text-muted-foreground">
        {verdict.text} {count ? `If you put ${rupees(EXAMPLE_MONEY)} in each fund, about ${rupees((EXAMPLE_MONEY * same) / 100)} of the second buys the same ${count === 1 ? "company" : `${count} companies`} again.` : "They have no company in common."}
      </p>
    </div>
  );
};

const SameShares = ({ funds }: { funds: Fund[] }) => {
  const [isAll, setIsAll] = useState(false);
  const rows = commonShares(funds.map((f) => f.shares));
  if (!rows.length) return null;
  return (
    <Card role="region" aria-label="Companies in both" className="space-y-3 border-border bg-card p-4">
      <div>
        <h3 className="font-bold text-foreground">Companies in {funds.length > 2 ? "two or more funds" : "both funds"} ({rows.length})</h3>
        <p className="text-sm text-muted-foreground">The part of each fund that is in this company. The smaller number counts as "the same".</p>
      </div>
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="py-2 text-left font-medium">Company</th>
            {funds.map((f) => <th key={f.code} scope="col" className="w-16 py-2 pl-2 font-medium sm:w-28"><span className="flex justify-end gap-1.5"><Dot index={f.index} /><span className="sr-only sm:not-sr-only sm:truncate" title={f.name}>{f.name}</span></span></th>)}
          </tr>
        </thead>
        <tbody>
          {(isAll ? rows : rows.slice(0, SHORT_LIST)).map((row) => (
            <tr key={row.id} className="border-b border-border/50">
              <th scope="row" className="break-words py-2.5 text-left font-medium text-foreground">{row.name}</th>
              {row.weights.map((w, i) => <td key={funds[i].code} className={`py-2.5 pl-2 text-right font-mono ${w ? "text-foreground" : "text-muted-foreground"}`}>{w ? `${w.toFixed(2)}%` : "—"}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > SHORT_LIST && <Button variant="outline" className="h-11" onClick={() => setIsAll(!isAll)}>{isAll ? "Show fewer" : `Show all ${rows.length}`}</Button>}
    </Card>
  );
};

const Sectors = ({ funds }: { funds: Fund[] }) => {
  const rows = sectorRows(funds.map((f) => f.shares)).filter((row) => Math.max(...row.weights) >= 1);
  const most = Math.max(...rows.flatMap((row) => row.weights));
  return (
    <Card role="region" aria-label="Sectors side by side" className="space-y-4 border-border bg-card p-4">
      <div>
        <h3 className="font-bold text-foreground">{funds.length > 1 ? "Sectors side by side" : "Sectors"}</h3>
        <p className="text-sm text-muted-foreground">{funds.length > 1 ? "Two funds can own different companies and still depend on the same sector." : "Where the money of this fund is."}</p>
      </div>
      <ul className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
        {rows.map((row) => (
          <li key={row.name}>
            <p className="mb-1 text-sm font-medium text-foreground">{row.name}</p>
            {row.weights.map((w, i) => (
              <div key={funds[i].code} className="flex items-center gap-2 py-0.5" title={funds[i].name}>
                <span className="sr-only">{funds[i].name}</span>
                <div className="h-2.5 min-w-0 flex-1"><div className="h-full rounded-r" style={{ width: `${(w / most) * 100}%`, minWidth: w ? 2 : 0, backgroundColor: FUND_COLORS[funds[i].index] }} /></div>
                <span className="w-12 shrink-0 text-right font-mono text-xs text-foreground">{percent(w)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </Card>
  );
};

type Answer = { key: string; funds?: FundShares[]; error?: string };

/** Shows how much of two or three mutual funds is really the same companies. */
export const OverlapPage = ({ part, onOpen, onOpenPage, holdings, assets }: OverlapPageProps) => {
  const codes = readCodes(part);
  const list = codes.join(",");
  const [search, setSearch] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${list} ${attempt}`;

  useEffect(() => {
    if (!list) return;
    const controller = new AbortController();
    (async () => {
      const next: Answer = { key: `${list} ${attempt}` };
      try {
        let res = await fetch(`/api/funds/holdings?codes=${list}`, { signal: controller.signal });
        // 503: the server is still collecting. Its second answer usually comes at once.
        for (let i = 0; i < 2 && res.status === 503; i++) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
          if (controller.signal.aborted) return;
          res = await fetch(`/api/funds/holdings?codes=${list}`, { signal: controller.signal });
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !Array.isArray(data.funds)) throw new Error(data.error);
        next.funds = data.funds;
      } catch (err) {
        next.error = (err instanceof Error && err.message) || "The lists of shares are not available right now.";
      }
      if (!controller.signal.aborted) setAnswer(next);
    })();
    return () => controller.abort();
  }, [list, attempt]);

  const isLoading = list !== "" && answer?.key !== key;
  const loaded = !isLoading && list ? answer?.funds ?? [] : [];
  const nameOf = (code: number) =>
    loaded.find((f) => f.code === code)?.name ?? LISTED_FUNDS.find((f) => f.code === code)?.name ?? assets.find((a) => a.id === `${code}.MF`)?.name ?? `Fund ${code}`;
  const funds: Fund[] = loaded.flatMap((f) => (f.holdings?.shares.length ? [{ ...f, index: codes.indexOf(f.code), shares: f.holdings.shares }] : []));
  const empty = loaded.filter((f) => !f.holdings?.shares.length);
  const hedged = funds.filter((f) => f.holdings!.hedged >= 30);
  const mine = holdings.filter((h) => isFund(h.id)).map((h) => parseInt(h.id, 10)).filter((code) => !codes.includes(code));
  const add = (code: number) => { setSearch(""); onOpen([...codes, code].slice(0, MAX_COMPARE).join(",")); };
  const pairs = funds.flatMap((a, i) => funds.slice(i + 1).map((b) => [a, b] as const));
  const all = funds.length > 1 ? together(funds.map((f) => f.shares)).slice(0, 5) : [];

  return (
    <>
      <div>
        <h2 className="text-lg font-bold text-foreground">Fund Overlap</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">Two mutual funds with different names can own the same companies. Then your money is less spread than you think. Choose 2 or 3 funds to see what they have in common.</p>
      </div>

      {codes.length > 0 && (
        <ul aria-label="Chosen funds" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {codes.map((code, i) => (
            <li key={code} className="flex items-start gap-2 rounded-lg border border-border bg-card py-1 pl-3">
              <span className="flex min-w-0 flex-1 gap-2 py-2.5"><Dot index={i} /><span className="text-sm font-semibold text-foreground">{nameOf(code)}</span></span>
              <button onClick={() => onOpen(codes.filter((c) => c !== code).join(","))} aria-label={`Remove ${nameOf(code)}`} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}

      {codes.length < MAX_COMPARE && (
        <section aria-label="Choose funds" className="space-y-3">
          <h3 className="font-bold text-foreground">{codes.length === 0 ? "Choose the first fund" : codes.length === 1 ? "Choose the second fund" : "Add a third fund, if you want"}</h3>
          {mine.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Your funds:</span>
              {mine.slice(0, 8).map((code) => <Button key={code} variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => add(code)}>{nameOf(code)}</Button>)}
            </div>
          )}
          <SearchFilter value={search} onChange={setSearch} placeholder="Search any mutual fund" />
          <FundSearch query={search} hiddenCodes={codes} onPick={(fund) => add(fund.code)} />
          {codes.length === 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Or see an example:</span>
              {EXAMPLES.map(([name, example]) => <Button key={example} variant="outline" className="h-11" onClick={() => onOpen(example)}>{name}</Button>)}
            </div>
          )}
        </section>
      )}

      {isLoading && <p className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Reading what the funds own…</p>}
      {!isLoading && list && answer?.error && (
        <Card className="flex flex-col items-start gap-3 border-border bg-card p-4">
          <p className="text-sm text-foreground">{answer.error}</p>
          <Button variant="outline" className="h-11" onClick={() => setAttempt(attempt + 1)}>Try again</Button>
        </Card>
      )}
      {empty.map((f) => (
        <p key={f.code} className="rounded-lg bg-accent/10 p-3 text-sm text-foreground">
          {f.holdings
            ? `${f.name} owns no company shares itself. It holds bonds, gold or units of other funds, so there is nothing to compare.`
            : `We do not have the list of ${f.name}, so it is not counted.`}
        </p>
      ))}

      {pairs.length > 0 && (
        <Card role="region" aria-label="Result" aria-live="polite" className="space-y-6 border-primary/40 bg-card p-4 md:p-5">
          {pairs.map(([a, b]) => <Pair key={`${a.code}-${b.code}`} a={a} b={b} isOnly={pairs.length === 1} />)}
          {hedged.length > 0 && <p className="text-sm text-accent">{hedged.map((f) => f.name).join(" and ")} sells most of its shares again for a later date, so a fall of these shares hardly touches it. The common part is not a real risk here.</p>}
        </Card>
      )}
      {funds.length > 1 && <SameShares funds={funds} />}
      {funds.length === 1 && codes.length === 1 && (
        <Card role="region" aria-label="Biggest companies" className="space-y-2 border-border bg-card p-4">
          <h3 className="font-bold text-foreground">The biggest companies in this fund</h3>
          <ol className="grid gap-x-8 sm:grid-cols-2">{funds[0].shares.slice(0, SHORT_LIST).map((s) => <li key={s.id} className="flex justify-between gap-3 border-b border-border/50 py-2 text-sm"><span className="text-foreground">{s.name}</span><span className="font-mono text-foreground">{s.weight.toFixed(2)}%</span></li>)}</ol>
        </Card>
      )}
      {funds.length > 0 && <Sectors funds={funds} />}
      {all.length > 0 && (
        <Card role="region" aria-label="What you really own" className="space-y-2 border-border bg-card p-4">
          <h3 className="font-bold text-foreground">What you really own</h3>
          <p className="text-sm text-muted-foreground">When you put the same money in {funds.length === 2 ? "both" : "all three"}, these are your biggest companies.</p>
          <ol>{all.map((s, i) => <li key={s.id} className="flex gap-3 border-b border-border/50 py-2 text-sm last:border-0"><span className="w-4 text-muted-foreground">{i + 1}</span><span className="flex-1 text-foreground">{s.name}</span><span className="font-mono font-semibold text-foreground">{s.weight.toFixed(1)}%</span></li>)}</ol>
        </Card>
      )}

      <Card className="border-border bg-card p-4">
        <h3 className="mb-2 font-bold text-foreground">How it works</h3>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Every fund house must publish each month which companies its funds own, and how much.</li>
          <li>We put the lists side by side and look for the same company, by its official number (ISIN), not by its name.</li>
          <li>If fund A has 8% in HDFC Bank and fund B has 5%, then 5% is the same. We add this up for all companies.</li>
          <li>If two funds are almost the same, a fund of another type (such as mid cap, or US shares) spreads your money more than a third one like them. Selling a fund can cost tax and an exit charge, so check that first.</li>
        </ol>
        <button onClick={() => onOpenPage("funds")} className="mt-2 min-h-11 text-sm font-medium text-primary hover:underline">See the types of mutual funds</button>
      </Card>
      <p className="text-xs text-muted-foreground">
        Source: the monthly files of the fund houses{funds.length > 0 && <> ({funds.map((f, i) => <span key={f.code}>{i > 0 && ", "}{f.holdings!.source ? <SourceLink href={f.holdings!.source}>{f.name}</SourceLink> : f.name}, end of {monthName(f.holdings!.month)}</span>)})</>}, collected by <SourceLink href="https://capitalfriends.in">Capital Friends</SourceLink> (free to use, <SourceLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</SourceLink>). Funds buy and sell every day, so today's list can be a little different. The words "very different" or "almost the same" are ours; there is no official limit.
      </p>
    </>
  );
};
