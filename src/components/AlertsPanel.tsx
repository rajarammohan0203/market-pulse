import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { AlertList } from "@/components/AlertList";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NewsAlert } from "@/lib/news";

interface AlertsPanelProps {
  alerts: NewsAlert[];
  /** The ones that were new when the panel opened. */
  newIds: string[];
  canAskDesktop: boolean;
  onAskDesktop: () => void;
  onOpen: (alert: NewsAlert) => void;
  onAllNews: () => void;
  onSeen: () => void;
  onClose: () => void;
}

/** Opens from the bell. Full screen on phones, on the right side on larger screens. */
export const AlertsPanel = ({ alerts, newIds, canAskDesktop, onAskDesktop, onOpen, onAllNews, onSeen, onClose }: AlertsPanelProps) => {
  const [firstNew] = useState(newIds);
  useEffect(onSeen, [onSeen]);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="flex h-[100dvh] max-h-[100dvh] max-w-none flex-col gap-0 rounded-none border-border bg-card p-0 sm:left-auto sm:right-0 sm:top-0 sm:max-w-md sm:translate-x-0 sm:translate-y-0 sm:rounded-none">
        <div className="border-b border-border p-4 pr-14 pt-[calc(1rem+env(safe-area-inset-top))]">
          <DialogTitle className="text-lg font-bold text-foreground">Important news</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Your own warnings, and only big things from the last 2 days: interest rates, market crashes, falls of more than 10%, war and trade.</DialogDescription>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {alerts.length ? <AlertList alerts={alerts} newIds={firstNew} onOpen={onOpen} /> : <p className="p-8 text-center text-sm text-muted-foreground">Nothing big happened. That is good news.</p>}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" className="h-11 flex-1" onClick={onAllNews}>All news</Button>
          {canAskDesktop && <Button className="h-11 flex-1" onClick={onAskDesktop}><BellRing className="mr-2 h-4 w-4" />Notify me on this computer</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
};
