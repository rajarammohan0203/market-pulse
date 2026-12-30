import { Pencil, Plus, Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MainChart } from "@/components/MainChart";
import { Asset, formatPrice } from "@/lib/market";
import { aboutAsset } from "@/lib/learn";

interface AssetDialogProps {
  asset: Asset | null;
  onClose: () => void;
  isStarred: boolean;
  onToggleStar: (id: string) => void;
  isMine: boolean;
  /** Rupees for one dollar or one won, for prices that are not in rupees. */
  rate: number | null;
  onEditMine: (id: string) => void;
}

/** Everything about one price. Full screen on phones, a window on larger screens. */
export const AssetDialog = ({ asset, onClose, isStarred, onToggleStar, isMine, onEditMine, rate }: AssetDialogProps) => (
  <Dialog open={asset !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="block h-[100dvh] max-h-[100dvh] max-w-none overflow-y-auto overscroll-contain rounded-none border-border bg-card p-0 sm:h-auto sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-lg">
      {asset && (
        <>
          <DialogTitle className="sr-only">{asset.name}</DialogTitle>
          <DialogDescription className="sr-only">Price, chart and explanation</DialogDescription>
          <MainChart key={asset.id} asset={asset} />
          <div className="space-y-4 px-4 pb-8 md:px-6">
            {(asset.unit === "$" || asset.unit === "₩") && asset.price !== null && rate !== null && (
              <p className="text-sm text-muted-foreground">
                In rupees: about <span className="font-mono font-semibold text-foreground">₹{Math.round(asset.price * rate).toLocaleString("en-IN")}</span> (1 {asset.unit === "$" ? "dollar" : "won"} = {formatPrice(rate, "₹")})
              </p>
            )}
            {aboutAsset(asset) && (
              <div className="rounded-lg bg-muted/50 p-4">
                <h4 className="text-sm font-semibold text-foreground">What is this?</h4>
                <p className="mt-1 text-sm text-muted-foreground">{aboutAsset(asset)}</p>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {asset.source && <>Source: {asset.source}<br /></>}
                {asset.asOf && <>Price from: {new Date(asset.asOf).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</>}
              </p>
              <div className="flex flex-wrap gap-3">
              {(asset.category === "stocks" || asset.category === "us-stocks") && (
                <Button onClick={() => onEditMine(asset.id)}>
                  {isMine ? <Pencil className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                  {isMine ? "Edit my shares" : "Add to My stocks"}
                </Button>
              )}
              <Button variant="outline" onClick={() => onToggleStar(asset.id)}>
                <Star className={`mr-2 h-4 w-4 ${isStarred ? "fill-accent text-accent" : ""}`} />
                {isStarred ? "In your watchlist" : "Add to watchlist"}
              </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </DialogContent>
  </Dialog>
);
