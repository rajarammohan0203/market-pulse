import { Bell, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HeaderProps {
  onRefresh?: () => Promise<void>;
  isLoading?: boolean;
  isOffline?: boolean;
  lastUpdated?: Date | null;
  /** Number of important news you did not see yet. */
  newCount: number;
  onBell: () => void;
}

export const Header = ({ onRefresh, isLoading, isOffline, lastUpdated, newCount, onBell }: HeaderProps) => {
  const label = isOffline ? "Offline" : lastUpdated ? "Live" : "Loading";
  const tone = isOffline
    ? { box: "bg-accent/10 border-accent/20 text-accent", dot: "bg-accent" }
    : { box: "bg-primary/10 border-primary/20 text-primary", dot: "bg-primary" };

  return (
    <header className="bg-card border-b border-border sticky top-0 z-50 pt-[env(safe-area-inset-top)]">
      <div className="px-3 sm:px-4 md:px-6">
        <div className="flex items-center justify-between h-14">
          {/* Left: logo, live badge, time of the newest prices */}
          <div className="flex items-center gap-3">
            <span className="text-xl md:text-2xl font-bold">
              <span className="text-primary">Market</span>
              <span className="text-foreground">Pulse</span>
            </span>

            {/* Live indicator */}
            <div className={`${isOffline ? "flex" : "hidden sm:flex"} items-center gap-1.5 px-2 py-0.5 rounded-full border ${tone.box}`}>
              <span className="relative flex h-2 w-2">
                <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${tone.dot} ${isOffline ? "" : "animate-ping"}`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${tone.dot}`}></span>
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider">{label}</span>
            </div>

            {lastUpdated && (
              <span className="text-xs text-muted-foreground">
                <span className="hidden sm:inline">Updated </span>{lastUpdated.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </span>
            )}
          </div>

          {/* Right: important news, refresh */}
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onBell} className="relative min-h-11 min-w-11 px-0" aria-label={newCount ? `Important news, ${newCount} new` : "Important news"} title="Important news">
              <Bell className="h-4 w-4" />
              {newCount > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">{newCount > 9 ? "9+" : newCount}</span>}
            </Button>
            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRefresh}
                disabled={isLoading}
                className="min-h-11 min-w-11 gap-1.5 border-primary/30 text-primary hover:bg-primary/10 hover:text-primary"
                aria-label="Refresh prices"
                title="Refresh prices"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
                <span className="hidden sm:inline text-xs font-medium">Refresh</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
