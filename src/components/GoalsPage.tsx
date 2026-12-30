import { useEffect, useId, useState } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NumberField, rupees, toAmount } from "@/components/CalculatorCard";
import { SourceLink } from "@/components/SourceLink";
import { LISTED_FUNDS } from "@/lib/funds";
import { GOAL_NAMES, Goal, HISTORY, MAX_AMOUNT, MAX_GOALS, MAX_PERCENT, MAX_YEARS, Part, Plan, monthsLeft, partsOf, pathOf, planOf, readGoals, saveGoals } from "@/lib/goals";
import { inYears } from "@/lib/loans";
import { Section } from "@/lib/nav";

/** 3187696 -> "₹31.9 lakh" */
const short = (value: number) => {
  const text = (n: number, word: string) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: n < 10 ? 2 : 1 })} ${word}`;
  return value >= 1e7 ? text(value / 1e7, "crore") : value >= 1e5 ? text(value / 1e5, "lakh") : rupees(value);
};
const monthName = (month: string) => new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const LINES = [["middle", "Normal times", "#199e70"], ["worst", "The worst time", "#d95926"], ["paid", "Money you put in", "#3987e5"]] as const;
const CASE_NAMES = { worst: "The worst time", middle: "Normal times", good: "Good times" };

interface Row { id: string; name: string; since: number; amount: string; years: string; have: string; inflation: string; stepUp: string }
const text = (n: number) => (n ? String(n) : "");
const toRow = (g: Goal): Row => ({ id: g.id, name: g.name, since: g.since, amount: text(g.amount), years: text(g.years), have: text(g.have), inflation: String(g.inflation), stepUp: String(g.stepUp) });
const toGoal = (r: Row): Goal => ({
  id: r.id, name: r.name, since: r.since, amount: Math.min(toAmount(r.amount), MAX_AMOUNT), years: Math.min(toAmount(r.years), MAX_YEARS), have: Math.min(toAmount(r.have), MAX_AMOUNT),
  inflation: Math.min(toAmount(r.inflation), MAX_PERCENT), stepUp: Math.min(toAmount(r.stepUp), MAX_PERCENT),
});
const newRow = (now: number, name: string, more: Partial<Row> = {}): Row => ({ id: `${now}-${Math.random().toString(36).slice(2, 8)}`, name, since: now, amount: "", years: "", have: "", inflation: "6", stepUp: "0", ...more });

const GoalForm = ({ row, onChange, onRemove }: { row: Row; onChange: (row: Row) => void; onRemove: () => void }) => {
  const id = useId();
  return (
    <Card role="group" aria-label="Your goal" className="space-y-3 border-border bg-card p-4">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="text-xs text-muted-foreground">What for?</label>
          <select id={id} value={row.name} onChange={(e) => onChange({ ...row, name: e.target.value })} className="mt-1 h-11 w-full rounded-md border border-border bg-muted px-2 text-base text-foreground sm:text-sm">
            {[...new Set([...GOAL_NAMES, row.name])].map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <Button variant="ghost" onClick={onRemove} aria-label={`Delete goal ${row.name}`} className="h-11 w-11 shrink-0 p-0 text-muted-foreground"><Trash2 className="h-4 w-4" /></Button>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
        <NumberField label="What it costs today (₹)" value={row.amount} onChange={(amount) => onChange({ ...row, amount })} />
        <NumberField label="In how many years" value={row.years} onChange={(years) => onChange({ ...row, years, since: Date.now() })} />
        <NumberField label="Already saved for it (₹)" value={row.have} onChange={(have) => onChange({ ...row, have })} />
        <NumberField label="Price rise a year (%)" value={row.inflation} onChange={(inflation) => onChange({ ...row, inflation })} />
        <NumberField label="Raise the SIP each year by (%)" value={row.stepUp} onChange={(stepUp) => onChange({ ...row, stepUp })} />
      </div>
      <p className="text-xs text-muted-foreground">Things get costlier: 6% a year is our example. School and hospital costs often rise faster. If you need a fixed amount, type 0.</p>
      {toAmount(row.years) > MAX_YEARS && <p className="text-xs text-accent">We count with {MAX_YEARS} years at most.</p>}
      {Math.max(toAmount(row.inflation), toAmount(row.stepUp)) > MAX_PERCENT && <p className="text-xs text-accent">We count with {MAX_PERCENT}% at most.</p>}
    </Card>
  );
};

const Result = ({ goal, plan }: { goal: Goal; plan: Plan }) => {
  const worst = plan.cases[0];
  const isShort = worst.end < plan.target * 0.995;
  return (
    <Card role="region" aria-label="Result" aria-live="polite" className="space-y-4 border-primary/40 bg-card p-4 md:p-5">
      {plan.sip > 0 ? (
        <div>
          <p className="text-sm text-muted-foreground">To have {short(plan.target)} in {inYears(plan.months)}, invest</p>
          <p className="text-3xl font-bold text-primary"><span className="font-mono">{rupees(plan.sip)}</span> <span className="text-base font-semibold text-foreground">a month</span></p>
          {goal.stepUp > 0 && plan.months > 12 && <p className="text-sm text-muted-foreground">and raise it by {goal.stepUp}% every year.</p>}
        </div>
      ) : <p className="text-lg font-bold text-positive">In normal times, the money you already have is enough.</p>}
      <table className="w-full text-sm">
        <caption className="sr-only">What can happen</caption>
        <thead><tr className="border-b border-border text-xs text-muted-foreground"><th scope="col" className="py-2 text-left font-medium">If the market brings</th><th scope="col" className="py-2 text-right font-medium">You will have</th><th scope="col" className="py-2 pl-2 text-right font-medium">SIP needed</th></tr></thead>
        <tbody>
          {plan.cases.map((c) => (
            <tr key={c.id} className="border-b border-border/50">
              <th scope="row" className="py-2.5 text-left font-medium text-foreground">{CASE_NAMES[c.id]}<span className="block text-xs font-normal text-muted-foreground">{c.percent > 0 ? "+" : ""}{c.percent}% a year</span></th>
              <td className={`py-2.5 text-right font-mono ${c.end < plan.target * 0.995 ? "text-negative" : "text-positive"}`}>{short(c.end)}</td>
              <td className="py-2.5 pl-2 text-right font-mono text-foreground">{rupees(c.sip)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-foreground">
        {isShort
          ? <>Nobody can promise a return. If the worst time since 2006 comes again, you will be <strong className="text-negative">{short(plan.target - worst.end)}</strong> short. To be safer, invest more, or wait a little longer.</>
          : "Even in the worst time since 2006 this was enough. That is no promise for the future."}
      </p>
    </Card>
  );
};

const PathChart = ({ goal, plan }: { goal: Goal; plan: Plan }) => {
  const rows = pathOf(goal, plan);
  const isYears = plan.months > 24;
  return (
    <Card role="region" aria-label="How your money can grow" className="space-y-3 border-border bg-card p-4">
      <h3 className="font-bold text-foreground">How your money can grow</h3>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {LINES.map(([id, name, color]) => <li key={id} className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: color }} />{name}</li>)}
        <li className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-foreground" />Your goal</li>
      </ul>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="hsl(220 15% 16%)" vertical={false} />
            <XAxis dataKey="month" type="number" domain={[0, "dataMax"]} tickFormatter={(m: number) => (isYears ? `${Math.round(m / 12)}y` : `${m}m`)} ticks={rows.map((r) => r.month).filter((m) => !isYears || m % 12 === 0)} tick={{ fontSize: 11, fill: "hsl(215 12% 60%)" }} tickLine={false} axisLine={false} minTickGap={20} />
            <YAxis tickFormatter={(v: number) => short(v).replace(" lakh", " L").replace(" crore", " Cr")} tick={{ fontSize: 11, fill: "hsl(215 12% 60%)" }} tickLine={false} axisLine={false} width={64} domain={[0, (max: number) => Math.max(max, plan.target) * 1.05]} />
            <ReferenceLine y={plan.target} stroke="hsl(210 20% 92%)" strokeDasharray="4 4" />
            <Tooltip
              contentStyle={{ backgroundColor: "hsl(220 15% 12%)", border: "1px solid hsl(220 15% 20%)", borderRadius: "8px", fontSize: "12px" }}
              labelStyle={{ color: "hsl(210 20% 92%)", fontWeight: 600 }} itemStyle={{ color: "hsl(210 20% 92%)" }}
              labelFormatter={(m: number) => (m ? `After ${inYears(m)}` : "Today")}
              formatter={(value: number, name: string, item: { color?: string }) => [short(value), <><span style={{ color: item.color }}>● </span>{name}</>]}
            />
            {LINES.map(([id, name, color]) => <Line key={id} dataKey={id} name={name} stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">The lines are smooth only here. A real year can be far above or below.</p>
    </Card>
  );
};

const PartCard = ({ part, sip, onOpen }: { part: Part; sip: number; onOpen: (section: Section, part?: string) => void }) => {
  const biggest = LISTED_FUNDS.filter((f) => f.group === part.group).sort((a, b) => (b.size ?? 0) - (a.size ?? 0)).slice(0, 3);
  return (
    <li>
      <Card className="flex h-full flex-col gap-2 border-border bg-card p-4">
        <p className="flex items-baseline justify-between gap-3"><span className="font-semibold text-foreground">{part.name}</span><span className="font-mono text-lg font-bold text-foreground">{part.percent}%</span></p>
        {sip > 0 && <p className="text-sm text-foreground">about <span className="font-mono">{rupees((sip * part.percent) / 100)}</span> a month</p>}
        <p className="text-sm text-muted-foreground">{part.why}</p>
        <p className="mt-auto pt-2 text-xs text-muted-foreground">The biggest ones, as examples:</p>
        <ul>
          {biggest.map((f) => <li key={f.code}><button onClick={() => onOpen("funds", String(f.code))} className="min-h-9 text-left text-sm text-foreground underline-offset-2 hover:text-primary hover:underline">{f.name}</button></li>)}
        </ul>
        <button onClick={() => onOpen("funds", part.group)} className="flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline">See and compare this type <ChevronRight className="h-4 w-4" /></button>
      </Card>
    </li>
  );
};

const Explain = ({ goal, plan }: { goal: Goal; plan: Plan }) => (
  <Card className="border-border bg-card p-4">
    <h3 className="mb-2 font-bold text-foreground">How we got this number</h3>
    <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
      <li>{goal.inflation > 0 ? <>Your goal costs {short(goal.amount)} today. With prices rising {goal.inflation}% a year, it will cost about <strong className="text-foreground">{short(plan.target)}</strong> in {inYears(plan.months)}.</> : <>You need a fixed amount of <strong className="text-foreground">{short(plan.target)}</strong>.</>}</li>
      <li>You have {inYears(plan.months)}, so <strong className="text-foreground">{plan.shares ? `${plan.shares}% goes into share funds and ${100 - plan.shares}% into calm ones` : "nothing goes into shares"}</strong>. Less time means fewer shares, because a fall needs years to recover.</li>
      <li>We looked at every month since {monthName(HISTORY.from)}: what did monthly investing in this mix really give? The middle result was <strong className="text-foreground">{plan.cases[1].percent}% a year</strong>, the worst {plan.cases[0].percent}%.{plan.months >= 132 && " Your goal is longer than 10 years. We use the 10-year results, because there are too few longer periods."}</li>
      <li>From that comes the monthly amount that reaches the goal in normal times.</li>
      <li>Come back once or twice a year and update "Already saved". The time gets shorter by itself, and you see at once if you must invest more.</li>
      <li>As the date comes closer, the share part gets smaller. In the last 3 years, move the money step by step to a liquid fund or deposit, so that a fall just before the date does not hurt you.</li>
    </ol>
  </Card>
);

/** From a goal to a monthly amount, with real past returns and types of fund. */
export const GoalsPage = ({ onOpen }: { onOpen: (section: Section, part?: string) => void }) => {
  const [rows, setRows] = useState<Row[]>(() => readGoals().map(toRow));
  const [openId, setOpenId] = useState<string | null>(null);
  const [isExample, setIsExample] = useState(false);
  const [now] = useState(() => Date.now());

  useEffect(() => { if (!isExample) saveGoals(rows.map(toGoal)); }, [rows, isExample]);

  const row = rows.find((r) => r.id === openId) ?? rows[0];
  const goal = row && toGoal(row);
  const isReady = Boolean(goal && goal.amount > 0 && goal.years > 0);
  const today = goal ? Math.max(now, goal.since) : now;
  const isOver = isReady && monthsLeft(goal, today) === 0;
  const plan = isReady && !isOver ? planOf(goal, today) : null;
  const ready = rows.map(toGoal).filter((g) => g.amount > 0 && monthsLeft(g, Math.max(now, g.since)) > 0);
  const total = ready.reduce((sum, g) => sum + planOf(g, Math.max(now, g.since)).sip, 0);

  const add = (name: string) => {
    const next = newRow(Date.now(), name);
    setRows([...(isExample ? [] : rows), next]);
    setIsExample(false);
    setOpenId(next.id);
  };
  const showExample = () => {
    setRows([newRow(Date.now(), "House", { amount: "2000000", years: "8" })]);
    setIsExample(true);
  };

  return (
    <>
      <div>
        <h2 className="text-lg font-bold text-foreground">Goal Planner</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">Say what you want and when. You see how much to invest each month, with which types of fund, and what can go wrong. Your goals are saved only in this browser.</p>
      </div>

      {rows.length === 0 ? (
        <Card className="space-y-3 border-border bg-card p-5">
          <p className="font-medium text-foreground">What are you saving for?</p>
          <div className="flex flex-wrap gap-2">{GOAL_NAMES.map((name) => <Button key={name} variant="outline" className="h-11" onClick={() => add(name)}>{name}</Button>)}</div>
          <button onClick={showExample} className="min-h-11 text-sm font-medium text-primary hover:underline">Show an example: ₹20 lakh in 8 years</button>
        </Card>
      ) : (
        <>
          {isExample && <p className="text-sm text-accent">This is an example, and it is not saved. <button onClick={() => { setRows([]); setIsExample(false); }} className="underline underline-offset-2">Remove the example</button></p>}
          {!isExample && (
            <div role="group" aria-label="Your goals" className="flex flex-wrap items-center gap-2">
              {rows.map((r) => (
                <button key={r.id} onClick={() => setOpenId(r.id)} aria-pressed={r.id === row.id} className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${r.id === row.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
                  {r.name}{toAmount(r.amount) > 0 && <span className="ml-2 font-normal text-muted-foreground">{short(toAmount(r.amount))}</span>}
                </button>
              ))}
              {rows.length < MAX_GOALS && <Button variant="outline" className="h-11" onClick={() => add("Other goal")}><Plus className="mr-2 h-4 w-4" />Add a goal</Button>}
            </div>
          )}
          {ready.length > 1 && <p className="text-sm text-foreground">All {ready.length} goals together need <strong className="font-mono">{rupees(total)}</strong> a month.</p>}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <GoalForm
              row={row}
              onChange={(next) => { setRows(rows.map((r) => (r.id === next.id ? next : r))); setIsExample(false); }}
              onRemove={() => { setRows(rows.filter((r) => r.id !== row.id)); setIsExample(false); }}
            />
            {plan ? <Result goal={goal} plan={plan} /> : (
              <Card className="border-border bg-card p-4 text-sm text-muted-foreground">{isOver ? "The time for this goal is over. Type new years to plan again." : "Type the amount and the years to see your plan."}</Card>
            )}
          </div>
        </>
      )}

      {plan && (
        <>
          <PathChart goal={goal} plan={plan} />
          <section aria-label="Where the money can go" className="space-y-3">
            <div>
              <h3 className="font-bold text-foreground">Where the money can go</h3>
              <p className="max-w-3xl text-sm text-muted-foreground">Types of fund that fit {inYears(plan.months)}. The names are only the biggest funds by AMFI's official size, not our choice for you. You buy in your own app, such as Groww, Zerodha Coin or your bank. MarketPulse cannot buy anything.</p>
            </div>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{partsOf(plan.months).map((part) => <PartCard key={part.name} part={part} sip={plan.sip} onOpen={onOpen} />)}</ul>
            <p className="max-w-3xl text-sm text-muted-foreground">
              Why no single shares? One company can lose most of its value and never come back. That is too risky for a goal with a date. If you like shares, use other money for them. <button onClick={() => onOpen("stocks")} className="font-medium text-primary hover:underline">See the 100 biggest companies</button>
            </p>
            {plan.shares >= 60 && <button onClick={() => onOpen("overlap")} className="min-h-11 text-sm font-medium text-primary hover:underline">Taking two funds? Check that they do not own the same companies</button>}
          </section>
          <Explain goal={goal} plan={plan} />
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Past returns: UTI Nifty 50 Index Fund for shares and HDFC Liquid Fund for the calm part, {monthName(HISTORY.from)} to {monthName(HISTORY.to)}, after the yearly fee and before tax. Prices from AMFI through <SourceLink href="https://www.mfapi.in">mfapi.in</SourceLink>. Past returns do not tell you what will happen next.
        This is for learning. In India only an adviser registered with SEBI may tell you which fund to buy: <SourceLink href="https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognisedFpi=yes&intmId=13">SEBI's list of advisers</SourceLink>.
      </p>
    </>
  );
};
