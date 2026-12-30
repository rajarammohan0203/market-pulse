import { useState } from "react";
import { CalculatorCard, NumberField, Result, rupees, toAmount } from "@/components/CalculatorCard";
import { goldBill } from "@/lib/calculators";

interface GoldCalculatorProps {
  price22K: number | null;
  price24K: number | null;
}

export const GoldCalculator = ({ price22K, price24K }: GoldCalculatorProps) => {
  const [purity, setPurity] = useState<"22K" | "24K">("22K");
  const [grams, setGrams] = useState("10");
  const [making, setMaking] = useState("10");
  const [gst, setGst] = useState("3");
  const price = purity === "22K" ? price22K : price24K;
  const bill = price === null ? null : goldBill(price, toAmount(grams), toAmount(making), toAmount(gst));

  return (
    <CalculatorCard title="Gold jewellery bill" hint="See what a shop may charge, before you go.">
      <div className="flex rounded-lg overflow-hidden border border-border">
        {(["22K", "24K"] as const).map((k) => (
          <button
            key={k}
            aria-pressed={purity === k}
            onClick={() => setPurity(k)}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${purity === k ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`}
          >
            {k}
          </button>
        ))}
      </div>
      <NumberField label="Weight (grams)" value={grams} onChange={setGrams} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Making charge (%)" value={making} onChange={setMaking} />
        <NumberField label="GST (%)" value={gst} onChange={setGst} />
      </div>
      {bill ? (
        <Result
          rows={[[`Gold at ${rupees(price!)} per gram`, rupees(bill.gold)], ["Making charge", rupees(bill.making)], ["GST", rupees(bill.gst)]]}
          total={["Total", rupees(bill.total)]}
        />
      ) : <p className="text-sm text-muted-foreground">The gold price is not available right now.</p>}
    </CalculatorCard>
  );
};
