import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NumberField, toAmount } from "@/components/CalculatorCard";
import { Choice } from "@/components/Choice";
import { SearchFilter } from "@/components/SearchFilter";
import { FundSearch } from "@/components/FundSearch";
import { StockSearch } from "@/components/StockSearch";
import { Asset, formatPercent, formatPrice } from "@/lib/market";
import { Holding, StockMarket, isFund, valueOf } from "@/lib/stocks";

export type AddKind = StockMarket | "MF";

interface HoldingDialogProps {
  /** Null: first search for a company. */
  asset: Asset | null;
  holding?: Holding;
  /** Which search is open first. */
  startWith?: AddKind;
  onPick: (id: string) => void;
  onSave: (holding: Holding) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

const HoldingForm = ({ asset, holding, onSave, onRemove, onClose }: HoldingDialogProps & { asset: Asset }) => {
  const [quantity, setQuantity] = useState(holding?.quantity ? String(holding.quantity) : "");
  const [buyPrice, setBuyPrice] = useState(holding?.buyPrice ? String(holding.buyPrice) : "");
  const next = { id: asset.id, quantity: toAmount(quantity), buyPrice: toAmount(buyPrice) };
  const isHalfFilled = Boolean(next.quantity) !== Boolean(next.buyPrice);
  const result = valueOf(next, asset.price);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (isHalfFilled || asset.price === null) return;
    onSave(next);
    toast(`${asset.name} is saved in My stocks`);
    onClose();
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {asset.symbol} · Price now:{" "}
        <span className="font-mono font-semibold text-foreground">
          {asset.status === "loading" ? "loading…" : asset.price === null ? "not available" : formatPrice(asset.price, asset.unit)}
        </span>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label={isFund(asset.id) ? "Units you have" : "Shares you bought"} value={quantity} onChange={setQuantity} />
        <NumberField label={`${isFund(asset.id) ? "Average NAV you paid" : "Price for one share"} (${asset.unit})`} value={buyPrice} onChange={setBuyPrice} />
      </div>
      <p className="text-xs text-muted-foreground">
        {isHalfFilled
          ? <span className="text-accent">Please fill both boxes, or leave both empty.</span>
          : "Not bought yet? Leave both empty to only follow the price. Bought more than once? Use your average price."}
      </p>
      {result && (
        <p className="rounded-lg bg-muted/50 p-3 text-sm text-foreground">
          {result.profit < 0 ? "Loss" : "Profit"} now:{" "}
          <span className={`font-mono font-bold ${result.profit < 0 ? "text-negative" : "text-positive"}`}>
            {formatPrice(Math.abs(result.profit), asset.unit)} ({formatPercent(result.percent)})
          </span>
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" className="flex-1" disabled={isHalfFilled || asset.price === null}>{holding ? "Save" : "Add to My stocks"}</Button>
        {holding && <Button type="button" variant="outline" onClick={() => { onRemove(asset.id); onClose(); }}>Remove</Button>}
      </div>
    </form>
  );
};

/** Add a company: search, then (if you want) say how many shares you bought and at what price. */
export const HoldingDialog = (props: HoldingDialogProps) => {
  const { asset, holding, onPick, onClose } = props;
  const [query, setQuery] = useState("");
  const [market, setMarket] = useState<AddKind>(props.startWith ?? "IN");
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="block max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-lg border-border bg-card p-4 md:p-6">
        <div className="space-y-4">
        <DialogTitle className="pr-10">{asset ? asset.name : "Add a stock or fund"}</DialogTitle>
        <DialogDescription className="text-xs">This is saved only in this browser. The app cannot buy or sell shares.</DialogDescription>
        {asset ? <HoldingForm key={asset.id} {...props} asset={asset} holding={holding} /> : (
          <>
            <Choice<AddKind> label="What to add" options={[["IN", "India"], ["US", "US"], ["MF", "Mutual fund"]]} selected={market} onSelect={setMarket} />
            <SearchFilter value={query} onChange={setQuery} placeholder={market === "MF" ? "Fund name, such as Parag Parikh" : `Company name, such as ${market === "US" ? "Apple" : "Natco"}`} />
            {market === "MF" ? <FundSearch query={query} onPick={(fund) => onPick(`${fund.code}.MF`)} /> : <StockSearch query={query} onPick={onPick} market={market} />}
          </>
        )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
