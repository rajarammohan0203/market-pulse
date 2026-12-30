import { useState } from "react";
import { CalculatorCard, NumberField, Result, rupees, toAmount } from "@/components/CalculatorCard";
import { Choice } from "@/components/Choice";
import { GoldCalculator } from "@/components/GoldCalculator";
import { SourceLink } from "@/components/SourceLink";
import { LONGEST, averagePrice, capitalGainsTax, moneyLasts, profit, realDeposit, sip, yearlyReturn } from "@/lib/calculators";
import { Asset, formatPercent, formatPrice } from "@/lib/market";

const upTo = (text: string, most: number) => Math.min(toAmount(text), most);
const PAIR = "grid grid-cols-2 items-end gap-3";

const SipCalculator = () => {
  const [monthly, setMonthly] = useState("5000");
  const [rate, setRate] = useState("10");
  const [years, setYears] = useState("10");
  const [stepUp, setStepUp] = useState("0");
  const result = sip(toAmount(monthly), upTo(rate, 50), upTo(years, 50), upTo(stepUp, 50));
  return (
    <CalculatorCard title="Monthly investing (SIP)" hint="An example only. Real returns change every year and can be negative.">
      <div className={PAIR}>
        <NumberField label="Every month (₹)" value={monthly} onChange={setMonthly} />
        <NumberField label="Pay more each year (%)" value={stepUp} onChange={setStepUp} />
        <NumberField label="Return per year (%)" value={rate} onChange={setRate} />
        <NumberField label="Years" value={years} onChange={setYears} />
      </div>
      <Result rows={[["You invest", rupees(result.invested)], ["Possible gain", rupees(result.gain)]]} total={["Possible value", rupees(result.value)]} />
    </CalculatorCard>
  );
};

const ProfitCalculator = () => {
  const [buy, setBuy] = useState("100");
  const [sell, setSell] = useState("120");
  const [quantity, setQuantity] = useState("10");
  const result = profit(toAmount(buy), toAmount(sell), toAmount(quantity));
  return (
    <CalculatorCard title="Share profit or loss" hint="Before brokerage, charges and tax.">
      <div className={PAIR}>
        <NumberField label="Buy price (₹)" value={buy} onChange={setBuy} />
        <NumberField label="Sell price (₹)" value={sell} onChange={setSell} />
      </div>
      <NumberField label="Number of shares" value={quantity} onChange={setQuantity} />
      <Result rows={[["Change", formatPercent(result.percent)]]} total={[result.amount < 0 ? "Loss" : "Profit", rupees(Math.abs(result.amount))]} />
    </CalculatorCard>
  );
};

const TaxCalculator = () => {
  const [gain, setGain] = useState("200000");
  const [time, setTime] = useState<"long" | "short">("long");
  const result = capitalGainsTax(toAmount(gain), time === "long");
  return (
    <CalculatorCard title="Tax when you sell (India)" hint="For shares on the stock market and equity mutual funds.">
      <Choice<"long" | "short"> label="How long did you keep it?" options={[["long", "More than 1 year"], ["short", "1 year or less"]]} selected={time} onSelect={setTime} />
      <NumberField label="Your profit (₹)" value={gain} onChange={setGain} />
      <Result
        rows={[...(time === "long" ? [["Free of tax, up to ₹1.25 lakh a year", rupees(result.free)] as [string, string]] : []), [`Tax (${time === "long" ? "12.5" : "20"}%)`, rupees(result.tax)], ["Cess (4% of the tax)", rupees(result.cess)], ["You keep", rupees(result.keep)]]}
        total={["Tax to pay", rupees(result.total)]}
      />
      <p className="text-xs text-muted-foreground">The free ₹1.25 lakh is for all your long-term profits of one tax year together. Losses can reduce the tax. Very high incomes pay a surcharge too. Not for gold, debt funds or US shares. Source: <SourceLink href="https://www.tatamutualfund.com/blogs/post-budget-2026-new-tax-map-equity-investors">Tata Mutual Fund, after Budget 2026</SourceLink></p>
    </CalculatorCard>
  );
};

const AverageCalculator = () => {
  const [quantity, setQuantity] = useState("10");
  const [price, setPrice] = useState("500");
  const [more, setMore] = useState("10");
  const [morePrice, setMorePrice] = useState("400");
  const result = averagePrice(toAmount(quantity), toAmount(price), toAmount(more), toAmount(morePrice));
  return (
    <CalculatorCard title="Buying more: new average price" hint="From which price do you make a profit after buying again?">
      <div className={PAIR}>
        <NumberField label="Shares you have" value={quantity} onChange={setQuantity} />
        <NumberField label="Average price (₹)" value={price} onChange={setPrice} />
        <NumberField label="Shares you buy now" value={more} onChange={setMore} />
        <NumberField label="Price now (₹)" value={morePrice} onChange={setMorePrice} />
      </div>
      {result && <Result rows={[["Shares together", result.quantity.toLocaleString("en-IN")], ["You paid together", rupees(result.paid)]]} total={["New average price", formatPrice(result.average, "₹")]} />}
      <p className="text-xs text-muted-foreground">A lower average does not make a weak company better. First ask why the price fell.</p>
    </CalculatorCard>
  );
};

