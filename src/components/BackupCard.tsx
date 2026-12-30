import { ChangeEvent, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { makeBackup, readBackup, restoreBackup } from "@/lib/backup";

/** Keep a copy of everything the user typed, or bring it to another phone or computer. */
export const BackupCard = () => {
  const [found, setFound] = useState<ReturnType<typeof readBackup>>(null);
  const [error, setError] = useState("");

  const save = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([makeBackup(Date.now())], { type: "application/json" }));
    link.download = `marketpulse-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };
  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const backup = file.size < 2_000_000 ? readBackup(await file.text()) : null;
    setFound(backup);
    setError(backup ? "" : "This is not a copy from MarketPulse.");
  };
  const restore = () => {
    try {
      restoreBackup(found!.data);
      window.location.reload();
    } catch {
      setError("This browser does not allow saving.");
    }
  };

  return (
    <Card className="space-y-3 border-border bg-card p-4">
      <div>
        <h3 className="font-bold text-foreground">Keep a copy</h3>
        <p className="text-sm text-muted-foreground">Your numbers are only in this browser. If you clear it or change your phone, they are gone. Save a copy now and then. The file is not locked, so keep it in a safe place.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" onClick={save}><Download className="mr-2 h-4 w-4" />Save a copy</Button>
        <label className="flex h-11 cursor-pointer items-center rounded-md border border-border px-4 text-sm font-medium text-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-muted">
          <Upload className="mr-2 h-4 w-4" />Open a copy<input type="file" accept=".json" onChange={read} className="sr-only" />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-negative">{error}</p>}
      {found && (
        <div className="space-y-2 rounded-lg bg-accent/10 p-3 text-sm text-foreground">
          <p>Copy of {found.savedAt}. It replaces everything that is saved here now: stocks, wealth, loans, goals and alerts.</p>
          <div className="flex flex-wrap gap-2"><Button className="h-11" onClick={restore}>Replace with the copy</Button><Button variant="ghost" className="h-11" onClick={() => setFound(null)}>Cancel</Button></div>
        </div>
      )}
    </Card>
  );
};
