import { useState, useMemo } from "react";
import { useMarketData, AssetCategory, Asset } from "@/hooks/useMarketData";
import { MarketTicker } from "@/components/MarketTicker";
import { DesktopSidebar } from "@/components/DesktopSidebar";
import { BottomNav } from "@/components/BottomNav";
import { AssetCard } from "@/components/AssetCard";
import { AssetTable } from "@/components/AssetTable";
import { MainChart } from "@/components/MainChart";
import { SearchFilter } from "@/components/SearchFilter";
import { Activity, LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";

const Index = () => {
  const assets = useMarketData();
  const [activeCategory, setActiveCategory] = useState<AssetCategory>("all");
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const filtered = useMemo(() => {
    let result = assets;
    if (activeCategory !== "all") {
      result = result.filter((a) => a.category === activeCategory);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (a) => a.name.toLowerCase().includes(q) || a.symbol.toLowerCase().includes(q)
      );
    }
    return result;
  }, [assets, activeCategory, search]);

  // Keep selectedAsset in sync with live data
  const liveSelected = selectedAsset
    ? assets.find((a) => a.id === selectedAsset.id) || selectedAsset
    : assets[0];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Ticker */}
      <MarketTicker assets={assets} />

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <DesktopSidebar activeTab={activeCategory} onTabChange={setActiveCategory} />

        {/* Main Content */}
        <main className="flex-1 min-w-0 pb-20 md:pb-0">
          {/* Mobile Header */}
          <div className="md:hidden flex items-center gap-2 p-4 border-b border-border">
            <Activity className="h-5 w-5 text-primary" />
            <span className="text-lg font-bold text-foreground tracking-tight">
              Market<span className="text-primary">Pulse</span>
            </span>
          </div>

          <div className="p-4 md:p-6 space-y-5">
            {/* Search + View Toggle */}
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <SearchFilter value={search} onChange={setSearch} />
              </div>
              <div className="hidden sm:flex gap-1 bg-muted rounded-lg p-0.5">
                <Button
                  size="sm"
                  variant={viewMode === "grid" ? "default" : "ghost"}
                  onClick={() => setViewMode("grid")}
                  className="h-8 w-8 p-0"
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === "table" ? "default" : "ghost"}
                  onClick={() => setViewMode("table")}
                  className="h-8 w-8 p-0"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Bento Grid or Table */}
            {viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filtered.map((asset) => (
                  <AssetCard
                    key={asset.id}
                    asset={asset}
                    onClick={() => setSelectedAsset(asset)}
                  />
                ))}
              </div>
            ) : (
              <AssetTable assets={filtered} onSelect={setSelectedAsset} />
            )}

            {/* Main Chart */}
            {liveSelected && (
              <MainChart asset={liveSelected} />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <BottomNav activeTab={activeCategory} onTabChange={setActiveCategory} />
    </div>
  );
};

export default Index;
