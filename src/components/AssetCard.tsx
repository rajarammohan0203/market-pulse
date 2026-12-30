import { memo } from "react";
import { Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/Sparkline";
import { Flag } from "@/components/Flag";
import { ChangeBadge } from "@/components/ChangeBadge";
import { AssetRanges } from "@/components/RangeBar";
import { Asset, flashClass, formatPrice, isUp } from "@/lib/market";

interface AssetCardProps {
  asset: Asset;
  onSelect: (asset: Asset) => void;
  isStarred: boolean;
  onToggleStar: (id: string) => void;
}

// memo: a card redraws only when its own price changes.
export const AssetCard = memo(({ asset, onSelect, isStarred, onToggleStar }: AssetCardProps) => (
  <Card
    title={asset.source ? `Source: ${asset.source}` : undefined}
    className={`price-card p-4 bg-card border-border cursor-pointer relative overflow-hidden ${flashClass(asset)}`}
  >
    <button
      onClick={() => onToggleStar(asset.id)}
      aria-label={isStarred ? `Remove ${asset.name} from watchlist` : `Add ${asset.name} to watchlist`}
      className="absolute top-0 right-0 p-3 z-10"
    >
      <Star className={`h-4 w-4 transition-colors ${isStarred ? "text-accent fill-accent" : "text-muted-foreground hover:text-accent"}`} />
    </button>

    <div className="flex items-start justify-between mb-3 pr-6">
      <div className="flex min-w-0 items-center gap-2">
        <Flag code={asset.flag} />
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground font-medium tracking-wider uppercase">{asset.symbol}</p>
          <h3 className="text-sm font-semibold text-foreground mt-0.5">
            {/* The button covers the whole card, so touch, mouse and keyboard all work. */}
            <button onClick={() => onSelect(asset)} className="text-left after:absolute after:inset-0 after:content-['']">{asset.name}</button>
          </h3>
        </div>
      </div>
      <Sparkline data={asset.sparkline} positive={isUp(asset)} width={64} height={28} />
    </div>

    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="text-xl font-bold font-mono text-foreground">{formatPrice(asset.price, asset.unit)}</p>
        {asset.unit.length > 1 && <span className="text-[11px] text-muted-foreground">{asset.unit}</span>}
      </div>
      <ChangeBadge asset={asset} />
    </div>

    <AssetRanges asset={asset} />
  </Card>
));
AssetCard.displayName = "AssetCard";
