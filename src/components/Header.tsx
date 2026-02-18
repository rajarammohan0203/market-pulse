import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface HeaderProps {
  onRefresh?: () => Promise<void>;
  isLoading?: boolean;
  lastUpdated?: Date;
}

export const Header = ({ onRefresh, isLoading, lastUpdated }: HeaderProps) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedDate = currentTime.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const formattedTime = currentTime.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  return (
    <header className="bg-card border-b border-border sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Left: Logo + Live Status + DateTime */}
          <div className="flex items-center gap-3">
            <span className="text-xl md:text-2xl font-bold">
              <span className="text-primary">Market</span>
              <span className="text-foreground">Pulse</span>
            </span>

            {/* Live indicator */}
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">Live</span>
            </div>

            {/* Date & Time */}
            <div className="hidden md:flex flex-col items-start ml-1">
              <span className="text-xs font-mono text-foreground/80">{formattedTime}</span>
              <span className="text-[10px] text-muted-foreground">{formattedDate}</span>
            </div>

            {/* Last Updated */}
            {lastUpdated && (
              <div className="hidden lg:flex items-center gap-1 ml-2">
                <span className="text-[10px] text-muted-foreground/60">
                  Updated: {lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
              </div>
            )}
          </div>

          {/* Right: Refresh Button */}
          <div className="flex items-center gap-2">
            {/* Mobile time */}
            <span className="sm:hidden text-xs font-mono text-foreground/80">{formattedTime}</span>

            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRefresh}
                disabled={isLoading}
                className="gap-1.5 border-primary/30 text-primary hover:bg-primary/10 hover:text-primary"
                title="Refresh Prices"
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