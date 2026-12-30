import { ChangeEvent, useState } from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/Choice";
import { BrokerFile, IsinList, addTogether, findHoldings } from "@/lib/broker";
import { formatNumber, formatPrice } from "@/lib/market";
import { SheetError, readSheets } from "@/lib/sheet";
import { Holding, isFund } from "@/lib/stocks";

interface ImportDialogProps {
  holdings: Holding[];
  onSave: (holding: Holding) => void;
  onClose: () => void;
}

const STEPS: [name: string, text: string][] = [
  ["Zerodha", "Open console.zerodha.com and log in there. Portfolio → Holdings → Download XLSX. It has your shares and your Coin funds."],
  ["Groww", "On groww.in or in the app: your picture → Reports → Holdings → Stocks - Holdings statement → Download. It has your shares and ETFs. If the file has a password, open it once and save it without."],
  ["Others", "Any CSV or XLSX file with the columns ISIN or Symbol, Quantity, and Average price."],
];

/** Adds shares and funds from a file of the broker. The file is read here in the browser and never sent. */
export const ImportDialog = ({ holdings, onSave, onClose }: ImportDialogProps) => {
  const [file, setFile] = useState<BrokerFile | null>(null);
  const [error, setError] = useState("");
  const [isReading, setIsReading] = useState(false);
  const [out, setOut] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"replace" | "add">("replace");

  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    e.target.value = ""; // so the same file can be chosen again
    if (!chosen) return;
    setError("");
    setFile(null);
    setOut(new Set());
    setIsReading(true);
    try {
      const [sheets, list] = await Promise.all([readSheets(await chosen.arrayBuffer()), import("@/data/isin.json")]);
      setFile(findHoldings(sheets, (list.default ?? list) as IsinList));
    } catch (err) {
      setError(err instanceof SheetError ? err.message : "This file could not be read. Please try the CSV file.");
    }
    setIsReading(false);
  };

  const oldOf = (id: string) => holdings.find((h) => h.id === id && h.quantity > 0);
  const chosen = file?.found.filter((h) => !out.has(h.id)) ?? [];
  const hasOld = chosen.some((h) => oldOf(h.id));
  const save = () => {
    for (const { id, quantity, buyPrice } of chosen) onSave(mode === "add" ? addTogether(oldOf(id), { id, quantity, buyPrice }) : { id, quantity, buyPrice });
    toast(`${chosen.length} added to My Stocks`);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="block max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-lg border-border bg-card p-4 md:p-6">
        <div className="space-y-4">
          <DialogTitle className="pr-10">Import from Zerodha or Groww</DialogTitle>
          <DialogDescription>No login and no password. You download a file from your broker and choose it here. It is read only in this browser and never sent.</DialogDescription>
          {!file && (
            <dl className="space-y-3 text-sm">
              {STEPS.map(([name, text]) => <div key={name}><dt className="font-semibold text-foreground">{name}</dt><dd className="text-muted-foreground">{text}</dd></div>)}
            </dl>
          )}
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-primary/60 px-4 py-3 text-sm font-medium text-primary focus-within:ring-2 focus-within:ring-ring hover:bg-primary/5">
            <FileUp className="h-5 w-5" />{isReading ? "Reading…" : file ? "Choose another file" : "Choose the file"}
            <input type="file" accept=".csv,.xlsx" onChange={read} className="sr-only" />
          </label>
          {error && <p role="alert" className="text-sm text-negative">{error}</p>}
          {file && (
            <>
              <p className="text-sm text-foreground">{file.found.length ? `Found ${file.found.length}. Check the numbers with your broker's app, then add them.` : "No shares or funds that we know are in this file."}</p>
              {file.found.length > 0 && (
                <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {file.found.map((h) => (
                    <li key={h.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                        <input type="checkbox" checked={!out.has(h.id)} onChange={() => setOut((prev) => { const next = new Set(prev); if (!next.delete(h.id)) next.add(h.id); return next; })} className="h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
                        <span className="min-w-0 flex-1">
                          <span className="block break-words font-medium text-foreground">{h.name}</span>
                          <span className="block text-xs text-muted-foreground">{formatNumber(h.quantity)} {isFund(h.id) ? "units" : "shares"} × {formatPrice(h.buyPrice, "₹")}{oldOf(h.id) && ` (you have ${formatNumber(oldOf(h.id)!.quantity)} here now)`}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {file.skipped.length > 0 && <p className="text-xs text-accent">Not added: {file.skipped.map((s) => `${s.name} (${s.why})`).join(", ")}. You can add these by hand with "Add stock".</p>}
              {hasOld && (
                <div className="space-y-2">
                  <p className="text-sm text-foreground">Some of these are already in My Stocks. What should happen?</p>
                  <Choice<"replace" | "add"> label="Shares that you already have" options={[["replace", "Use the file"], ["add", "Add both"]]} selected={mode} onSelect={setMode} />
                  <p className="text-xs text-muted-foreground">{mode === "replace" ? "The numbers in the file replace the old ones. Right for a newer file of the same broker." : "Both are added up. Right for a second broker."}</p>
                </div>
              )}
              {file.found.length > 0 && <Button className="h-11 w-full" disabled={!chosen.length} onClick={save}>Add {chosen.length} to My Stocks</Button>}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
