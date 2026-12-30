import { ReactNode, useId } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const rupees = (value: number) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

/** Text box to number: empty or negative counts as 0. */
export const toAmount = (text: string) => {
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export const CalculatorCard = ({ title, hint, children }: { title: string; hint: string; children: ReactNode }) => (
  <Card className="bg-card border-border p-4 md:p-5 space-y-4">
    <div>
      <h3 className="font-bold text-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
    {children}
  </Card>
);

export const NumberField = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <Input id={id} type="number" inputMode="decimal" min={0} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 bg-muted border-border font-mono" />
    </div>
  );
};

export const Result = ({ rows, total }: { rows: [string, string][]; total: [string, string] }) => (
  <dl className="overflow-x-auto rounded-lg bg-primary/10 p-3 space-y-1.5 text-sm">
    {rows.map(([name, value]) => (
      <div key={name} className="flex justify-between gap-3 text-muted-foreground"><dt>{name}</dt><dd className="font-mono">{value}</dd></div>
    ))}
    <div className="flex justify-between gap-3 border-t border-primary/20 pt-2 font-bold text-primary"><dt>{total[0]}</dt><dd className="font-mono">{total[1]}</dd></div>
  </dl>
);
