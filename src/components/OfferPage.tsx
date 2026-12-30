import { ReactNode, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { NumberField, rupees, toAmount } from "@/components/CalculatorCard";
import { CountrySelect } from "@/components/CountrySelect";
import { ShareButtons } from "@/components/ShareButtons";
import { SourceLink } from "@/components/SourceLink";
import { compareOffer, roundEstimate, roundUp, verdictOf } from "@/lib/offer";
import { SalaryCountry, formatMoney, inWords, useSalaryBase } from "@/lib/salary";
import { TAX_RULES, takeHome } from "@/lib/tax";
import { inText, nameOf } from "@/lib/worldmap";

const HOME = "IND";
const MAX = 1e12;
interface Offer { offer: string; costsThere: string; netThere: string }
const NO_OFFER: Offer = { offer: "", costsThere: "", netThere: "" };
const EXAMPLE = { code: "DEU", offer: "70000" };

const ASK = [
  "If you have a home loan: will you rent out the house, and does the rent cover the EMI?",
  "Does the company pay for the visa, flights and the first weeks in a hotel or flat?",
  "How much is the rent near the office, and how many months of deposit must you pay?",
  "Can your husband or wife work there with the visa? One income or two changes everything.",
  "What do school and child care cost? In some countries they are free, in others very expensive.",
  "Is health insurance included, also for the family?",
  "What happens to your visa if you lose the job?",
];

const Row = ({ name, home, there, isStrong }: { name: string; home: ReactNode; there: ReactNode; isStrong?: boolean }) => (
  <tr className={isStrong ? "font-bold text-foreground" : "text-foreground"}>
    <th scope="row" className={`py-3 pr-2 text-left align-top ${isStrong ? "" : "font-normal text-muted-foreground"}`}>{name}</th>
    <td className="py-3 pl-2 text-right align-top font-mono">{home}</td>
    <td className="py-3 pl-2 text-right align-top font-mono">{there}</td>
  </tr>
);

/** Compares a salary in India with a job offer in another country, after tax and living costs. */
export const OfferPage = ({ part, onOpen, onSalary }: { part: string; onOpen: (code: string) => void; onSalary: () => void }) => {
  const { data, isFailed } = useSalaryBase();
  const [salary, setSalary] = useState("2000000");
  const [costs, setCosts] = useState("50000");
  const [emis, setEmis] = useState("");
  // Kept for each country, so dollars are never read as euros after the Back button.
  const [offers, setOffers] = useState<Record<string, Offer>>({ [EXAMPLE.code]: { ...NO_OFFER, offer: EXAMPLE.offer } });
  const [hasPf, setHasPf] = useState(false);
  const [isExample, setIsExample] = useState(true);

  const countries = useMemo<Record<string, SalaryCountry>>(() => data?.countries ?? {}, [data]);
  const codes = useMemo(() => Object.keys(countries).filter((code) => code !== HOME && nameOf(code)).sort((a, b) => nameOf(a)!.localeCompare(nameOf(b)!)), [countries]);
  const code = codes.includes(part) ? part : EXAMPLE.code;
  const { offer, costsThere, netThere } = offers[code] ?? NO_OFFER;
  const setIn = (field: keyof Offer) => (value: string) => setOffers({ ...offers, [code]: { ...(offers[code] ?? NO_OFFER), [field]: value } });
  const home = countries[HOME];
  const there = countries[code];

  const header = (
    <div>
      <h2 className="text-lg font-bold text-foreground">Is this foreign job offer really better?</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">Compare it with your salary in India, after tax and living costs. What you type stays on this page. It is not saved or sent.</p>
    </div>
  );
  if (!home || !there) {
    return <>{header}<p role="status" className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">{isFailed || (data && !data.refreshing) ? "These numbers are not available right now. Trying again by itself." : "Loading…"}</p></>;
  }

  const typed = (set: (value: string) => void) => (value: string) => { set(value); setIsExample(false); };
  const read = (text: string) => Math.min(toAmount(text), MAX);
  const hasRules = Boolean(TAX_RULES[code]);
  const money = (value: number) => formatMoney(value, there.currency);
  const input = { salary: read(salary), costs: read(costs), emis: read(emis), offer: read(offer), code, hasPf, costsThere: read(costsThere), netThere: read(netThere) };
  const result = compareOffer(input, home, there);
  const place = inText(code);
  const inRupees = result?.leftThereInRupees ?? null;
  const more = result && inRupees !== null ? inRupees - result.left : null;
  const isSame = more !== null && result !== null && Math.abs(more) < Math.max(1000, Math.abs(result.left) * 0.03);
  const payHome = takeHome(HOME, input.salary, { pf: hasPf });
  const cutOf = (gross: number, net: number) => (gross > 0 ? `${Math.max(0, ((gross - net) / gross) * 100).toFixed(0)}%` : "—");

  return (
    <>
      {header}
      <Card className="space-y-4 border-border bg-card p-4">
        {isExample && <p className="text-sm text-accent">These are example numbers. Type your own.</p>}
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-2 font-bold text-foreground">Now, in India</legend>
            <NumberField label="Salary a year, before tax (₹)" value={salary} onChange={typed(setSalary)} />
            <p className="min-h-4 text-xs text-muted-foreground">{inWords(input.salary, "INR")}</p>
            <NumberField label="Living costs a month: rent, food, travel (₹)" value={costs} onChange={typed(setCosts)} />
            <div>
              <NumberField label="EMIs and card bills a month (₹)" value={emis} onChange={typed(setEmis)} />
              <p className="mt-1 text-xs text-muted-foreground">Home loan, car loan, credit card. You must pay them from there too, so they count on both sides.</p>
            </div>
            <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
              <input type="checkbox" checked={hasPf} onChange={(e) => setHasPf(e.target.checked)} className="h-5 w-5 shrink-0 accent-primary" />
              My company takes provident fund (12% of basic pay, counted as half of the salary)
            </label>
          </fieldset>
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-2 font-bold text-foreground">The job offer</legend>
            <CountrySelect label="Country" value={code} codes={codes} onChange={(next) => { setIsExample(false); onOpen(next); }} />
            <NumberField label={`Salary a year, before tax (${there.currency})`} value={offer} onChange={typed(setIn("offer"))} />
            <p className="min-h-4 text-xs text-muted-foreground">{inWords(input.offer, there.currency)}</p>
            {!hasRules && (
              <div>
                <NumberField label={`Pay a year, after tax (${there.currency})`} value={netThere} onChange={typed(setIn("netThere"))} />
                <p className="mt-1 text-xs text-muted-foreground">We do not have the exact tax rules of {place}. Ask the company how much you get after tax.</p>
              </div>
            )}
            <div>
              <NumberField label={`Living costs a month there (${there.currency}), if you know them`} value={costsThere} onChange={typed(setIn("costsThere"))} />
              <p className="mt-1 text-xs text-muted-foreground">{input.costsThere ? "Your own number is used." : "Empty: we estimate it from the average prices of the country. In big cities the rent is much higher, so look it up and type it here."}</p>
            </div>
          </fieldset>
        </div>
      </Card>

      {!result ? <p className="text-sm text-muted-foreground">{!input.salary ? "Type your salary in India to see the result." : !hasRules ? "Type the offer after tax to see the result." : "Type the offer to see the result."}</p> : (
        <>
          <Card role="region" aria-label="Result" aria-live="polite" className="space-y-3 border-primary/40 bg-card p-4">
            <p className="text-lg font-bold leading-snug text-foreground">{verdictOf(result.net, result.feelsLike, more, isSame)}</p>
            {more === null ? <p className="text-sm text-foreground">There is no exchange rate we can trust for {place} right now, so we cannot compare in rupees.</p> : (
              <>
                <p className="text-sm text-muted-foreground"><strong className="text-foreground">Saving:</strong> after tax{input.emis > 0 ? ", living costs and EMIs" : " and living costs"}{result.isCostGuess ? " (estimated)" : ""}, you can save about</p>
                <p className={`break-words font-mono text-2xl font-bold sm:text-3xl ${isSame ? "text-foreground" : more > 0 ? "text-positive" : "text-negative"}`}>
                  {isSame ? "the same as now" : `${rupees(Math.abs(roundEstimate(more)))} ${more > 0 ? "more" : "less"}`} {!isSame && <span className="text-base font-medium text-muted-foreground">a month than in India</span>}
                </p>
                {result.leftThere < 0 && <p className="text-sm font-semibold text-negative">The pay there does not cover the living costs{input.emis > 0 ? " and your EMIs" : ""}.</p>}
              </>
            )}
            <p className="text-sm text-foreground"><strong>Daily life:</strong> the pay there buys as much as <strong className="font-mono">{rupees(roundEstimate(result.feelsLike))}</strong> a month in India. Now you have <strong className="font-mono">{rupees(roundEstimate(result.net))}</strong>.{more !== null && more > 0 && !isSame && result.feelsLike < result.net * 0.95 ? " Things cost more there, but the money you save is worth more when you send it to India." : ""}</p>
            {result.fairOffer !== null && result.fairOffer > 0 && (
              <p className="border-t border-border pt-3 text-sm text-foreground">To save the same as now, you need about <strong className="font-mono">{money(roundUp(result.fairOffer))}</strong> a year before tax. Useful when you talk about the salary.</p>
            )}
          </Card>

          <Card className="border-border bg-card p-4">
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <caption className="pb-2 text-left font-bold text-foreground">Month by month</caption>
              <thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 text-left font-normal"><span className="sr-only">What</span></th><th scope="col" className="py-2 pl-2 text-right font-medium">India</th><th scope="col" className="py-2 pl-2 text-right font-medium">{nameOf(code)}</th></tr></thead>
              <tbody className="divide-y divide-border">
                <Row name="Pay before tax" home={rupees(input.salary / 12)} there={input.offer ? money(input.offer / 12) : "—"} />
                <Row name="Taken out" home={cutOf(input.salary, payHome!.net)} there={cutOf(input.offer, result.netThere * 12)} />
                <Row name="Take-home pay" home={rupees(result.net)} there={money(result.netThere)} />
                <Row name="Living costs" home={rupees(input.costs)} there={<>{money(result.costsThere)}{result.isCostGuess && <span className="block text-xs text-muted-foreground">estimate</span>}</>} />
                {input.emis > 0 && <Row name="EMIs in India" home={rupees(input.emis)} there={result.emisThere === null ? "—" : money(result.emisThere)} />}
                <Row isStrong name="Left to save" home={rupees(result.left)} there={<>{money(result.leftThere)}{inRupees !== null && there.currency !== "INR" && <span className="block text-xs font-normal text-muted-foreground">{rupees(inRupees)}</span>}</>} />
              </tbody>
            </table></div>
            {result.providentFund > 0 && <p className="pt-2 text-xs text-muted-foreground">Your provident fund of {rupees(result.providentFund / 12)} a month is also your savings in India. It is not counted in "Left to save".</p>}
          </Card>
        </>
      )}

      <Card className="border-border bg-card p-4">
        <h3 className="mb-2 font-bold text-foreground">Ask this before you say yes</h3>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">{ASK.map((line) => <li key={line}>{line}</li>)}</ul>
      </Card>

      <Card className="space-y-3 border-border bg-card p-4">
        <div>
          <h3 className="font-bold text-foreground">Do you know someone with a job offer?</h3>
          <p className="text-sm text-muted-foreground">The message has only the link, not your numbers.</p>
        </div>
        <ShareButtons page="offer" text="Is a foreign job offer really better than your salary in India? Check it after tax and living costs, no login:" />
      </Card>

      <div className="max-w-4xl space-y-2 text-xs leading-5 text-muted-foreground">
        <p>Only want to compare the buying power of a salary? <button onClick={onSalary} className="text-foreground underline underline-offset-2 hover:text-primary">Open Salary & Tax</button></p>
        <p>
          India: {TAX_RULES[HOME].note} <SourceLink href={TAX_RULES[HOME].link}>Tax rules</SourceLink>
          {hasRules && <><br />{nameOf(code)}, {TAX_RULES[code].year}: {TAX_RULES[code].note} <SourceLink href={TAX_RULES[code].link}>Tax rules</SourceLink>{Date.now() > Date.parse(TAX_RULES[code].until) && <span className="text-accent"> A new tax year has started, so the rates may be a little different now.</span>}</>}
        </p>
        <p>Average prices (PPP): <SourceLink href="https://data.imf.org">International Monetary Fund (IMF)</SourceLink>, estimate for {data!.year}. Exchange rates: Yahoo Finance. Tax is for a single employee without children. This is an estimate, not tax advice.</p>
      </div>
    </>
  );
};
