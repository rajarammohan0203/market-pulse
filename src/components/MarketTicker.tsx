import { TrendingUp, TrendingDown } from "lucide-react";
import { Asset } from "@/hooks/useMarketData";

interface MarketTickerProps {
  assets: Asset[];
}

export const MarketTicker = ({ assets }: MarketTickerProps) => {
  const duplicated = [...assets, ...assets];

  return (
    <div className="bg-ticker text-ticker py-1.5 overflow-hidden border-b border-border/30">
      <div className="flex animate-ticker">
        {duplicated.map((asset, i) => (
          <div key={`${asset.id}-${i}`} className="flex items-center gap-1.5 px-4 whitespace-nowrap text-xs">
            <span className="text-muted-foreground font-medium">{asset.symbol}</span>
            <span className="font-mono font-semibold text-foreground">
              {asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </span>
            <span className={`flex items-center gap-0.5 font-mono ${
              asset.changePercent >= 0 ? "text-positive" : "text-negative"
            }`}>
              {asset.changePercent >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {asset.changePercent >= 0 ? "+" : ""}{asset.changePercent.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
