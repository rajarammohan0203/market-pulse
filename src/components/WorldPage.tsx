import { useCallback, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/Choice";
import { FactGrid, Legend, Pills, RankList } from "@/components/MapParts";
import { SearchFilter } from "@/components/SearchFilter";
import { ShapeMap } from "@/components/ShapeMap";
import { SourceLink } from "@/components/SourceLink";
import { CountryData, METRICS, TAXES, TAXES_CHECKED, colorOf, formatDollars, formatMonth, formatTonnes, formatTonnesChange, isGoldMetric, isTaxMetric, rank, useWorld } from "@/lib/economy";
import { SHAPES, VIEWS, ViewId, nameOf } from "@/lib/worldmap";

const FIRST_ROWS = 15;

const Facts = ({ code, data, year, place }: { code: string; data: CountryData | undefined; year: number | null; place: number | null }) => {
  const known = <T,>(value: T | null | undefined, format: (value: T) => string) => (value === null || value === undefined ? "–" : format(value));
  const rows: [string, string][] = [
    ["GDP", known(data?.gdp, formatDollars)],
    ["Place in the world", known(place, (p) => `Number ${p}`)],
    ["Growth", known(data?.growth, (v) => `${v.toFixed(1)}%`)],
    ["GDP per person", known(data?.perPerson, formatDollars)],
    ["Inflation", known(data?.inflation, (v) => `${v.toFixed(1)}%`)],
    ["Gold held", known(data?.gold, formatTonnes)],
    ["Gold, 1 year", known(data?.goldYear, formatTonnesChange)],
    ["Gold, last month", known(data?.goldLast, formatTonnesChange)],
    ["Highest income tax", known(data?.incomeTax, (v) => `${v}%`)],
    ["GST / VAT", known(data?.vat, (v) => `${v}%`)],
    ["Company tax", known(data?.companyTax, (v) => `${v}%`)],
  ];
  return (
    <Card role="region" aria-label="Chosen country" aria-live="polite" className="border-border bg-card p-4">
      <h3 className="font-bold text-foreground">{nameOf(code)}</h3>
      <p className="text-xs text-muted-foreground">{year && `IMF estimates for ${year}`}{data?.goldMonth && `, gold report of ${formatMonth(data.goldMonth)}`}</p>
      <FactGrid rows={rows} className="mt-3" />
    </Card>
  );
};

/** World map and list: GDP, growth, inflation, and the gold of central banks. */
export const WorldPage = ({ part, onOpen, onSalary, onIndia }: { part: string; onOpen: (part: string) => void; onSalary: () => void; onIndia: () => void }) => {
  const { data, isFailed } = useWorld();
  const [view, setView] = useState<ViewId>("world");
  const [selected, setSelected] = useState("IND");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const metric = METRICS.find((m) => m.id === part) ?? METRICS[0];
  const countries = useMemo(() => {
    const all: Record<string, CountryData> = {};
    for (const code of new Set([...Object.keys(data?.countries ?? {}), ...Object.keys(TAXES)])) all[code] = { ...data?.countries[code], ...TAXES[code] };
    return all;
  }, [data]);
  // Only countries we can name. The IMF also has groups such as "Euro area".
  const rows = useMemo(() => rank(metric, countries).filter((row) => nameOf(row.code)).map((row, i) => ({ ...row, place: i + 1, name: nameOf(row.code)! })), [metric, countries]);
  const gdpPlace = useMemo(() => rank(METRICS[0], countries).findIndex((row) => row.code === selected) + 1 || null, [countries, selected]);

  const fill = useCallback((code: string) => colorOf(metric, metric.value(countries[code] ?? {})), [metric, countries]);
  const text = useCallback((code: string) => {
    const value = metric.value(countries[code] ?? {});
    return value === null || value === undefined ? "No data" : metric.format(value);
  }, [metric, countries]);

  const query = search.trim().toLowerCase();
  const found = query ? rows.filter((row) => row.name.toLowerCase().includes(query)) : rows;
  const shown = showAll || query ? found : found.slice(0, FIRST_ROWS);
  const isGold = isGoldMetric(metric.id);
  const isTax = isTaxMetric(metric.id);
  const total = isGold ? data?.world.gold : data?.world.gdp;
  const isMissing = data !== null && !data.refreshing && rows.length === 0;

  const note = (code: string, value: number) => {
    const c = countries[code];
    if (metric.id === "gdp" || metric.id === "gold") {
      const share = total ? `${((value / total) * 100).toFixed(1)}% of the world` : "";
      return metric.id === "gold" && c.goldMonth ? `${formatMonth(c.goldMonth)}${share && `, ${share}`}` : share;
    }
    if (isGold && c.goldMonth) return `${formatMonth(c.goldMonth)}, holds ${formatTonnes(c.gold ?? 0)}`;
    return c.gdp ? `GDP ${formatDollars(c.gdp)}` : "";
  };

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-foreground">World Economy</h2>
          <Choice<"in" | "world"> label="India or world" options={[["in", "India"], ["world", "World"]]} selected="world" onSelect={(id) => id === "in" && onIndia()} />
        </div>
        <Pills items={METRICS} selected={metric.id} onSelect={(id) => { setShowAll(false); onOpen(id === "gdp" ? "" : id); }} />
        <p className="max-w-4xl text-sm text-muted-foreground">{metric.about}</p>
        {isTax && <Button variant="outline" className="h-11" onClick={onSalary}>Work out the tax on a salary</Button>}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <Card className="min-w-0 space-y-3 border-border bg-card p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-foreground">{metric.name}{!isGold && !isTax && data?.year ? `, ${data.year}` : ""}</h3>
            <select aria-label="Part of the world" value={view} onChange={(e) => setView(e.target.value as ViewId)} className="h-11 rounded-md border border-border bg-muted px-2 text-sm text-foreground">
              {Object.entries(VIEWS).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          <ShapeMap shapes={SHAPES} view={VIEWS[view][1]} label={`World map: ${metric.name}`} colorOf={fill} textOf={text} selected={selected} onSelect={setSelected} hidesEmptyDots />
          <Legend colors={metric.colors} labels={metric.labels} />
          {(isFailed || isMissing) && <p role="status" className="text-sm text-accent">{rows.length ? "These numbers could not be updated. Trying again." : "These numbers are not available right now. Trying again."}</p>}
        </Card>
        <Facts code={selected} data={countries[selected]} year={data?.year ?? null} place={gdpPlace} />
      </div>

      <section aria-label="Countries" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-bold text-foreground">{metric.id.startsWith("gold-") ? "Who bought and sold gold" : isTax ? "Countries, highest first" : "Countries, biggest first"}</h3>
          <div className="sm:w-72"><SearchFilter value={search} onChange={setSearch} placeholder="Search a country" /></div>
        </div>
        {!data && !isFailed && <p className="text-sm text-muted-foreground">Loading…</p>}
        {query && found.length === 0 && <p className="text-sm text-muted-foreground">No country found for "{search}" on this list.</p>}
        <RankList
          rows={shown.map((row) => ({ ...row, value: metric.format(row.value), note: note(row.code, row.value), isNegative: row.value < 0 }))}
          selected={selected}
          onSelect={setSelected}
        />
        {!query && rows.length > FIRST_ROWS && (
          <Button variant="outline" className="h-11" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${rows.length} countries`}</Button>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Source: <SourceLink href="https://data.imf.org">International Monetary Fund (IMF)</SourceLink>. GDP, growth and inflation: World Economic Outlook. Gold: International Liquidity. We ask for new numbers several times a day. Tax rates: <SourceLink href="https://taxsummaries.pwc.com/quick-charts">PwC Worldwide Tax Summaries</SourceLink>, read in {formatMonth(TAXES_CHECKED)}. They do not change by themselves here.
        {isGold && " Gold can also move because banks keep gold at the central bank or lend it (for example in Türkiye), so a change is not always buying or selling."}
      </p>
    </>
  );
};
