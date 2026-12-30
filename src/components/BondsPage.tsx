import { useState } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AssetCard } from "@/components/AssetCard";
import { SourceLink } from "@/components/SourceLink";
import { CalculatorCard, NumberField, Result, rupees, toAmount } from "@/components/CalculatorCard";
import { Economy, SAVINGS, bondValue, formatMonth, nextMeeting, repoSteps, tenYear, useEconomy } from "@/lib/economy";
import { Asset } from "@/lib/market";

interface BondsPageProps {
  funds: Asset[];
  onSelect: (asset: Asset) => void;
  isStarred: (id: string) => boolean;
  onToggleStar: (id: string) => void;
  onLearn: () => void;
  onOpenFunds: (group: string) => void;
  onOpenUsFunds: () => void;
}

const rate = (value: number | null | undefined) => (value === null || value === undefined ? "–" : `${value.toFixed(2)}%`);
const day = (time: number) => new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const RepoCard = ({ economy, isFailed }: { economy: Economy | null; isFailed: boolean }) => {
  const india = economy?.india ?? null;
  const steps = repoSteps(india?.repo ?? null);
  const last = steps[steps.length - 1];
  const top = Math.max(...steps.map((s) => s.rate));
  const meeting = nextMeeting(Date.now());
  return (
    <Card role="region" aria-label="RBI repo rate" className="border-border bg-card p-4 md:p-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="font-bold text-foreground">RBI repo rate</h3>
          <p className="mt-1 text-4xl font-bold text-foreground">{india ? rate(india.repo) : isFailed ? "Unavailable" : "–"}</p>
          {india && (
            <p className="mt-1 text-sm text-foreground">
              {last.change > 0 ? "Raised" : "Cut"} by {Math.abs(last.change).toFixed(2)}{last.month ? ` in ${formatMonth(last.month)}` : " just now"}
            </p>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            The interest that banks pay when they borrow from the Reserve Bank of India. When it goes up, loans usually cost more, new deposits pay more, and the price of old bonds falls.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            {meeting && <>Next RBI decision: {meeting}. </>}
            {economy?.checkedAt && india && <>Checked at {new Date(economy.checkedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} ({india.source}). A new rate appears here by itself.</>}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Last changes</p>
          <ol className="mt-2 flex h-36 items-end gap-1.5">
            {steps.map((step, i) => (
              <li key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${step.month ? formatMonth(step.month) : "Now"}: ${rate(step.rate)}`}>
                <span className="font-mono text-[11px] text-foreground">{step.rate}</span>
                <span className="w-full max-w-10 rounded-t" style={{ height: `${(step.rate / top) * 65}%`, background: i === steps.length - 1 ? "#519ced" : "#1b64be" }} />
                <span className="w-full truncate text-center text-[11px] leading-tight text-muted-foreground">{step.month ? `${step.month.slice(5)}/${step.month.slice(2, 4)}` : "Now"}</span>
              </li>
            ))}
          </ol>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
            {([["Bank deposits*", india?.deposit ? `${india.deposit[0]}–${india.deposit[1]}%` : "–"], ["CRR", rate(india?.crr)], ["SLR", rate(india?.slr)]] as const).map(([name, value]) => (
              <div key={name}><dt className="text-xs text-muted-foreground">{name}</dt><dd className="font-mono font-semibold text-foreground">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-1 text-[11px] text-muted-foreground">*Large banks, more than 1 year. CRR and SLR: the part of deposits that banks must keep as cash and in safe bonds.</p>
        </div>
      </div>
    </Card>
  );
};

const YieldList = ({ title, note, rows }: { title: string; note: string; rows: { name: string; value: number; tag?: string }[] }) => {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="border-border bg-card p-4">
      <h4 className="font-semibold text-foreground">{title}</h4>
      <p className="text-xs text-muted-foreground">{note}</p>
      {rows.length === 0 && <p className="py-4 text-sm text-muted-foreground">Not available right now.</p>}
      <ul className="mt-3 space-y-2.5">
        {rows.map((row) => (
          <li key={row.name} className="grid grid-cols-[7rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
            <span className="text-foreground">{row.name}{row.tag && <span className="block text-[11px] text-muted-foreground">{row.tag}</span>}</span>
            <span className="h-2 rounded-full bg-muted"><span className="block h-2 rounded-full" style={{ width: `${Math.max(2, (row.value / top) * 100)}%`, background: "#338ced" }} /></span>
            <span className="text-right font-mono font-semibold text-foreground">{rate(row.value)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
};

const PriceCalculator = () => {
  const [amount, setAmount] = useState("100000");
  const [bond, setBond] = useState("7");
  const [years, setYears] = useState("10");
  const [market, setMarket] = useState("8");
  const value = toAmount(amount);
  const bondRate = Math.min(toAmount(bond), 30);
  const price = bondValue(value, bondRate, Math.min(toAmount(years), 50), Math.min(toAmount(market), 30));
  const change = price - value;
  return (
    <CalculatorCard title="Why do bond prices move?" hint="Change the last box and see. Nobody wants your 7% bond at full price when new bonds pay 8%.">
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="You bought for (₹)" value={amount} onChange={setAmount} />
        <NumberField label="Your bond pays (%)" value={bond} onChange={setBond} />
        <NumberField label="Years left" value={years} onChange={setYears} />
        <NumberField label="New bonds pay (%)" value={market} onChange={setMarket} />
      </div>
      <Result
        rows={[["Interest every year", rupees((value * bondRate) / 100)], ["Price change", `${change < 0 ? "−" : "+"}${rupees(Math.abs(change))}`]]}
        total={["If you sell today", rupees(price)]}
      />
      <p className="text-xs text-muted-foreground">If you keep the bond until the end, you still get your full {rupees(value)} back, as long as the borrower can pay.</p>
    </CalculatorCard>
  );
};

/** Bonds and interest rates, for people who are new to them. */
export const BondsPage = ({ funds, onSelect, isStarred, onToggleStar, onLearn, onOpenFunds, onOpenUsFunds }: BondsPageProps) => {
  const { data, isFailed } = useEconomy();
  const now = Date.now();
  const india = data?.india;
  const bonds = india?.bonds ?? [];
  const main = tenYear(bonds, now);
  const thisYear = new Date(now).getFullYear();
  const isOldPeriod = now >= SAVINGS.until;

  return (
    <>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-foreground">Bonds &amp; Interest Rates</h2>
        <p className="max-w-4xl text-sm text-muted-foreground">
          A bond is a loan that you give. The government or a company takes your money, pays you interest, and gives the money back on a fixed date.
        </p>
        <Button variant="outline" className="h-11" onClick={onLearn}><BookOpen className="mr-2 h-4 w-4" /> Read the simple guide</Button>
      </div>

      <RepoCard economy={data} isFailed={isFailed} />

      <section aria-label="Bond yields" className="space-y-3">
        <div>
          <h3 className="font-bold text-foreground">What government bonds pay now</h3>
          <p className="text-sm text-muted-foreground">The yield is what you earn in a year if you buy today and keep the bond until the end.</p>
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <YieldList
            title="India"
            note={india?.bondsDate ? `RBI, ${day(india.bondsDate)}` : "RBI"}
            rows={[
              ...(india?.tbill91 ? [{ name: "3 months", value: india.tbill91, tag: "Last auction" }] : []),
              ...bonds.map((b) => ({ name: `Until ${b.year}`, value: b.yield, tag: b === main ? "The 10-year bond" : `About ${b.year - thisYear} years` })),
            ]}
          />
          <YieldList title="United States" note="Yahoo Finance, can be 15 minutes late" rows={(data?.us ?? []).map((row) => ({ name: row.time, value: row.yield }))} />
        </div>
      </section>

      <section aria-label="Bond funds" className="space-y-3">
        <div>
          <h3 className="font-bold text-foreground">Bond funds you can buy like a share</h3>
          <p className="text-sm text-muted-foreground">One unit holds many bonds. You need a Demat account. Tap a card for the chart.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {funds.map((asset) => <AssetCard key={asset.id} asset={asset} onSelect={onSelect} isStarred={isStarred(asset.id)} onToggleStar={onToggleStar} />)}
        </div>
        <div className="flex flex-wrap gap-2">
          {([["Bond mutual funds", () => onOpenFunds("bonds")], ["Liquid funds", () => onOpenFunds("liquid")], ["US bond ETFs", onOpenUsFunds]] as const).map(([name, open]) => (
            <Button key={name} variant="outline" className="h-11" onClick={open}>{name}<ChevronRight className="ml-1 h-4 w-4" /></Button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card role="region" aria-label="Government savings" className="border-border bg-card p-4 md:p-5">
          <h3 className="font-bold text-foreground">Safe government savings, to compare</h3>
          <p className="text-sm text-muted-foreground">Rates for {SAVINGS.period}. The price does not move up and down, but your money is locked.</p>
          {isOldPeriod && <p className="mt-2 rounded-md bg-accent/10 p-2 text-sm text-accent">That time is over. The government may have changed these rates, so check at your bank or post office.</p>}
          <ul className="mt-2 divide-y divide-border">
            {SAVINGS.rows.map(([name, value, about]) => (
              <li key={name} className="flex items-center justify-between gap-3 py-2.5">
                <span><span className="block text-sm font-medium text-foreground">{name}</span><span className="block text-xs text-muted-foreground">{about}</span></span>
                <span className="font-mono font-semibold text-foreground">{rate(value)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <PriceCalculator />
      </div>

      <p className="text-xs text-muted-foreground">
        Sources: <SourceLink href="https://www.rbi.org.in">Reserve Bank of India (RBI)</SourceLink> for the repo rate and Indian bonds,{" "}
        <SourceLink href="https://finance.yahoo.com">Yahoo Finance</SourceLink> for US bonds and bond funds, and the rates announced by the Government of India for savings.
        {india && india.source !== "RBI" && ` The RBI page did not answer, so the repo rate comes from ${india.source} now.`}
      </p>
    </>
  );
};
