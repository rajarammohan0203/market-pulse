import { useId, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toAmount } from "@/components/CalculatorCard";
import { FALL_STEPS, FallRules, MAX_FALL } from "@/lib/falls";

const ROWS: [key: "day" | "stock" | "total", title: string, hint: string][] = [
  ["day", "One stock falls in one day", "Compared with yesterday's closing price."],
  ["stock", "One stock is below my buy price", "Compared with the price you paid."],
  ["total", "All my stocks together are below what I paid", "Your total loss, in %."],
];

const isGood = (text: string) => toAmount(text) > 0 && toAmount(text) <= MAX_FALL;

const RuleRow = ({ title, hint, value, onChange }: { title: string; hint: string; value: number; onChange: (value: number) => void }) => {
  const id = useId();
  const [isOwn, setIsOwn] = useState(value > 0 && !FALL_STEPS.includes(value));
  const [text, setText] = useState(value ? String(value) : "");
  const choose = (choice: string) => {
    setIsOwn(choice === "own");
    if (choice === "own") return setText(value ? String(value) : "");
    onChange(Number(choice));
  };
  const type = (next: string) => {
    setText(next);
    if (isGood(next)) onChange(toAmount(next)); // an empty box is not "Off"
  };
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <label htmlFor={id} className="min-w-0 text-sm font-medium text-foreground">{title}<span className="block text-xs font-normal text-muted-foreground">{hint}</span>
        {isOwn && !isGood(text) && <span role="alert" className="block text-xs font-normal text-negative">Type a number up to {MAX_FALL}. Until then: {value ? `${value}%` : "off"}.</span>}
      </label>
      <div className="flex shrink-0 items-center gap-2">
        <select id={id} value={isOwn ? "own" : String(value)} onChange={(e) => choose(e.target.value)} className="h-11 rounded-md border border-border bg-muted px-2 text-sm text-foreground">
          <option value="0">Off</option>
          {FALL_STEPS.map((step) => <option key={step} value={step}>{step}% or more</option>)}
          <option value="own">My own number</option>
        </select>
        {isOwn && <><Input type="number" inputMode="decimal" min={0} max={MAX_FALL} step="any" aria-label={`${title}: my own number in %`} placeholder="7" value={text} onChange={(e) => type(e.target.value)} className="h-11 w-20 border-border bg-muted font-mono" /><span className="text-sm text-muted-foreground">%</span></>}
      </div>
    </div>
  );
};

interface FallAlertsProps {
  rules: FallRules;
  onSave: (rules: FallRules) => void;
  canAskDesktop: boolean;
  onAskDesktop: () => void;
}

/** The user chooses which falls of their own stocks are worth a message. */
export const FallAlerts = ({ rules, onSave, canAskDesktop, onAskDesktop }: FallAlertsProps) => (
  <Card className="border-border bg-card p-4 md:p-5" role="region" aria-label="My warnings">
    <h3 className="font-bold text-foreground">What should we warn you about?</h3>
    <div className="divide-y divide-border">
      {ROWS.map(([key, title, hint]) => <RuleRow key={key} title={title} hint={hint} value={rules[key]} onChange={(value) => onSave({ ...rules, [key]: value })} />)}
      <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 py-3 text-sm font-medium text-foreground">
        <span>Big news about my companies<span className="block text-xs font-normal text-muted-foreground">Falls, results, orders, dividends, and trouble such as a penalty or a resignation.</span></span>
        <input type="checkbox" checked={rules.news} onChange={(e) => onSave({ ...rules, news: e.target.checked })} className="h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
      </label>
    </div>
    <p className="text-xs text-muted-foreground">You see a message, and the warning stays in the bell at the top. This works only while MarketPulse is open in a tab. Your choice and your prices stay in this browser.</p>
    {canAskDesktop && <Button variant="outline" className="mt-3 h-auto min-h-11 whitespace-normal" onClick={onAskDesktop}><BellRing className="mr-2 h-4 w-4 shrink-0" />Also notify me on this computer</Button>}
  </Card>
);
