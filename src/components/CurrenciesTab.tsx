import { useState } from "react";
import { Asset, flashClass, formatNumber, isUp } from "@/lib/market";
import { Flag } from "@/components/Flag";
import { ChangeBadge } from "@/components/ChangeBadge";
import { AssetRanges } from "@/components/RangeBar";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/Sparkline";
import { Input } from "@/components/ui/input";

interface CurrenciesTabProps {
  assets: Asset[];
  onSelect?: (asset: Asset) => void;
}

export const CurrenciesTab = ({ assets, onSelect }: CurrenciesTabProps) => {
  const [convertAmount, setConvertAmount] = useState("1");
  const amount = Math.max(0, Number(convertAmount) || 0);

  return (
    <div className="space-y-4">
      {/* Converter */}
      <Card className="p-4 bg-card border-border">
        <h3 className="text-sm font-semibold text-foreground mb-3">Currency Converter to INR</h3>
        <div className="flex items-center gap-3">
          <Input
            type="number"
            inputMode="decimal"
            aria-label="Amount to convert"
            value={convertAmount}
            onChange={(e) => setConvertAmount(e.target.value)}
            className="w-32 bg-muted border-border font-mono"
            min={0}
          />
          <span className="text-xs text-muted-foreground">units → INR value shown below</span>
        </div>
      </Card>

      {/* Currency Cards */}
      <div className="grid grid-cols-1 min-[430px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
        {assets.map((asset) => {
          const convertedValue = asset.price === null ? null : asset.price * amount;
          return (
            <Card
              key={asset.id}
              className={`relative p-4 bg-card border-border cursor-pointer price-card overflow-hidden ${flashClass(asset)}`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Flag code={asset.flag} className="h-7" />
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{asset.symbol}</p>
                    <h3 className="text-sm font-semibold text-foreground">
                      <button onClick={() => onSelect?.(asset)} className="text-left after:absolute after:inset-0 after:content-['']">{asset.name}</button>
                    </h3>
                  </div>
                </div>
                <Sparkline data={asset.sparkline} positive={isUp(asset)} width={64} height={28} />
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xl font-bold font-mono text-foreground">
                    {asset.price === null ? "—" : `₹${formatNumber(asset.price)}`}
                  </p>
                  {amount !== 1 && convertedValue !== null && (
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      {formatNumber(amount)} × ₹{formatNumber(asset.price)} = <span className="text-foreground font-semibold">₹{formatNumber(convertedValue)}</span>
                    </p>
                  )}
                </div>
                <ChangeBadge asset={asset} />
              </div>

              <AssetRanges asset={asset} />
            </Card>
          );
        })}
      </div>
    </div>
  );
};
