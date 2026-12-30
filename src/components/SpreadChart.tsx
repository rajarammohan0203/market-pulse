import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Choice } from "@/components/Choice";
import { Asset } from "@/lib/market";
import { Money } from "@/lib/region";
import { factsOf, foldSlices, spreadOf } from "@/lib/portfolio";
import { Holding } from "@/lib/stocks";

// Checked for colour-blind readers on this dark background. Every part also has its name and % in the list.
const COLORS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef"];
const REST = "#5b616c";
const RADIUS = 40;
const AROUND = 2 * Math.PI * RADIUS;
const GAP = 1.2;

const percentText = (percent: number) => (percent > 0 && percent < 0.1 ? "under 0.1%" : `${percent.toFixed(1)}%`);

/** Shows how the bought shares and funds are spread: by sector, or by type. */
export const SpreadChart = ({ holdings, assets, money }: { holdings: Holding[]; assets: Asset[]; money: Money }) => {
  const [by, setBy] = useState<"sectors" | "types">("sectors");
  const [active, setActive] = useState<string | null>(null);
  const spread = useMemo(() => spreadOf(holdings, assets), [holdings, assets]);
  if (!spread.count) return null;

  const slices = foldSlices(spread[by], COLORS.length + 1);
  const colorOf = (id: string, i: number) => (id === "others" || id === "unknown" ? REST : COLORS[i] ?? REST);
  const shown = slices.find((s) => s.id === active) ?? slices[0];
  let start = 0;

  return (
    <Card role="region" aria-label="How your money is spread" className="space-y-4 border-border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="font-bold text-foreground">How your money is spread</h3>
        <Choice<"sectors" | "types"> label="Group by" options={[["sectors", "By sector"], ["types", "By type"]]} selected={by} onSelect={(next) => { setBy(next); setActive(null); }} />
      </div>
      <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="relative mx-auto h-56 w-56">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
            {slices.map((slice, i) => {
              const length = (slice.percent / 100) * AROUND;
              const offset = start;
              start += length;
              return (
                <circle
                  key={slice.id} cx="50" cy="50" r={RADIUS} fill="none" stroke={colorOf(slice.id, i)} strokeWidth={slice.id === shown.id ? 15 : 12}
                  strokeDasharray={`${slices.length > 1 ? Math.max(0.4, length - GAP) : length} ${AROUND}`} strokeDashoffset={-offset}
                  onMouseEnter={() => setActive(slice.id)} onClick={() => setActive(slice.id)} className="cursor-pointer transition-[stroke-width]"
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
            <span className="font-mono text-2xl font-bold text-foreground">{percentText(shown.percent)}</span>
            <span className="text-xs leading-tight text-muted-foreground">{shown.name}</span>
          </div>
        </div>
        <ul className="divide-y divide-border">
          {slices.map((slice, i) => (
            <li key={slice.id}>
              <button onClick={() => setActive(slice.id)} onMouseEnter={() => setActive(slice.id)} aria-pressed={slice.id === shown.id} className={`flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-2 text-left ${slice.id === shown.id ? "bg-muted/60" : ""}`}>
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: colorOf(slice.id, i) }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{slice.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{slice.holdings.join(", ")}</span>
                </span>
                <span className="shrink-0 text-right font-mono text-sm">
                  <span className="block font-semibold text-foreground">{percentText(slice.percent)}</span>
                  <span className="block text-xs text-muted-foreground">{money.text(Math.round(slice.value))}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ul className="space-y-1 text-sm text-foreground">{factsOf(spread).map((fact) => <li key={fact}>{fact}</li>)}</ul>
      <p className="text-xs text-muted-foreground">
        Sectors of Indian companies: the official NSE list, with banks and jewellery shown separately. Other companies: Yahoo Finance. By today's value. Companies that you only follow are not counted.
        {spread.sectors.some((s) => s.id === "mixed") && " A normal mutual fund holds many companies, so it is shown as \"Many sectors\"."}
        {spread.missing > 0 && ` ${spread.missing} without a price right now.`}
      </p>
    </Card>
  );
};
