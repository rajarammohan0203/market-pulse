import { useState, useMemo } from "react";
import { useMarketData, AssetCategory, Asset } from "@/hooks/useMarketData";
import { useWatchlist } from "@/hooks/useWatchlist";
import { MarketTicker } from "@/components/MarketTicker";
import { DesktopSidebar } from "@/components/DesktopSidebar";
import { BottomNav } from "@/components/BottomNav";
import { AssetCard } from "@/components/AssetCard";
import { AssetTable } from "@/components/AssetTable";
import { MainChart } from "@/components/MainChart";
import { SearchFilter } from "@/components/SearchFilter";
import { GlobalIndicesTab } from "@/components/GlobalIndicesTab";
import { CurrenciesTab } from "@/components/CurrenciesTab";
import { WatchlistPanel } from "@/components/WatchlistPanel";
import { Activity, LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/Header";

const Index = () => {
  const { assets, refresh, isLoading, lastUpdated } = useMarketData();
  const { watchlist, toggleWatchlist, isInWatchlist, alerts, addAlert, removeAlert } = useWatchlist();
  const [activeCategory, setActiveCategory] = useState<AssetCategory>("all");
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [showWatchlist, setShowWatchlist] = useState(false);

  const filtered = useMemo(() => {
    let result = assets;
    if (activeCategory !== "all") {
      result = result.filter((a) => a.category === activeCategory);
    } else {
      // Dashboard: show commodities, indices, fuel (not global/currencies)
      result = result.filter((a) => ["commodities", "indices", "fuel"].includes(a.category));
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (a) => a.name.toLowerCase().includes(q) || a.symbol.toLowerCase().includes(q)
      );
    }
    return result;
  }, [assets, activeCategory, search]);

  const liveSelected = selectedAsset
    ? assets.find((a) => a.id === selectedAsset.id) || selectedAsset
    : assets[0];

  const handleCategoryChange = (tab: AssetCategory) => {
    setActiveCategory(tab);
    setShowWatchlist(false);
  };

  const handleWatchlistClick = () => {
    setShowWatchlist(true);
  };

  const globalIndices = useMemo(() => assets.filter((a) => a.category === "global-indices"), [assets]);
  const currencies = useMemo(() => assets.filter((a) => a.category === "currencies"), [assets]);

  const isSpecialTab = activeCategory === "global-indices" || activeCategory === "currencies";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header 
        onRefresh={refresh} 
        isLoading={isLoading} 
        lastUpdated={lastUpdated} 
      />
      
      {/* Show subtle top loading bar if fetching data in background */}
      {isLoading && (
        <div className="h-0.5 w-full bg-muted absolute top-14 left-0 z-50 overflow-hidden">
          <div className="h-full bg-primary/70 animate-[shimmer_1.5s_infinite] w-1/3 rounded-full" />
        </div>
      )}

      <MarketTicker assets={assets} />

      <div className="flex flex-1">
        <DesktopSidebar
          activeTab={activeCategory}
          onTabChange={handleCategoryChange}
          onWatchlistClick={handleWatchlistClick}
          showWatchlist={showWatchlist}
        />

        <main className="flex-1 min-w-0 pb-20 md:pb-0">
          {/* Mobile Header */}
          <div className="md:hidden flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              <span className="text-lg font-bold text-foreground tracking-tight">
                Market<span className="text-primary">Pulse</span>
              </span>
            </div>
          </div>

          <div className="p-4 md:p-6 space-y-5">
            {showWatchlist ? (
              <WatchlistPanel
                assets={assets}
                watchlist={watchlist}
                toggleWatchlist={toggleWatchlist}
                isInWatchlist={isInWatchlist}
                alerts={alerts}
                addAlert={addAlert}
                removeAlert={removeAlert}
                onSelect={(a) => { setSelectedAsset(a); setShowWatchlist(false); setActiveCategory("all"); }}
              />
            ) : activeCategory === "global-indices" ? (
              <>
                <h2 className="text-lg font-bold text-foreground">Global Indices</h2>
                <GlobalIndicesTab
                  assets={globalIndices}
                  onSelect={setSelectedAsset}
                />
                {liveSelected && liveSelected.category === "global-indices" && (
                  <MainChart asset={liveSelected} />
                )}
              </>
            ) : activeCategory === "currencies" ? (
              <>
                <h2 className="text-lg font-bold text-foreground">Global Currencies → INR</h2>
                <CurrenciesTab
                  assets={currencies}
                  onSelect={setSelectedAsset}
                />
                {liveSelected && liveSelected.category === "currencies" && (
                  <MainChart asset={liveSelected} />
                )}
              </>
            ) : (
              <>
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

                {viewMode === "grid" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {filtered.map((asset) => (
                      <AssetCard
                        key={asset.id}
                        asset={asset}
                        onClick={() => setSelectedAsset(asset)}
                        isStarred={isInWatchlist(asset.id)}
                        onToggleStar={() => toggleWatchlist(asset.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <AssetTable assets={filtered} onSelect={setSelectedAsset} />
                )}

                {liveSelected && <MainChart asset={liveSelected} />}
              </>
            )}
          </div>
        </main>
      </div>

      <BottomNav
        activeTab={showWatchlist ? "watchlist" : activeCategory}
        onTabChange={handleCategoryChange}
        onWatchlistClick={handleWatchlistClick}
      />
    </div>
  );
};

export default Index;
