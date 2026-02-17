import { BarChart3, Gem, Fuel, LayoutGrid, Globe, DollarSign, Star } from "lucide-react";
import { AssetCategory } from "@/hooks/useMarketData";

interface BottomNavProps {
  activeTab: AssetCategory | "watchlist";
  onTabChange: (tab: AssetCategory) => void;
  onWatchlistClick?: () => void;
}

const tabs = [
  { id: "all" as const, label: "All", icon: LayoutGrid },
  { id: "commodities" as const, label: "Metals", icon: Gem },
  { id: "indices" as const, label: "India", icon: BarChart3 },
  { id: "global-indices" as const, label: "Global", icon: Globe },
  { id: "currencies" as const, label: "Forex", icon: DollarSign },
  { id: "watchlist" as const, label: "Starred", icon: Star },
];

export const BottomNav = ({ activeTab, onTabChange, onWatchlistClick }: BottomNavProps) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-card/95 backdrop-blur-xl border-t border-border pb-safe">
      <div className="flex items-center justify-around px-1 py-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === "watchlist") onWatchlistClick?.();
                else onTabChange(tab.id);
              }}
              className={`flex flex-col items-center gap-0.5 py-2 px-2 rounded-xl transition-all ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <tab.icon className={`h-5 w-5 transition-transform ${isActive ? "scale-110" : ""}`} />
              <span className="text-[9px] font-semibold">{tab.label}</span>
              {isActive && <div className="w-1 h-1 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
