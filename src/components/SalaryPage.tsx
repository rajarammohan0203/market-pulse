import { ArrowLeftRight } from "lucide-react";
import { ReactNode, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NumberField, toAmount } from "@/components/CalculatorCard";
import { CountrySelect } from "@/components/CountrySelect";
import { Choice } from "@/components/Choice";
import { SourceLink } from "@/components/SourceLink";
import { TAXES } from "@/lib/economy";
import { readRegion } from "@/lib/region";
import { SalaryCountry, atBank, formatMoney, inWords, samePower, useSalaryBase } from "@/lib/salary";
import { Pay, TAX_RULES, takeHome } from "@/lib/tax";
import { inText, nameOf } from "@/lib/worldmap";

type Period = "year" | "month";
const HOME = "IND";
const MAX = 1e13;

const PayCard = ({ code, title, gross, currency, pay, scale, children }: { code: string; title: string; gross: number; currency: string; pay: Pay | null; scale: number; children?: ReactNode }) => {
  const money = (value: number) => formatMoney(value / scale, currency);
  const rules = TAX_RULES[code];
  const cut = pay && gross > 0 ? ((gross - pay.net) / gross) * 100 : null;
  const top = TAXES[code]?.incomeTax;
  return (
    <Card role="region" aria-label={title} className="flex flex-col gap-3 border-border bg-card p-4">
      <h3 className="font-bold text-foreground">{title}</h3>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Salary before tax</dt><dd className="font-mono text-foreground">{money(gross)}</dd></div>
        {pay?.lines.map(({ name, amount }) => (
          <div key={name} className="flex justify-between gap-3"><dt className="text-muted-foreground">{name}</dt><dd className="shrink-0 whitespace-nowrap font-mono text-foreground">− {money(amount)}</dd></div>
        ))}
        {pay && (
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
            <dt className="font-bold text-foreground">Take-home pay</dt><dd className="font-mono text-xl font-bold text-primary">{money(pay.net)}</dd>
          </div>
        )}
      </dl>
      {pay ? (
        <p className="text-sm text-foreground">{cut! < 0.05 ? "Nothing is taken out." : `${cut!.toFixed(1)}% is taken out.`}</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          We do not have the exact tax rules of {inText(code)}, so no take-home pay here.{typeof top === "number" && (top ? ` The highest income tax rate is ${top}%.` : " There is no income tax on salaries.")}
        </p>
      )}
      {children}
      {pay && rules && (
        <p className="mt-auto text-xs text-muted-foreground">
          Rules for {rules.year}. {rules.note} <SourceLink href={rules.link}>Tax rules</SourceLink>
          {Date.now() > Date.parse(rules.until) && <span className="block text-accent">A new tax year has started, so the rates may be a little different now.</span>}
        </p>
      )}
    </Card>
  );
};

