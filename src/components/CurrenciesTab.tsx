import { useState } from "react";
import { TrendingUp, TrendingDown, ArrowUpDown } from "lucide-react";
import { Asset } from "@/hooks/useMarketData";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/Sparkline";
import { Input } from "@/components/ui/input";

interface CurrenciesTabProps {
  assets: Asset[];
  onSelect?: (asset: Asset) => void;
}

export const CurrenciesTab = ({ assets, onSelect }: CurrenciesTabProps) => {
  const [convertAmount, setConvertAmount] = useState<number>(1);

  return (
    <div className="space-y-4">
      {/* Converter */}
      <Card className="p-4 bg-card border-border">
        <h3 className="text-sm font-semibold text-foreground mb-3">Currency Converter to INR</h3>
        <div className="flex items-center gap-3">
          <Input
            type="number"
            value={convertAmount}
            onChange={(e) => setConvertAmount(Number(e.target.value) || 1)}
            className="w-32 bg-muted border-border font-mono text-sm"
            min={0}
          />
          <span className="text-xs text-muted-foreground">units → INR value shown below</span>
        </div>
      </Card>

      {/* Currency Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {assets.map((asset) => {
          const isPositive = asset.changePercent >= 0;
          const convertedValue = asset.price * convertAmount;
          return (
            <Card
              key={asset.id}
              onClick={() => onSelect?.(asset)}
              className={`p-4 bg-card border-border cursor-pointer price-card overflow-hidden ${
                asset.flashDirection === "up" ? "flash-positive" : asset.flashDirection === "down" ? "flash-negative" : ""
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{asset.flag}</span>
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{asset.symbol}</p>
                    <h3 className="text-sm font-semibold text-foreground">{asset.name}</h3>
                  </div>
                </div>
                <Sparkline data={asset.sparkline} positive={isPositive} width={64} height={28} />
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xl font-bold font-mono text-foreground">
                    ₹{asset.price.toLocaleString("en-IN", { maximumFractionDigits: 3 })}
                  </p>
                  {convertAmount !== 1 && (
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      {convertAmount} × ₹{asset.price.toFixed(2)} = <span className="text-foreground font-semibold">₹{convertedValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                    </p>
                  )}
                </div>
                <div className={`flex items-center gap-1 text-xs font-mono font-semibold px-2 py-1 rounded-md ${
                  isPositive ? "text-positive bg-positive/10" : "text-negative bg-negative/10"
                }`}>
                  {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%
                </div>
              </div>

              {/* Day High/Low */}
              <div className="mt-3 space-y-0.5">
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>L: ₹{asset.low24h.toLocaleString("en-IN", { maximumFractionDigits: 3 })}</span>
                  <span className="text-[9px] opacity-60">Day</span>
                  <span>H: ₹{asset.high24h.toLocaleString("en-IN", { maximumFractionDigits: 3 })}</span>
                </div>
                <div className="h-1 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-negative via-accent to-positive transition-all duration-500"
                    style={{ width: `${Math.max(2, Math.min(98, asset.high24h !== asset.low24h ? ((asset.price - asset.low24h) / (asset.high24h - asset.low24h)) * 100 : 50))}%` }}
                  />
                </div>
              </div>

              {/* 52-Week High/Low */}
              {asset.week52High !== null && asset.week52Low !== null && asset.week52High !== asset.week52Low && (
                <div className="mt-1.5 space-y-0.5">
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                    <span>L: ₹{asset.week52Low!.toLocaleString("en-IN", { maximumFractionDigits: 3 })}</span>
                    <span className="text-[9px] opacity-60">52W</span>
                    <span>H: ₹{asset.week52High!.toLocaleString("en-IN", { maximumFractionDigits: 3 })}</span>
                  </div>
                  <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-600 via-yellow-500 to-emerald-500 transition-all duration-500"
                      style={{ width: `${Math.max(2, Math.min(98, ((asset.price - asset.week52Low!) / (asset.week52High! - asset.week52Low!)) * 100))}%` }}
                    />
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
