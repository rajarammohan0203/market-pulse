import { useCallback, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/Choice";
import { FactGrid, Legend, Pills, RankList } from "@/components/MapParts";
import { SearchFilter } from "@/components/SearchFilter";
import { ShapeMap } from "@/components/ShapeMap";
import { SourceLink } from "@/components/SourceLink";
import { colorOf } from "@/lib/economy";
import { INDIA, INDIA_MAP, STATE_GROUPS, STATE_SHAPES, StateGroup, findMetric, formatCrore, formatIncome, formatPeople, industryName, rankStates, stateOf } from "@/lib/states";

const FIRST_ROWS = 12;

const GDP_PLACE = new Map(rankStates(findMetric("gdp").metric).map((row) => [row.code, row.place]));
const count = (value: number) => value.toLocaleString("en-IN");

/** What the factories of a state make, as bars. */
const Makes = ({ top }: { top: [string, number][] }) => (
  <ul className="mt-2 space-y-2">
    {top.map(([code, share]) => (
      <li key={code} className="text-sm">
        <span className="flex justify-between gap-3"><span className="text-foreground">{industryName(code)}</span><span className="font-mono text-muted-foreground">{share.toFixed(0)}%</span></span>
        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${share}%` }} /></span>
      </li>
    ))}
  </ul>
);

const Facts = ({ code, onClear }: { code: string; onClear: () => void }) => {
  const state = stateOf(code);
  const year = (text: string, y?: string) => (y ? `${text}, ${y}` : text);
  const rows: [string, string][] = state ? [
    ["People, 2026", formatPeople(state.people)],
    [year("GDP", state.gdpYear), state.gdp ? formatCrore(state.gdp) : "–"],
    [year("Income per person", state.incomeYear), state.income ? formatIncome(state.income) : "–"],
    ["Loans of the state", state.debt === undefined ? "–" : `${state.debt}% of GDP`],
    ["Can read and write", `${state.literacy}%`],
    ["Working factories", count(state.factories)],
  ] : [
    ["People, 2026", formatPeople(INDIA.people)],
    [`GDP, ${INDIA.gdpYear}`, formatCrore(INDIA.gdp)],
    [`Income per person, ${INDIA.incomeYear}`, formatIncome(INDIA.income)],
    ["Loans of all states", `${INDIA.debt}% of GDP`],
    ["Can read and write", `${INDIA.literacy}%`],
    ["Working factories", count(INDIA.factories)],
  ];
  const place = GDP_PLACE.get(code);
  return (
    <Card role="region" aria-label="Chosen state" className="space-y-4 border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-foreground">{state ? state.name : "All of India"}</h3>
          <p className="text-xs text-muted-foreground">{state ? (place ? `Number ${place} by GDP` : "No official GDP number") : "Tap a state on the map to see its numbers"}</p>
        </div>
        {state && <Button variant="outline" size="sm" className="h-11 shrink-0" onClick={onClear}>All of India</Button>}
      </div>
      <FactGrid rows={rows} />
      {state && state.top.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-foreground">What its factories make</h4>
          <p className="text-xs text-muted-foreground">Share of {formatCrore(state.output)} made in 2023-24</p>
          <Makes top={state.top} />
        </div>
      )}
      {state?.software !== undefined && (
        <p className="text-sm text-muted-foreground">Software exports: <span className="font-mono font-semibold text-foreground">{formatCrore(state.software)}</span> in 2023-24 (STPI companies)</p>
      )}
    </Card>
  );
};

interface IndiaPageProps {
  part: string;
  onOpen: (part: string) => void;
  onWorld: () => void;
  onOpenSector: (sector: string) => void;
}

/** Map and list of the Indian states: money, people, and which state makes what. */
export const IndiaPage = ({ part, onOpen, onWorld, onOpenSector }: IndiaPageProps) => {
  const { group, metric } = useMemo(() => findMetric(part), [part]);
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const rows = useMemo(() => rankStates(metric).map((row) => ({ ...row, value: metric.format(row.value), note: metric.year?.(stateOf(row.code)!) ?? "", raw: row.value })), [metric]);
  const byCode = useMemo(() => new Map(rows.map((row) => [row.code, row])), [rows]);
  const fill = useCallback((code: string) => colorOf(metric, byCode.get(code)?.raw), [metric, byCode]);
  const text = useCallback((code: string) => byCode.get(code)?.value ?? metric.missing, [metric, byCode]);

  const query = search.trim().toLowerCase();
  const found = query ? rows.filter((row) => row.name.toLowerCase().includes(query)) : rows;
  const shown = showAll || query ? found : found.slice(0, FIRST_ROWS);
  const chosen = byCode.get(selected);
  const open = (id: string) => { setShowAll(false); onOpen(id === "gdp" ? "" : id); };

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-foreground">India & States</h2>
          <Choice<"in" | "world"> label="India or world" options={[["in", "India"], ["world", "World"]]} selected="in" onSelect={(id) => id === "world" && onWorld()} />
        </div>
        <div role="tablist" aria-label="Kind of numbers" className="flex gap-6 border-b border-border">
          {STATE_GROUPS.map((g) => (
            <button key={g.id} role="tab" aria-selected={g.id === group.id} onClick={() => g.id !== group.id && open(FIRST_OF[g.id])} className={`-mb-px min-h-11 border-b-2 text-sm font-semibold ${g.id === group.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {g.name}
            </button>
          ))}
        </div>
        <Pills items={group.metrics} selected={metric.id} onSelect={open} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <Card className="min-w-0 space-y-3 border-border bg-card p-3 sm:p-4">
          <div>
            <h3 className="font-bold text-foreground">{metric.title}</h3>
            <p role="status" className="mt-1 text-sm text-muted-foreground">
              {stateOf(selected)
                ? <><span className="font-semibold text-foreground">{stateOf(selected)!.name}: {text(selected)}</span>{chosen && `, number ${chosen.place} of ${rows.length}`}</>
                : <>First: <span className="font-semibold text-foreground">{rows[0].name}, {rows[0].value}</span></>}
            </p>
          </div>
          <ShapeMap shapes={STATE_SHAPES} view={INDIA_MAP} label={`Map of India: ${metric.title}`} colorOf={fill} textOf={text} selected={selected} onSelect={setSelected} />
          <Legend colors={metric.colors} labels={metric.labels} missing={metric.missing} />
          <p className="max-w-4xl text-sm text-muted-foreground">{metric.about}</p>
          {metric.sector && <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => onOpenSector(metric.sector![0])}>See Indian {metric.sector[1]}</Button>}
        </Card>
        <Facts code={selected} onClear={() => setSelected("")} />
      </div>

      <section aria-label="States" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-bold text-foreground">{group.id === "industries" ? "Who makes the most" : "States, highest first"}</h3>
          <div className="sm:w-72"><SearchFilter value={search} onChange={setSearch} placeholder="Search a state" /></div>
        </div>
        {query && found.length === 0 && <p className="text-sm text-muted-foreground">No state found for "{search}" on this list.</p>}
        <RankList rows={shown} selected={selected} onSelect={setSelected} />
        {!query && rows.length > FIRST_ROWS && <Button variant="outline" className="h-11" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${rows.length} states`}</Button>}
      </section>

      <p className="text-xs text-muted-foreground">
        Sources, all official: GDP, income and state loans from the <SourceLink href="https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=Handbook+of+Statistics+on+Indian+States">Reserve Bank of India</SourceLink>. Population from the <SourceLink href="https://nhm.gov.in/New_Updates_2018/Report_Population_Projection_2019.pdf">National Commission on Population</SourceLink>. Literacy from the PLFS survey and factories from the Annual Survey of Industries of the <SourceLink href="https://www.mospi.gov.in">Ministry of Statistics</SourceLink>. Software from an <SourceLink href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2115413">answer in the Lok Sabha</SourceLink>. These numbers come out once a year, so they are not live here. Map: <SourceLink href="https://github.com/datameet/maps">DataMeet India</SourceLink> (<SourceLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</SourceLink>), made simpler.
      </p>
    </>
  );
};

const FIRST_OF: Record<StateGroup, string> = { facts: "gdp", industries: "software" };
