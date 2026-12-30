import { TrendingUp, TrendingDown } from "lucide-react";
import { Asset, formatPercent, isUp } from "@/lib/market";

/** Shows the day change, or says clearly when the price is old or missing. */
export const ChangeBadge = ({ asset }: { asset: Asset }) => {
  const base = "flex items-center gap-1 text-xs font-mono font-semibold px-2 py-1 rounded-md";
  if (asset.status === "stale") {
    const time = asset.asOf ? new Date(asset.asOf).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "unknown time";
    return <div className={`${base} text-accent bg-accent/10`} title={`Last known price: ${time}`}>Old price</div>;
  }
  if (asset.price === null || asset.changePercent === null) {
    const text = asset.status === "loading" ? "Loading" : asset.price === null ? "Unavailable" : "No change data";
    return <div className={`${base} text-muted-foreground bg-muted`}>{text}</div>;
  }
  if (asset.changePercent === 0) return <div className={`${base} text-muted-foreground bg-muted`}>{formatPercent(0)}</div>;
  const up = isUp(asset);
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <div className={`${base} ${up ? "text-positive bg-positive/10" : "text-negative bg-negative/10"}`}>
      <Icon className="h-3 w-3" />
      {formatPercent(asset.changePercent)}
    </div>
  );
};