/** Compares a salary between two countries: what it buys (PPP), the bank rate, and what is left after tax. */
export const SalaryPage = ({ part, onOpen, onOffer }: { part: string; onOpen: (part: string) => void; onOffer: (code: string) => void }) => {
  const { data, isFailed } = useSalaryBase();
  const [amount, setAmount] = useState(() => (readRegion().country === HOME ? "1200000" : "50000"));
  const [period, setPeriod] = useState<Period>("year");
  const [from, setFrom] = useState(() => readRegion().country);
  const [hasPf, setHasPf] = useState(false);

  const countries = useMemo<Record<string, SalaryCountry>>(() => data?.countries ?? {}, [data]);
  const codes = useMemo(() => Object.keys(countries).filter(nameOf).sort((a, b) => nameOf(a)!.localeCompare(nameOf(b)!)), [countries]);
  const wanted = codes.includes(part) ? part : "USA";
  const to = wanted === from ? (from === HOME ? "USA" : HOME) : wanted;
  const home = countries[from];
  const there = countries[to];

  const header = (
    <div>
      <h2 className="text-lg font-bold text-foreground">Salary & Tax</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">Compare a salary in two countries: what it can buy, and what is left after tax. What you type stays on this page. It is not saved or sent.</p>
    </div>
  );
  if (!home || !there) {
    return <>{header}<p role="status" className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">{isFailed || (data && !data.refreshing) ? "These numbers are not available right now. Trying again by itself." : "Loading…"}</p></>;
  }

  const scale = period === "year" ? 1 : 12;
  const gross = Math.min(toAmount(amount) * scale, MAX);
  const equal = samePower(gross, home, there);
  const bank = atBank(gross, home, there);
  const grossThere = equal;
  const pay = takeHome(from, gross, { pf: hasPf });
  const payThere = takeHome(to, grossThere, { pf: hasPf });
  const show = (value: number, currency: string) => formatMoney(value / scale, currency);
  const each = period === "year" ? "a year" : "a month";

  const swap = () => {
    setAmount(String(Math.round(equal / scale)));
    setFrom(to);
    onOpen(from);
  };
  const changeFrom = (code: string) => { setFrom(code); setAmount(""); if (code === to) onOpen(from); };

  const list = Object.keys(TAX_RULES).filter((code) => countries[code]).map((code) => {
    const need = samePower(gross, home, countries[code]);
    const result = takeHome(code, need)!;
    return { code, need, cut: need ? ((need - result.net) / need) * 100 : 0, currency: countries[code].currency };
  }).sort((a, b) => a.cut - b.cut);

  return (
    <>
      {header}
      <Card className="space-y-4 border-border bg-card p-4">
        <Choice<Period> label="Salary for" options={[["year", "Per year"], ["month", "Per month"]]} selected={period} onSelect={(next) => {
          const change = (text: string) => (toAmount(text) ? String(Math.round(next === "month" ? toAmount(text) / 12 : toAmount(text) * 12)) : "");
          if (next !== period) { setAmount(change(amount)); setPeriod(next); }
        }} />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-start">
          <div className="space-y-3">
            <CountrySelect label="My country" value={from} codes={codes} onChange={changeFrom} />
            <NumberField label={`My salary before tax, ${each} (${home.currency})`} value={amount} onChange={setAmount} />
            <p className="min-h-4 text-xs text-muted-foreground">{inWords(gross / scale, home.currency)}</p>
          </div>
          <Button variant="outline" onClick={swap} aria-label="Change the two countries around" className="h-11 w-full md:mt-6 md:w-11 md:px-0"><ArrowLeftRight className="h-4 w-4" /><span className="ml-2 md:hidden">Change around</span></Button>
          <div className="space-y-3">
            <CountrySelect label="Compare with" value={to} codes={codes.filter((code) => code !== from)} onChange={onOpen} />
            {to !== HOME && <Button variant="outline" onClick={() => onOffer(to)} className="h-auto min-h-11 w-full whitespace-normal md:mt-5">I have a job offer there: is it better?</Button>}
          </div>
        </div>
        {(from === HOME || to === HOME) && (
          <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
            <input type="checkbox" checked={hasPf} onChange={(e) => setHasPf(e.target.checked)} className="h-5 w-5 accent-primary" />
            India: my company takes provident fund (12% of basic pay, counted as half of the salary)
          </label>
        )}
      </Card>

      {gross > 0 ? (
        <>
          <Card role="region" aria-label="Result" aria-live="polite" className="space-y-2 border-primary/40 bg-card p-4">
            <p className="text-sm text-muted-foreground">To buy the same things in {inText(to)}, you need about</p>
            <p className="break-words font-mono text-2xl font-bold text-primary sm:text-3xl">{show(equal, there.currency)} <span className="text-base font-medium text-muted-foreground">{each}</span></p>
            {bank !== null && <p className="text-sm text-foreground">At today's exchange rate your salary is {show(bank, there.currency)}. {Math.abs(bank / equal - 1) < 0.05 ? "Prices are about the same in both countries." : bank < equal ? `Things cost more in ${inText(to)}, so you need more than that.` : `Things cost less in ${inText(to)}, so you need less than that.`}</p>}
          </Card>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <PayCard code={from} title={`${nameOf(from)}, now`} gross={gross} currency={home.currency} pay={pay} scale={scale} />
            <PayCard code={to} title={`${nameOf(to)}, same buying power`} gross={grossThere} currency={there.currency} pay={payThere} scale={scale} />
          </div>
          <section aria-label="Your salary in other countries" className="space-y-3">
            <div>
              <h3 className="font-bold text-foreground">Your salary in other countries</h3>
              <p className="text-sm text-muted-foreground">The salary that buys the same there, and how much of it goes to tax and social insurance. Lowest first.</p>
            </div>
            <ol className="grid grid-cols-1 gap-x-6 md:grid-cols-2 2xl:grid-cols-3">
              {list.map(({ code, need, cut, currency }) => (
                <li key={code}>
                  <button onClick={() => { if (code !== from) onOpen(code); }} aria-pressed={code === to} className={`flex min-h-14 w-full items-center gap-3 border-b border-border px-2 py-2 text-left hover:bg-muted/40 ${code === to ? "bg-muted/60" : ""}`}>
                    <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{nameOf(code)}{code === from && <span className="font-normal text-muted-foreground"> (now)</span>}</span>
                    <span className="shrink-0 text-right font-mono text-sm"><span className="block text-foreground">{show(need, currency)}</span><span className="block text-xs text-muted-foreground">{cut < 0.05 ? "no tax" : `${cut.toFixed(1)}% taken out`}</span></span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </>
      ) : <p className="text-sm text-muted-foreground">Type your salary to see the result.</p>}

      <div className="max-w-4xl space-y-2 text-xs leading-5 text-muted-foreground">
        <p><strong className="text-foreground">What is PPP?</strong> Purchasing power parity. The same meal, haircut or bus ticket has another price in each country. PPP compares the prices of many things, so you can see what a salary is really worth there. It is an average for the whole country: a big city such as New York, London or Mumbai costs more, mainly for rent.</p>
        <p>
          Buying power: <SourceLink href="https://data.imf.org">International Monetary Fund (IMF)</SourceLink>, estimate for {data!.year}. It changes only a few times a year. Exchange rates: Yahoo Finance
          {data!.ratesAt ? `, checked at ${new Date(data!.ratesAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : ""}, again every 5 minutes. Tax is for a single employee without children, and is an estimate, not tax advice.
        </p>
      </div>
    </>
  );
};
