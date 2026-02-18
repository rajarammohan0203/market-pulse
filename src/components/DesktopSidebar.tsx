import { BarChart3, Gem, Fuel, LayoutGrid, Activity, Settings, Bell, Star, Globe, DollarSign } from "lucide-react";
import { AssetCategory } from "@/hooks/useMarketData";

interface DesktopSidebarProps {
  activeTab: AssetCategory;
  onTabChange: (tab: AssetCategory) => void;
  onWatchlistClick?: () => void;
  showWatchlist?: boolean;
}

const navItems = [
  { id: "all" as const, label: "Dashboard", icon: LayoutGrid },
  { id: "commodities" as const, label: "Commodities", icon: Gem },
  { id: "indices" as const, label: "Indian Indices", icon: BarChart3 },
  { id: "global-indices" as const, label: "Global Indices", icon: Globe },
  { id: "currencies" as const, label: "Currencies", icon: DollarSign },
  { id: "fuel" as const, label: "Fuel", icon: Fuel },
];

export const DesktopSidebar = ({ activeTab, onTabChange, onWatchlistClick, showWatchlist }: DesktopSidebarProps) => {
  return (
    <aside className="hidden md:flex flex-col w-56 lg:w-60 border-r border-border bg-sidebar h-screen sticky top-0">
      {/* Logo */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Activity className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold text-foreground tracking-tight">
            Market<span className="text-primary">Pulse</span>
          </span>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-widest">Real-time monitor</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id && !showWatchlist;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}

        <div className="h-px bg-border my-2" />

        <button
          onClick={onWatchlistClick}
          className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
            showWatchlist
              ? "bg-accent/10 text-accent"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Star className="h-4 w-4" />
          Watchlist & Alerts
        </button>
      </nav>

      {/* Bottom */}
      <div className="p-3 border-t border-border space-y-1">
        <button className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-all">
          <Settings className="h-4 w-4" />
          Settings
          <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-mono">V1.0</span>
        </button>
      </div>
    </aside>
  );
};