const YearlyCalculator = () => {
  const [start, setStart] = useState("100000");
  const [end, setEnd] = useState("180000");
  const [years, setYears] = useState("5");
  const [inflation, setInflation] = useState("5");
  const result = yearlyReturn(toAmount(start), toAmount(end), upTo(years, 100));
  const above = result === null ? null : ((1 + result / 100) / (1 + upTo(inflation, 100) / 100) - 1) * 100;
  return (
    <CalculatorCard title="Return for each year" hint="Compare land, gold, shares or a deposit fairly: for one amount paid once.">
      <div className={PAIR}>
        <NumberField label="You paid (₹)" value={start} onChange={setStart} />
        <NumberField label="Worth now (₹)" value={end} onChange={setEnd} />
        <NumberField label="Years" value={years} onChange={setYears} />
        <NumberField label="Prices rise per year (%)" value={inflation} onChange={setInflation} />
      </div>
      {result === null || above === null
        ? <p className="text-sm text-muted-foreground">Please fill all boxes.</p>
        : <Result rows={[["After rising prices", `${formatPercent(above)} a year`]]} total={["Return", `${formatPercent(result)} a year`]} />}
    </CalculatorCard>
  );
};

const DepositCalculator = () => {
  const [amount, setAmount] = useState("100000");
  const [rate, setRate] = useState("7");
  const [years, setYears] = useState("5");
  const [tax, setTax] = useState("20");
  const [inflation, setInflation] = useState("5");
  const result = realDeposit(toAmount(amount), upTo(rate, 30), upTo(years, 50), upTo(tax, 60), upTo(inflation, 50));
  const real = result.today - toAmount(amount);
  return (
    <CalculatorCard title="Fixed deposit after tax" hint="What is left after tax and rising prices.">
      <NumberField label="Deposit (₹)" value={amount} onChange={setAmount} />
      <div className={PAIR}>
        <NumberField label="Interest per year (%)" value={rate} onChange={setRate} />
        <NumberField label="Years" value={years} onChange={setYears} />
        <NumberField label="Your tax rate (%)" value={tax} onChange={setTax} />
        <NumberField label="Prices rise per year (%)" value={inflation} onChange={setInflation} />
      </div>
      <Result rows={[["The bank says", rupees(result.bankSays)], ["After tax", rupees(result.value)], ["That buys, in today's money", rupees(result.today)]]} total={[real < 0 ? "Real loss" : "Real gain", rupees(Math.abs(real))]} />
    </CalculatorCard>
  );
};

const LastsCalculator = () => {
  const [saved, setSaved] = useState("5000000");
  const [monthly, setMonthly] = useState("30000");
  const [rate, setRate] = useState("8");
  const [inflation, setInflation] = useState("6");
  const take = toAmount(monthly);
  const months = moneyLasts(toAmount(saved), take, upTo(rate, 50), upTo(inflation, 50));
  const text = months === null ? `More than ${LONGEST} years` : [Math.floor(months / 12) ? `${Math.floor(months / 12)} years` : "", months % 12 || months < 12 ? `${months % 12} months` : ""].filter(Boolean).join(" ").replace(/\b1 (year|month)s/g, "1 $1");
  return (
    <CalculatorCard title="How long will my money last?" hint="For retirement: you take money out each month, and more each year because prices rise.">
      <div className={PAIR}>
        <NumberField label="Saved (₹)" value={saved} onChange={setSaved} />
        <NumberField label="Out every month (₹)" value={monthly} onChange={setMonthly} />
        <NumberField label="Return per year (%)" value={rate} onChange={setRate} />
        <NumberField label="Prices rise per year (%)" value={inflation} onChange={setInflation} />
      </div>
      {take > 0
        ? <Result rows={[["First year, out of your savings", toAmount(saved) > 0 ? formatPercent((take * 1200) / toAmount(saved)).replace("+", "") : "–"]]} total={["It lasts", text]} />
        : <p className="text-sm text-muted-foreground">Please fill how much you need every month.</p>}
      <p className="text-xs text-muted-foreground">An example with the same return every year. Bad years at the start make the money end sooner. Before tax.</p>
    </CalculatorCard>
  );
};

export const ToolsPanel = ({ assets }: { assets: Asset[] }) => {
  const priceOf = (id: string) => assets.find((a) => a.id === id)?.price ?? null;
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-foreground">Calculators</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
        <TaxCalculator />
        <AverageCalculator />
        <ProfitCalculator />
        <SipCalculator />
        <YearlyCalculator />
        <DepositCalculator />
        <LastsCalculator />
        <GoldCalculator price22K={priceOf("xau22k")} price24K={priceOf("xau")} />
      </div>
    </div>
  );
};
