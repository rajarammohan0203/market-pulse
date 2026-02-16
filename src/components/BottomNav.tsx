import { BarChart3, Gem, Fuel, Search, LayoutGrid } from "lucide-react";
import { AssetCategory } from "@/hooks/useMarketData";

interface BottomNavProps {
  activeTab: AssetCategory;
  onTabChange: (tab: AssetCategory) => void;
}

const tabs = [
  { id: "all" as const, label: "All", icon: LayoutGrid },
  { id: "commodities" as const, label: "Metals", icon: Gem },
  { id: "indices" as const, label: "Indices", icon: BarChart3 },
  { id: "fuel" as const, label: "Fuel", icon: Fuel },
];

export const BottomNav = ({ activeTab, onTabChange }: BottomNavProps) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-card/95 backdrop-blur-xl border-t border-border pb-safe">
      <div className="flex items-center justify-around px-2 py-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center gap-0.5 py-2 px-3 rounded-xl transition-all ${
                isActive
                  ? "text-primary"
                  : "text-muted-foreground"
              }`}
            >
              <tab.icon className={`h-5 w-5 transition-transform ${isActive ? "scale-110" : ""}`} />
              <span className="text-[10px] font-semibold">{tab.label}</span>
              {isActive && <div className="w-1 h-1 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
