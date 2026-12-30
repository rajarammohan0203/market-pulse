import { Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NumberField, rupees, toAmount } from "@/components/CalculatorCard";
import { LOANS_KEY, LOAN_KINDS, Loan, LoanKind, MAX_LOANS, MAX_MONEY, MAX_RATE, emiLevel, inOrder, inYears, isGrowing, kindName, payOff, readLoans } from "@/lib/loans";
import { Section } from "@/lib/nav";
import { saveList } from "@/lib/storage";

interface Row { id: string; kind: LoanKind; balance: string; rate: string; emi: string }

const text = (n: number) => (n ? String(n) : "");
// "No interest" (0%) and "not typed yet" are different things, so the second one is saved too.
type SavedLoan = Loan & { hasNoRate?: boolean };
const readRows = (): Row[] => readLoans<SavedLoan>().map((l) => ({ id: l.id, kind: l.kind, balance: text(l.balance), rate: l.hasNoRate ? "" : String(l.rate), emi: text(l.emi) }));
const toLoan = (row: Row): Loan => ({ id: row.id, kind: row.kind, balance: Math.min(toAmount(row.balance), MAX_MONEY), rate: Math.min(toAmount(row.rate), MAX_RATE), emi: Math.min(toAmount(row.emi), MAX_MONEY) });
const EXAMPLE: Row[] = [
  { id: "a", kind: "home", balance: "3000000", rate: "8.5", emi: "30000" },
  { id: "b", kind: "car", balance: "400000", rate: "10", emi: "13000" },
  { id: "c", kind: "card", balance: "80000", rate: "42", emi: "5000" },
];

