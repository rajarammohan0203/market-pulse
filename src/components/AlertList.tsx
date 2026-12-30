import { ExternalLink } from "lucide-react";
import { NewsAlert, ago, kindInfo } from "@/lib/news";

interface AlertListProps {
  alerts: NewsAlert[];
  /** Shown with a dot. */
  newIds?: string[];
  onOpen: (alert: NewsAlert) => void;
}

const ROW = "flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40";

export const AlertList = ({ alerts, newIds = [], onOpen }: AlertListProps) => (
  <ul className="divide-y divide-border">
    {alerts.map((alert) => {
      const { name, icon: Icon } = kindInfo(alert.kind);
      const content = (
        <>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-negative/10 text-negative"><Icon className="h-4 w-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-xs font-semibold text-negative">
              {name}{newIds.includes(alert.id) && <span className="rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">New</span>}
            </span>
            <span className="mt-0.5 block break-words text-sm font-medium text-foreground">{alert.title}</span>
            {alert.note && <span className="mt-0.5 block text-xs text-foreground">{alert.note}</span>}
            <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{alert.source} · {ago(alert.time)}{alert.link && <ExternalLink className="h-3 w-3" aria-label="opens the website" />}</span>
          </span>
        </>
      );
      return (
        <li key={alert.id}>
          {alert.link
            ? <a href={alert.link} target="_blank" rel="noopener noreferrer" className={ROW}>{content}</a>
            : <button onClick={() => onOpen(alert)} className={ROW}>{content}</button>}
        </li>
      );
    })}
  </ul>
);
