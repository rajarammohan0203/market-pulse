import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, X } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchFilter } from "@/components/SearchFilter";
import { FundSearch } from "@/components/FundSearch";
import { RangeButtons } from "@/components/RangeButtons";
import { FUND_COLORS, FUND_RANGES, FundChartData, FundRange, MAX_COMPARE, formatDay, formatNav } from "@/lib/funds";
import { formatPercent } from "@/lib/market";
import { RANGE_WORDS, YEARS, growthColor, perYear } from "@/lib/growth";

const MAX_TRIES = 10;
const RETRY_AFTER = 6000;

interface FundCompareProps {
  codes: number[];
  onChange: (codes: number[]) => void;
  onBack: () => void;
  onOverlap: () => void;
}

type Answer = { key: string; data?: FundChartData; error?: string };

const Dot = ({ index }: { index: number }) => <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: FUND_COLORS[index] }} />;

/** One fund, or two or three on the same chart. Every line starts at 0% on the same day. */
export const FundCompare = ({ codes, onChange, onBack, onOverlap }: FundCompareProps) => {
  const [range, setRange] = useState<FundRange>("3Y");
  const [search, setSearch] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const list = codes.join(",");
  const key = `${list} ${range}`;

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    const load = async (tries: number) => {
      let isWrong = false; // a wrong question stays wrong, a slow website gets better
      try {
        const res = await fetch(`/api/funds/chart?codes=${list}&range=${range}`, { signal: controller.signal });
        const data = await res.json().catch(() => ({}));
        isWrong = res.status >= 400 && res.status < 500 && res.status !== 429;
        if (!res.ok) throw new Error(data.error);
        if (!controller.signal.aborted) setAnswer({ key: `${list} ${range}`, data });
      } catch (err) {
        if (controller.signal.aborted) return;
        const again = !isWrong && tries < MAX_TRIES;
        setAnswer({ key: `${list} ${range}`, error: `${(err instanceof Error && err.message) || "The chart is not available right now."}${again ? " We try again by ourselves." : ""}` });
        if (again) timer = window.setTimeout(() => load(tries + 1), RETRY_AFTER);
      }
    };
    load(1);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [list, range]);

  const isLoading = answer?.key !== key;
  const data = answer?.data;
  // While the next range loads, keep the names on screen. After a change of funds, wait for the new answer.
  const funds = data && answer.key.startsWith(`${list} `) ? data.funds : [];
  const isSingle = codes.length === 1;
  const last = data?.rows.at(-1);
  const colorOf = (code: number) => codes.indexOf(code);
  const mixesTypes = new Set(funds.map((f) => f.category)).size > 1;
  const youngest = data?.funds.find((f) => f.code === data.youngest);

  return (
    <>
      <div className="space-y-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 h-10"><ArrowLeft className="mr-2 h-4 w-4" />All mutual funds</Button>
        <h2 className="text-lg font-bold text-foreground">{isSingle ? funds[0]?.name ?? "Mutual fund" : "Compare mutual funds"}</h2>
      </div>

      <Card className="space-y-4 border-border bg-card p-4 md:p-6">
        <RangeButtons<FundRange> ranges={FUND_RANGES} selected={range} onSelect={setRange} growth={isSingle ? funds[0]?.returns ?? {} : undefined} />

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {funds.map((fund) => {
            const growth = isLoading || !last ? null : last.values[data.funds.indexOf(fund)];
            const years = data?.isFull ? YEARS[range] : undefined;
            return (
              <li key={fund.code} className="flex gap-2 rounded-lg bg-muted/50 p-3">
                <Dot index={colorOf(fund.code)} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{fund.name}</p>
                  <p className="text-xs text-muted-foreground">{fund.plan} plan · {fund.category}</p>
                  {growth !== null && (
                    <>
                      <p className={`mt-1 font-mono text-lg font-bold ${growthColor(growth)}`}>
                        {formatPercent(growth)} <span className="font-sans text-xs font-medium">{growth < 0 ? "loss" : "profit"}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {years && <>About {formatPercent(perYear(growth, years))} a year. </>}
                        ₹10,000 became <span className="font-mono text-foreground">₹{Math.round(10_000 * (1 + growth / 100)).toLocaleString("en-IN")}</span>
                      </p>
                    </>
                  )}
                </div>
                {!isSingle && (
                  <button onClick={() => onChange(codes.filter((c) => c !== fund.code))} aria-label={`Remove ${fund.name}`} className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {isLoading ? (
          <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground md:h-[340px]"><Loader2 className="mr-2 h-5 w-5 animate-spin" />Loading chart…</div>
        ) : answer.error || !data ? (
          <p className="flex h-[280px] items-center justify-center px-4 text-center text-sm text-muted-foreground md:h-[340px]">{answer.error}</p>
        ) : (
          <>
            <div className="h-[280px] w-full md:h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="hsl(220 15% 16%)" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tickFormatter={(t) => new Date(t).toLocaleDateString("en-IN", { timeZone: "UTC", month: "short", ...(YEARS[range] || range === "1Y" ? { year: "2-digit" } : { day: "numeric" }) })}
                    tick={{ fontSize: 10, fill: "hsl(215 12% 50%)" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24}
                  />
                  <YAxis tickFormatter={(v) => `${Number(v.toFixed(2))}%`} tick={{ fontSize: 10, fill: "hsl(215 12% 50%)" }} tickLine={false} axisLine={false} width={48} domain={["auto", "auto"]} />
                  <ReferenceLine y={0} stroke="hsl(215 12% 50%)" />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(220 15% 12%)", border: "1px solid hsl(220 15% 20%)", borderRadius: "8px", fontSize: "12px", maxWidth: "80vw", whiteSpace: "normal" }}
                    labelStyle={{ color: "hsl(210 20% 92%)", fontWeight: 600 }}
                    itemStyle={{ color: "hsl(210 20% 92%)" }}
                    labelFormatter={(t: number) => formatDay(t)}
                    formatter={(value: number, name: string, item: { color?: string }) => [formatPercent(value), <><span style={{ color: item.color }}>● </span>{name}</>]}
                  />
                  {data.funds.map((fund, i) => (
                    <Line key={fund.code} dataKey={(row: { values: number[] }) => row.values[i]} name={fund.name} stroke={FUND_COLORS[colorOf(fund.code)]} strokeWidth={2} dot={false} isAnimationActive={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-muted-foreground">
              From {formatDay(data.start)} to {formatDay(data.rows.at(-1)!.time)}.
              {!isSingle && " All lines start at 0% on the same day, so the comparison is fair."}
              {youngest && <span className="text-accent"> We have prices of {youngest.name} only from {formatDay(data.start)}, so the chart starts there.</span>}
            </p>
          </>
        )}
        {mixesTypes && <p className="rounded-lg bg-accent/10 p-3 text-sm text-foreground">These funds are of different types, so their risk is different too. The best comparison is between funds of the same type.</p>}
      </Card>

      {funds.length > 0 && (
        <Card className="overflow-x-auto border-border bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">Growth of each fund</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="p-3 font-medium">Time</th>
                {funds.map((fund) => (
                  <th key={fund.code} scope="col" className="min-w-24 p-3 font-medium"><span className="flex gap-2"><Dot index={colorOf(fund.code)} />{fund.name}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FUND_RANGES.map((r) => {
                const best = Math.max(...funds.map((f) => f.returns[r] ?? -Infinity));
                return (
                  <tr key={r} className="border-b border-border/50">
                    <th scope="row" className="whitespace-nowrap p-3 text-left font-normal text-muted-foreground">{RANGE_WORDS[r]}</th>
                    {funds.map((fund) => {
                      const value = fund.returns[r];
                      return (
                        <td key={fund.code} className="p-3 font-mono">
                          {value === null ? <span className="text-muted-foreground">Too new</span> : <>
                            <span className={`font-semibold ${growthColor(value)}`}>{formatPercent(value)}</span>
                            {!isSingle && value === best && <span className="ml-1 font-sans text-[11px] text-muted-foreground">best</span>}
                            {YEARS[r] && <span className="block text-xs text-muted-foreground">{formatPercent(perYear(value, YEARS[r]))} a year</span>}
                          </>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="border-b border-border/50">
                <th scope="row" className="p-3 text-left font-normal text-muted-foreground">Price (NAV)</th>
                {funds.map((f) => <td key={f.code} className="p-3 font-mono">{formatNav(f.nav)}<span className="block font-sans text-xs text-muted-foreground">{f.navTime ? formatDay(f.navTime) : ""}</span></td>)}
              </tr>
              {funds.some((f) => f.size) && (
                <tr>
                  <th scope="row" className="p-3 text-left font-normal text-muted-foreground">Fund size</th>
                  {funds.map((f) => <td key={f.code} className="p-3 font-mono">{f.size ? `₹${f.size.toLocaleString("en-IN")} crore` : "—"}</td>)}
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      )}

      {funds.length > 0 && <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={onOverlap}>{isSingle ? "See which companies this fund owns" : "Do these funds own the same companies?"}</Button>}

      {codes.length < MAX_COMPARE && (
        <section aria-label="Add a fund" className="space-y-2">
          <h3 className="font-bold text-foreground">Add a fund to compare <span className="text-sm font-normal text-muted-foreground">({codes.length} of {MAX_COMPARE})</span></h3>
          <SearchFilter value={search} onChange={setSearch} placeholder="Search any mutual fund" />
          <FundSearch query={search} hiddenCodes={codes} onPick={(fund) => { setSearch(""); onChange([...codes, fund.code]); }} />
        </section>
      )}
      <p className="text-xs text-muted-foreground">
        Prices: AMFI. Older prices: mfapi.in. Growth is after the fund's yearly fee, and before tax and exit charges. Past growth does not tell you what will happen next.
      </p>
    </>
  );
};