const LoanRow = ({ row, number, onChange, onRemove }: { row: Row; number: number; onChange: (row: Row) => void; onRemove: () => void }) => {
  const id = useId();
  const loan = toLoan(row);
  const missing = !loan.balance || !loan.emi || !row.rate;
  return (
    <li>
      <Card role="group" aria-label={`Loan ${number}`} className="space-y-3 border-border bg-card p-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="text-xs text-muted-foreground">Kind</label>
            <select id={id} value={row.kind} onChange={(e) => onChange({ ...row, kind: e.target.value as LoanKind })} className="mt-1 h-11 w-full rounded-md border border-border bg-muted px-2 text-base text-foreground sm:text-sm">
              {LOAN_KINDS.map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
            </select>
          </div>
          <Button variant="ghost" onClick={onRemove} aria-label={`Delete loan ${number}`} className="h-11 w-11 shrink-0 p-0 text-muted-foreground"><Trash2 className="h-4 w-4" /></Button>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-3">
          <NumberField label="Still to pay (₹)" value={row.balance} onChange={(balance) => onChange({ ...row, balance })} />
          <NumberField label="Interest a year (%)" value={row.rate} onChange={(rate) => onChange({ ...row, rate })} />
          <NumberField label={row.kind === "card" ? "Paid a month (₹)" : "EMI a month (₹)"} value={row.emi} onChange={(emi) => onChange({ ...row, emi })} />
        </div>
        {toAmount(row.rate) > MAX_RATE && <p className="text-xs text-accent">We count with {MAX_RATE}% at most.</p>}
        {missing ? (
          <p className="text-xs text-muted-foreground">{row.kind === "card" ? "Card interest is often 36% to 45% a year. It is on your card bill." : "You find these numbers in your bank app or loan paper."}</p>
        ) : isGrowing(loan) && (
          <p className="text-sm text-negative">The interest alone is {rupees((loan.balance * loan.rate) / 1200)} a month, so this loan never ends. Pay more than that.</p>
        )}
      </Card>
    </li>
  );
};

/** All loans together: how heavy they are, which one to pay first, and what a little extra money changes. */
export const LoansPage = ({ onOpen }: { onOpen: (section: Section, part?: string) => void }) => {
  const [rows, setRows] = useState<Row[]>(readRows);
  const [income, setIncome] = useState("");
  const [extra, setExtra] = useState("5000");
  const [isExample, setIsExample] = useState(false);

  useEffect(() => { if (!isExample) saveList(LOANS_KEY, rows.map((row): SavedLoan => ({ ...toLoan(row), hasNoRate: row.rate === "" }))); }, [rows, isExample]);

  const change = (next: Row[]) => { setRows(next); setIsExample(false); };
  const add = () => change([...(isExample ? [] : rows), { id: `${Date.now()}-${rows.length}`, kind: "home", balance: "", rate: "", emi: "" }]);

  // A rate of 0 is possible ("no cost EMI"), but it must be typed.
  const loans = rows.filter((row) => row.rate !== "").map(toLoan).filter((loan) => loan.balance > 0 && loan.emi > 0);
  const total = loans.reduce((sum, loan) => sum + loan.balance, 0);
  const emis = loans.reduce((sum, loan) => sum + loan.emi, 0);
  const more = Math.min(toAmount(extra), MAX_MONEY);
  const now = payOff(loans);
  const plan = payOff(loans, more, true);
  const order = inOrder(loans);
  const pay = toAmount(income);
  const share = pay ? (emis / pay) * 100 : null;
  const level = share === null ? null : emiLevel(share);
  const saved = now.months !== null && plan.months !== null ? now.interest - plan.interest : null;

  return (
    <>
      <div>
        <h2 className="text-lg font-bold text-foreground">Loan Planner</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">Home loan, car loan, credit card and other EMIs together: which one to pay first, and when you are free. Your numbers are saved only in this browser and are never sent.</p>
      </div>

      {rows.length === 0 ? (
        <Card className="flex flex-col items-start gap-3 border-border bg-card p-5">
          <p className="text-sm text-foreground">Add every loan that you pay each month.</p>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" onClick={add}><Plus className="mr-2 h-4 w-4" />Add a loan</Button>
            <Button variant="outline" className="h-11" onClick={() => { setRows(EXAMPLE); setIsExample(true); }}>Show an example</Button>
          </div>
        </Card>
      ) : (
        <>
          {isExample && <p className="text-sm text-accent">These are example numbers, and they are not saved. <button onClick={() => change([])} className="underline underline-offset-2">Remove the example</button></p>}
          <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {rows.map((row, i) => <LoanRow key={row.id} row={row} number={i + 1} onChange={(next) => change(rows.map((r) => (r.id === row.id ? next : r)))} onRemove={() => change(rows.filter((r) => r.id !== row.id))} />)}
          </ol>
          {rows.length < MAX_LOANS && <Button variant="outline" className="h-11" onClick={add}><Plus className="mr-2 h-4 w-4" />Add a loan</Button>}
          <Card className="grid grid-cols-1 gap-3 border-border bg-card p-4 sm:grid-cols-2">
            <NumberField label="Take-home pay a month (₹), if you want" value={income} onChange={setIncome} />
            <NumberField label="Extra you can pay each month (₹)" value={extra} onChange={setExtra} />
          </Card>
        </>
      )}

      {loans.length > 0 && (
        <>
          <Card role="region" aria-label="Result" aria-live="polite" className="space-y-4 border-primary/40 bg-card p-4">
            <dl className="grid grid-cols-1 gap-4 min-[430px]:grid-cols-3">
              <div><dt className="text-xs text-muted-foreground">Still to pay</dt><dd className="font-mono text-lg font-bold text-foreground">{rupees(total)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">EMIs a month</dt><dd className="font-mono text-lg font-bold text-foreground">{rupees(emis)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Free of loans in</dt><dd className="text-lg font-bold text-foreground">{now.months === null ? "Never, like this" : inYears(now.months)}</dd></div>
            </dl>
            {share !== null && (
              <p className="text-sm text-foreground">
                <strong className={level === "heavy" ? "text-negative" : level === "ok" ? "text-accent" : "text-positive"}>{share.toFixed(0)}% of your pay</strong> goes to loans.{" "}
                {level === "heavy" ? "That is a lot. Above about 40%, one bad month can become a problem. Do not take a new loan now." : level === "ok" ? "That is common, but keep it below 40%." : "That is light."}
              </p>
            )}
            {plan.months !== null && (
              <p className="border-t border-border pt-3 text-sm text-foreground">
                With the plan below{more > 0 ? ` and ${rupees(more)} extra a month` : ""} you are free in <strong>{inYears(plan.months)}</strong>
                {saved !== null && saved >= 1 ? <> and pay <strong className="font-mono text-positive">{rupees(saved)}</strong> less interest.</> : "."}
              </p>
            )}
            {plan.months === null && <p className="border-t border-border pt-3 text-sm text-negative">Even with the plan, the loans do not end within 50 years. Pay more each month, or ask your bank for a lower rate.</p>}
          </Card>

          <section aria-label="Pay in this order" className="space-y-3">
            <div>
              <h3 className="font-bold text-foreground">Pay in this order</h3>
              <p className="text-sm text-muted-foreground">Pay the EMI of every loan as always. Put all extra money into number 1. When it is finished, use its EMI for number 2.</p>
            </div>
            <ol className="overflow-hidden rounded-lg border border-border bg-card divide-y divide-border">
              {order.map((loan, i) => {
                const end = plan.ends.get(loan.id);
                return (
                  <li key={loan.id} className="flex items-center gap-3 p-4">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">{kindName(loan.kind)}</span><span className="block text-xs text-muted-foreground">{loan.rate}% interest, {rupees(loan.balance)} to pay</span></span>
                    <span className="shrink-0 text-right text-sm text-foreground">{end ? <><span className="block text-xs text-muted-foreground">finished in</span>{inYears(end)}</> : "—"}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}

      <Card className="border-border bg-card p-4">
        <h3 className="mb-2 font-bold text-foreground">Good to know</h3>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Always pay the full card bill. If you pay only the minimum, you pay interest on the rest and usually on every new purchase too.</li>
          <li>Keep emergency savings of at least 1 month before you pay extra, or the next problem goes on the card again.</li>
          <li>Paying back a loan of 12% is like earning 12% without risk. So pay costly loans before you invest more.</li>
          <li>A home loan is usually the cheapest loan. Then it can make sense to pay the normal EMI and invest the extra money for the long term.</li>
          <li>Ask your bank if early payment costs a fee. Home loans with a changing (floating) rate usually have none.</li>
          <li>Never miss an EMI. It costs a fee and hurts your credit score. If money is short, talk to the bank before the date.</li>
        </ul>
        <button onClick={() => onOpen("check")} className="mt-2 min-h-11 text-sm font-medium text-primary hover:underline">Check your whole money health</button>
      </Card>
      <p className="text-xs text-muted-foreground">We count that the interest rate and the EMI stay the same, and that a card is not used for new purchases. Your bank's numbers can be a little different.</p>
    </>
  );
};
