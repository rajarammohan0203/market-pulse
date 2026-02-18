import { TrendingUp, TrendingDown, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/Sparkline";
import { Asset } from "@/hooks/useMarketData";

interface AssetCardProps {
  asset: Asset;
  onClick?: () => void;
  isStarred?: boolean;
  onToggleStar?: () => void;
}

export const AssetCard = ({ asset, onClick, isStarred, onToggleStar }: AssetCardProps) => {
  const isPositive = asset.changePercent >= 0;
  const highLowPercent = asset.high24h !== asset.low24h
    ? ((asset.price - asset.low24h) / (asset.high24h - asset.low24h)) * 100
    : 50;

  // 52-week position
  const has52Week = asset.week52High !== null && asset.week52Low !== null && asset.week52High !== asset.week52Low;
  const week52Percent = has52Week
    ? ((asset.price - asset.week52Low!) / (asset.week52High! - asset.week52Low!)) * 100
    : null;

  return (
    <Card
      onClick={onClick}
      className={`price-card p-4 bg-card border-border cursor-pointer relative overflow-hidden ${
        asset.flashDirection === "up" ? "flash-positive" : asset.flashDirection === "down" ? "flash-negative" : ""
      }`}
    >
      {/* Star button */}
      {onToggleStar && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleStar(); }}
          className="absolute top-2 right-2 p-1 z-10"
        >
          <Star className={`h-4 w-4 transition-colors ${isStarred ? "text-accent fill-accent" : "text-muted-foreground hover:text-accent"}`} />
        </button>
      )}

      <div className="flex items-start justify-between mb-3 pr-6">
        <div className="flex items-center gap-2">
          {asset.flag && <span className="text-lg">{asset.flag}</span>}
          <div>
            <p className="text-xs text-muted-foreground font-medium tracking-wider uppercase">{asset.symbol}</p>
            <h3 className="text-sm font-semibold text-foreground mt-0.5">{asset.name}</h3>
          </div>
        </div>
        <Sparkline data={asset.sparkline} positive={isPositive} width={64} height={28} />
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p className="text-xl font-bold font-mono text-foreground">
            {asset.unit.startsWith("₹")
              ? `₹${asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
              : asset.unit.startsWith("$")
              ? `$${asset.price.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
              : asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-muted-foreground">{asset.unit}</span>
        </div>

        <div className={`flex items-center gap-1 text-xs font-mono font-semibold px-2 py-1 rounded-md ${
          isPositive
            ? "text-positive bg-positive/10"
            : "text-negative bg-negative/10"
        }`}>
          {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%
        </div>
      </div>

      {/* Day High/Low bar */}
      <div className="mt-3 space-y-0.5">
        <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
          <span>L: {asset.low24h.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
          <span className="text-[9px] opacity-60">Day</span>
          <span>H: {asset.high24h.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
        </div>
        <div className="h-1 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-negative via-accent to-positive transition-all duration-500"
            style={{ width: `${Math.max(2, Math.min(98, highLowPercent))}%` }}
          />
        </div>
      </div>

      {/* 52-Week High/Low bar */}
      {has52Week && (
        <div className="mt-1.5 space-y-0.5">
          <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
            <span>L: {asset.week52Low!.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
            <span className="text-[9px] opacity-60">52W</span>
            <span>H: {asset.week52High!.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
          </div>
          <div className="h-1 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-600 via-yellow-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${Math.max(2, Math.min(98, week52Percent!))}%` }}
            />
          </div>
        </div>
      )}
    </Card>
  );
};
