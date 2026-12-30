import { useState } from "react";
import { Star, Bell, BellOff, Trash2, Plus } from "lucide-react";
import { Asset, flashClass, formatNumber, formatPrice, isTriggered } from "@/lib/market";
import { Flag } from "@/components/Flag";
import { ChangeBadge } from "@/components/ChangeBadge";
import { PriceAlert } from "@/hooks/useWatchlist";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface WatchlistPanelProps {
  assets: Asset[];
  watchlist: Set<string>;
  toggleWatchlist: (id: string) => void;
  isInWatchlist: (id: string) => boolean;
  alerts: PriceAlert[];
  addAlert: (alert: Omit<PriceAlert, "id" | "createdAt" | "active">) => void;
  removeAlert: (id: string) => void;
  onSelect?: (asset: Asset) => void;
}

export const WatchlistPanel = ({
  assets,
  watchlist,
  toggleWatchlist,
  isInWatchlist,
  alerts,
  addAlert,
  removeAlert,
  onSelect,
}: WatchlistPanelProps) => {
  const [alertAssetId, setAlertAssetId] = useState("");
  const [alertPrice, setAlertPrice] = useState("");
  const [alertDirection, setAlertDirection] = useState<"above" | "below">("above");
  const [showAlertDialog, setShowAlertDialog] = useState(false);

  const watchlistAssets = assets.filter((a) => isInWatchlist(a.id));

  const handleAddAlert = () => {
    if (!alertAssetId || !alertPrice) return;
    const asset = assets.find((a) => a.id === alertAssetId);
    if (!asset) return;
    addAlert({
      assetId: alertAssetId,
      assetName: asset.name,
      targetPrice: Number(alertPrice),
      direction: alertDirection,
    });
    setAlertPrice("");
    setAlertAssetId("");
    setShowAlertDialog(false);
  };

  return (
    <div className="space-y-5">
      {/* Watchlist */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Star className="h-5 w-5 text-accent fill-accent" />
            Watchlist
          </h2>
          <span className="text-xs text-muted-foreground">{watchlistAssets.length} items</span>
        </div>

        {watchlistAssets.length === 0 ? (
          <Card className="p-6 bg-card border-border text-center">
            <Star className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No assets in watchlist</p>
            <p className="text-xs text-muted-foreground mt-1">Tap the ★ icon on any asset to add it</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {watchlistAssets.map((asset) => (
                <Card
                  key={asset.id}
                  className={`p-3 bg-card border-border cursor-pointer price-card relative ${flashClass(asset)}`}
                >
                  <button
                    onClick={() => toggleWatchlist(asset.id)}
                    aria-label={`Remove ${asset.name} from watchlist`}
                    className="absolute top-0 right-0 z-10 p-3"
                  >
                    <Star className="h-4 w-4 text-accent fill-accent" />
                  </button>
                  <div className="flex items-center gap-2 mb-2">
                    <Flag code={asset.flag} />
                    <div>
                      <p className="text-xs text-muted-foreground">{asset.symbol}</p>
                      <button onClick={() => onSelect?.(asset)} className="text-left text-sm font-semibold text-foreground after:absolute after:inset-0 after:content-['']">{asset.name}</button>
                    </div>
                  </div>
                  <div className="flex items-end justify-between">
                    <p className="text-lg font-bold font-mono text-foreground">
                      {formatPrice(asset.price, asset.unit)}
                    </p>
                    <ChangeBadge asset={asset} />
                  </div>
                </Card>
            ))}
          </div>
        )}
      </div>

      {/* Alerts */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            Price Alerts
          </h2>
          <Dialog open={showAlertDialog} onOpenChange={setShowAlertDialog}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="text-xs gap-1">
                <Plus className="h-3 w-3" /> New Alert
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border w-[calc(100%-2rem)] rounded-lg">
              <DialogHeader>
                <DialogTitle>Create Price Alert</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-2">
                <Select value={alertAssetId} onValueChange={setAlertAssetId}>
                  <SelectTrigger className="bg-muted border-border">
                    <SelectValue placeholder="Select asset" />
                  </SelectTrigger>
                  <SelectContent>
                    {assets.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} ({a.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={alertDirection} onValueChange={(v) => setAlertDirection(v as "above" | "below")}>
                  <SelectTrigger className="bg-muted border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="above">Price goes above</SelectItem>
                    <SelectItem value="below">Price goes below</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  inputMode="decimal"
                  aria-label="Target price"
                  value={alertPrice}
                  onChange={(e) => setAlertPrice(e.target.value)}
                  placeholder="Target price"
                  className="bg-muted border-border font-mono"
                />
                <Button onClick={handleAddAlert} className="w-full">
                  Create Alert
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {alerts.length === 0 ? (
          <Card className="p-6 bg-card border-border text-center">
            <BellOff className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No price alerts set</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {alerts.map((alert) => {
              const asset = assets.find((a) => a.id === alert.assetId);
              const triggered = isTriggered(alert, asset?.price);

              return (
                <Card
                  key={alert.id}
                  className={`p-3 bg-card border-border flex items-center justify-between ${
                    triggered ? "border-primary/50 bg-primary/5" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Bell className={`h-4 w-4 ${triggered ? "text-primary" : "text-muted-foreground"}`} />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{alert.assetName}</p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {alert.direction === "above" ? "↑ Above" : "↓ Below"} {formatNumber(alert.targetPrice)}
                        {asset && <span className="ml-2">Current: {formatNumber(asset.price)}</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {triggered && (
                      <span className="text-xs text-primary font-semibold px-2 py-0.5 rounded bg-primary/10">TRIGGERED</span>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete alert for ${alert.assetName}`}
                      onClick={() => removeAlert(alert.id)}
                      className="h-10 w-10 p-0 text-muted-foreground hover:text-negative"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
