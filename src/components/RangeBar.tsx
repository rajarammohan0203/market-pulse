import { formatNumber, formatPrice } from "@/lib/market";

interface RangeBarProps {
  label: string;
  price: number | null;
  low: number | null;
  high: number | null;
  gradient: string;
  title?: string;
  unit?: string;
}

/** Low-to-high bar. Draws nothing when we do not have a real range. */
export const RangeBar = ({ label, price, low, high, gradient, title, unit }: RangeBarProps) => {
  if (price === null || low === null || high === null || high <= low) return null;
  // Won prices use the same commas as the big price on the card.
  const show = (value: number) => (unit === "₩" ? formatPrice(value, unit) : formatNumber(value));
  const position = ((price - low) / (high - low)) * 100;
  return (
    <div className="mt-1.5 space-y-0.5" title={title}>
      <div className="flex justify-between text-[11px] text-muted-foreground font-mono">
        <span>L: {show(low)}</span>
        <span className="text-[9px] opacity-60">{label}</span>
        <span>H: {show(high)}</span>
      </div>
      <div className="h-1 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-all duration-500`}
          style={{ width: `${Math.max(2, Math.min(98, position))}%` }}
        />
      </div>
    </div>
  );
};

type Ranges = { price: number | null; low24h: number | null; high24h: number | null; week52Low: number | null; week52High: number | null; week52Estimated: boolean; unit?: string };

export const AssetRanges = ({ asset }: { asset: Ranges }) => (
  <div className="mt-3">
    <RangeBar unit={asset.unit} label="Day" price={asset.price} low={asset.low24h} high={asset.high24h} gradient="from-negative via-accent to-positive" />
    <RangeBar
      unit={asset.unit}
      label={asset.week52Estimated ? "52W est." : "52W"}
      title={asset.week52Estimated ? "Estimate, based on world prices and the dollar rate" : undefined}
      price={asset.price}
      low={asset.week52Low}
      high={asset.week52High}
      gradient="from-orange-600 via-yellow-500 to-emerald-500"
    />
  </div>
);
