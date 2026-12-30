import { memo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Asset, formatNumber, formatPercent, isUp } from "@/lib/market";

interface MarketTickerProps {
  assets: Asset[];
  /** Companies the user saved. All companies would make the line too long. */
  savedIds: Set<string>;
}

export const MarketTicker = memo(({ assets, savedIds }: MarketTickerProps) => {
  const live = assets.filter((a) => a.status === "live" && a.category !== "funds" && (!["stocks", "us-stocks"].includes(a.category) || savedIds.has(a.id)));
  const duplicated = [...live, ...live];

  return (
    <div className="bg-ticker text-ticker py-1.5 overflow-hidden border-b border-border/30 min-h-7">
      <div className="flex w-max animate-ticker" style={{ animationDuration: `${live.length * 2.5}s` }}>
        {duplicated.map((asset, i) => {
          const Icon = isUp(asset) ? TrendingUp : TrendingDown;
          return (
            <div key={`${asset.id}-${i}`} aria-hidden={i >= live.length} className="flex items-center gap-1.5 px-4 whitespace-nowrap text-xs">
              <span className="text-muted-foreground font-medium">{asset.symbol}</span>
              <span className="font-mono font-semibold text-foreground">{formatNumber(asset.price)}</span>
              {asset.changePercent !== null && (
                <span className={`flex items-center gap-0.5 font-mono ${isUp(asset) ? "text-positive" : "text-negative"}`}>
                  <Icon className="h-3 w-3" />
                  {formatPercent(asset.changePercent)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
MarketTicker.displayName = "MarketTicker";
