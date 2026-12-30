import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { toast } from "sonner";
import { useMarketData } from "@/hooks/useMarketData";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useHoldings } from "@/hooks/useHoldings";
import { useFallAlerts } from "@/hooks/useFallAlerts";
import { newsAlertsOf, useMyNews } from "@/lib/mynews";
import type { AddKind } from "@/components/HoldingDialog";
import { version } from "../../package.json";
import { isAddedStock, isFund, rupeeRate } from "@/lib/stocks";
import { MyStocks, MyStocksSummary } from "@/components/MyStocks";
import { StocksPage } from "@/components/StocksPage";
import { StockSearch } from "@/components/StockSearch";
import { Choice } from "@/components/Choice";
import { UsMarketHours, WorldMarketHours } from "@/components/MarketHours";
import { SECTORS, US_ETF_GROUPS, US_SECTORS } from "@/lib/sectors";
import { useSection } from "@/hooks/useSection";
import { useAlertNotifications } from "@/hooks/useAlertNotifications";
import { isDesktopOn, useImportantNews } from "@/hooks/useImportantNews";
import { NewsAlert } from "@/lib/news";
import { Asset, SORTS, SortId, sortAssets } from "@/lib/market";
import { Section, labelOf } from "@/lib/nav";
import { RegionId, moneyOf, readRegion, saveRegion } from "@/lib/region";
import { MarketTicker } from "@/components/MarketTicker";
import { CheckCard, EconomyFacts, KeyPrices, LearnLink, SalaryCard, ShareMarket, WorldMarkets } from "@/components/Dashboard";
import { BOND_FUNDS } from "../../server/bonds.js";
import { DesktopSidebar } from "@/components/DesktopSidebar";
import { BottomNav } from "@/components/BottomNav";
import { AssetCard } from "@/components/AssetCard";
import { AssetTable } from "@/components/AssetTable";
import { SearchFilter } from "@/components/SearchFilter";
import { GlobalIndicesTab } from "@/components/GlobalIndicesTab";
import { CurrenciesTab } from "@/components/CurrenciesTab";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/Header";

// Loaded only when needed, so the prices appear sooner.
const AssetDialog = lazy(() => import("@/components/AssetDialog").then((m) => ({ default: m.AssetDialog })));
const HoldingDialog = lazy(() => import("@/components/HoldingDialog").then((m) => ({ default: m.HoldingDialog })));
const WatchlistPanel = lazy(() => import("@/components/WatchlistPanel").then((m) => ({ default: m.WatchlistPanel })));
const AlertsPanel = lazy(() => import("@/components/AlertsPanel").then((m) => ({ default: m.AlertsPanel })));
const NewsPanel = lazy(() => import("@/components/NewsPanel").then((m) => ({ default: m.NewsPanel })));
const LearnPanel = lazy(() => import("@/components/LearnPanel").then((m) => ({ default: m.LearnPanel })));
const FundsPage = lazy(() => import("@/components/FundsPage").then((m) => ({ default: m.FundsPage })));
const BondsPage = lazy(() => import("@/components/BondsPage").then((m) => ({ default: m.BondsPage })));
const WorldPage = lazy(() => import("@/components/WorldPage").then((m) => ({ default: m.WorldPage })));
const IndiaPage = lazy(() => import("@/components/IndiaPage").then((m) => ({ default: m.IndiaPage })));
const SalaryPage = lazy(() => import("@/components/SalaryPage").then((m) => ({ default: m.SalaryPage })));
const CheckPage = lazy(() => import("@/components/CheckPage").then((m) => ({ default: m.CheckPage })));
const LoansPage = lazy(() => import("@/components/LoansPage").then((m) => ({ default: m.LoansPage })));
const FallAlerts = lazy(() => import("@/components/FallAlerts").then((m) => ({ default: m.FallAlerts })));
const MyNews = lazy(() => import("@/components/MyNews").then((m) => ({ default: m.MyNews })));
const WealthPage = lazy(() => import("@/components/WealthPage").then((m) => ({ default: m.WealthPage })));
const GoalsPage = lazy(() => import("@/components/GoalsPage").then((m) => ({ default: m.GoalsPage })));
const OverlapPage = lazy(() => import("@/components/OverlapPage").then((m) => ({ default: m.OverlapPage })));
const ImportDialog = lazy(() => import("@/components/ImportDialog").then((m) => ({ default: m.ImportDialog })));
const OfferPage = lazy(() => import("@/components/OfferPage").then((m) => ({ default: m.OfferPage })));
const ToolsPanel = lazy(() => import("@/components/ToolsPanel").then((m) => ({ default: m.ToolsPanel })));

const isStockPage = (section: Section) => section === "stocks" || section === "us-stocks";

const BOND_IDS = (BOND_FUNDS as [string, string, string][]).map(([id]) => id);

const Index = () => {
  const { watchlist, toggleWatchlist, isInWatchlist, alerts, addAlert, removeAlert } = useWatchlist();
  const [section, openSection, part] = useSection();
  const [region, setRegion] = useState(readRegion);
  const changeRegion = useCallback((id: RegionId) => { saveRegion(id); setRegion(readRegion()); }, []);
  const isIndia = region.id === "IN";
  const firstMarket = isIndia ? "IN" : "US";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { holdings, saveHolding, removeHolding } = useHoldings();
  // The "My stocks" window: null = closed, "" = search for a company, otherwise the company's id.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addKind, setAddKind] = useState<AddKind>("IN");
  const addStock = (kind: AddKind = "IN") => { setAddKind(kind); setEditingId(""); };
  const [isWarningsOpen, setIsWarningsOpen] = useState(false);

  const [isImporting, setIsImporting] = useState(false);

  // Added companies that need a price: saved, starred, with an alert, or open right now.
  const mine = useMemo(() => new Set([...holdings.map((h) => h.id), ...watchlist]), [holdings, watchlist]);
  const stockKey = [...new Set([...mine, ...alerts.map((a) => a.assetId), selectedId ?? "", editingId ?? "", ...(section === "bonds" ? BOND_IDS : [])])].filter(isAddedStock).sort().join(",");
  const { assets, refresh, isLoading, isOffline, lastUpdated } = useMarketData(stockKey, isDesktopOn);
  useAlertNotifications(assets, alerts);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortId>("default");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // A mutual fund has its own page with a chart.
  const select = useCallback((asset: Asset) => (isFund(asset.id) ? openSection("funds", String(parseInt(asset.id, 10))) : setSelectedId(asset.id)), [openSection]);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const openAlert = useCallback((alert: NewsAlert) => {
    setIsBellOpen(false);
    if (alert.link) window.open(alert.link, "_blank", "noopener,noreferrer");
    else if (alert.assetId && isFund(alert.assetId)) openSection("funds", String(parseInt(alert.assetId, 10)));
    else if (alert.assetId) setSelectedId(alert.assetId);
    else if (alert.page) openSection(alert.page, alert.part);
  }, [openSection]);
  const falls = useFallAlerts(holdings, assets);
  const myNews = useMyNews(holdings, isDesktopOn());
  const ownWarnings = useMemo(() => [...falls.alerts, ...(falls.rules.news ? newsAlertsOf(myNews.data, holdings, assets, Date.now()) : [])], [falls.alerts, falls.rules.news, myNews.data, holdings, assets]);
  const starred = useMemo(() => new Set([...watchlist].filter((id) => !holdings.some((h) => h.id === id))), [watchlist, holdings]);
  const important = useImportantNews(assets, starred, ownWarnings, openAlert);
  const openLearn = useCallback(() => openSection("learn"), [openSection]);
  const open = (next: Section) => {
    setSearch("");
    if (!isStockPage(next) && sort === "size") setSort("default"); // only companies have a size
    openSection(next);
  };
  const openSector = useCallback((sector: string) => {
    setSearch("");
    openSection("stocks", sector);
  }, [openSection]);
  const openUsSector = useCallback((sector: string) => {
    setSearch("");
    openSection("us-stocks", sector);
  }, [openSection]);
  const openMarketSector = useCallback((market: "stocks" | "us-stocks", sector: string) => openSection(market, sector), [openSection]);
  const openMutualFunds = useCallback((part: string) => openSection("funds", part), [openSection]);
  // "etfs" is the page with all funds.
  const openFunds = useCallback((sector: string) => openUsSector(sector || "etfs"), [openUsSector]);

  const removeStock = (id: string) => {
    const position = holdings.findIndex((h) => h.id === id);
    if (position < 0) return;
    const holding = holdings[position];
    removeHolding(id);
    toast(`${assets.find((a) => a.id === id)?.name ?? "Stock"} is deleted from My Stocks`, {
      action: { label: "Undo", onClick: () => saveHolding(holding, position) },
      duration: 8000,
    });
  };

  const query = search.trim().toLowerCase();
  const findsStocks = section === "all" || isStockPage(section);
  const isFunds = section === "us-stocks" && part.startsWith("etf");
  const visible = useMemo(() => {
    const inSection = (a: Asset) => (isAddedStock(a.id) ? false : section === "all" ? Boolean(query) : a.category === section);
    const matches = (a: Asset) => a.name.toLowerCase().includes(query) || a.symbol.toLowerCase().includes(query);
    return sortAssets(assets.filter((a) => inSection(a) && matches(a)), sort);
  }, [assets, section, query, sort]);

  const nifty100 = useMemo(() => assets.filter((a) => a.category === "stocks" && a.sector), [assets]);
  const usCompanies = useMemo(() => assets.filter((a) => a.category === "us-stocks" && a.sector && !a.sector.startsWith("etf-")), [assets]);
  const usFunds = useMemo(() => assets.filter((a) => a.sector?.startsWith("etf-")), [assets]);
  const money = useMemo(() => moneyOf(region, assets), [region, assets]);
  const usState = assets.find((a) => a.id === "sp500")?.marketState ?? null;

  const renderCards = (list: Asset[]) => (
    <div className="grid grid-cols-1 min-[430px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
      {list.map((asset) => (
        <AssetCard key={asset.id} asset={asset} onSelect={select} isStarred={isInWatchlist(asset.id)} onToggleStar={toggleWatchlist} />
      ))}
    </div>
  );

  const renderList = (list: Asset[]) => (viewMode === "grid" ? renderCards(list) : <AssetTable assets={list} onSelect={select} />);

  const toolbar = (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1"><SearchFilter value={search} onChange={setSearch} placeholder={section === "us-stocks" ? "Search US market" : findsStocks ? "Search any company" : undefined} /></div>
      {/* The dashboard is a summary. Sorting is only useful when there is a list. */}
      {(section !== "all" || query) && <select
        aria-label="Sort"
        value={sort}
        onChange={(e) => setSort(e.target.value as SortId)}
        className="h-10 w-32 rounded-md border border-border bg-muted px-2 text-sm text-foreground sm:w-auto"
      >
        {SORTS.filter(([id]) => id !== "size" || isStockPage(section)).map(([id, label]) => <option key={id} value={id}>{id === "size" && isFunds ? "Biggest fund" : label}</option>)}
      </select>}
      <div className={`${section !== "all" || query ? "hidden sm:flex" : "hidden"} gap-1 bg-muted rounded-lg p-0.5`}>
        <Button size="sm" aria-label="Show cards" variant={viewMode === "grid" ? "default" : "ghost"} onClick={() => setViewMode("grid")} className="h-9 w-9 p-0">
          <LayoutGrid className="h-4 w-4" />
        </Button>
        <Button size="sm" aria-label="Show table" variant={viewMode === "table" ? "default" : "ghost"} onClick={() => setViewMode("table")} className="h-9 w-9 p-0">
          <List className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  const results = (
    <>
      {visible.length === 0
        ? !findsStocks && <p className="py-8 text-center text-sm text-muted-foreground">Nothing found for "{search}"</p>
        : renderList(visible)}
      {findsStocks && <StockSearch query={search} hiddenIds={visible.map((a) => a.id)} onPick={setSelectedId} market={section === "us-stocks" ? "US" : "IN"} />}
    </>
  );

  const marketChoice = (
    <Choice
      label="Share market"
      options={[["in", "India"], ["us", "US stocks"], ["etf", "US ETFs"], ["funds", "Mutual funds"]]}
      selected={section === "funds" ? "funds" : section === "stocks" ? "in" : isFunds ? "etf" : "us"}
      onSelect={(id) => (id === "funds" ? open("funds") : id === "in" ? openSector("") : openUsSector(id === "etf" ? "etfs" : ""))}
    />
  );

  const renderSection = () => {
    switch (section) {
      case "watchlist":
        return (
          <WatchlistPanel
            assets={assets}
            watchlist={watchlist}
            toggleWatchlist={toggleWatchlist}
            isInWatchlist={isInWatchlist}
            alerts={alerts}
            addAlert={addAlert}
            removeAlert={removeAlert}
            onSelect={select}
          />
        );
      case "my-stocks":
        return (
          <MyStocks
            holdings={holdings} assets={assets} onAdd={addStock} onImport={() => setIsImporting(true)} onEdit={setEditingId} onRemove={removeStock} onSelect={select}
            part={part} onOpenPart={(next) => openSection("my-stocks", next)}
            isWarningsOpen={isWarningsOpen} onWarnings={() => setIsWarningsOpen(!isWarningsOpen)}
            warnings={<FallAlerts rules={falls.rules} onSave={falls.saveRules} canAskDesktop={important.canAskDesktop} onAskDesktop={important.askDesktop} />}
            money={money} first={firstMarket}
            news={<MyNews data={myNews.data} isFailed={myNews.isFailed} holdings={holdings} assets={assets} />}
          />
        );
      case "funds":
        return <FundsPage part={part} onOpen={openMutualFunds} onOverlap={(codes) => openSection("overlap", codes)} choice={marketChoice} />;
      case "news":
        return <NewsPanel part={part} onOpen={(next) => openSection("news", next)} alerts={important.alerts} onOpenAlert={openAlert} onSeen={important.markSeen} onOpenMine={holdings.length ? () => openSection("my-stocks", "news") : undefined} />;
      case "learn":
        return <LearnPanel part={part} onOpen={(next) => openSection("learn", next)} />;
      case "world":
        return <WorldPage part={part} onOpen={(next) => openSection("world", next)} onSalary={() => openSection("salary")} onIndia={() => openSection("india")} />;
      case "india":
        return <IndiaPage part={part} onOpen={(next) => openSection("india", next)} onWorld={() => openSection("world")} onOpenSector={openSector} />;
      case "salary":
        return <SalaryPage part={part} onOpen={(next) => openSection("salary", next)} onOffer={(code) => openSection("offer", code)} />;
      case "offer":
        return <OfferPage part={part} onOpen={(next) => openSection("offer", next)} onSalary={() => openSection("salary")} />;
      case "check":
        return <CheckPage onOpen={openSection} />;
      case "wealth":
        return <WealthPage holdings={holdings} assets={assets} onOpen={openSection} onImport={() => setIsImporting(true)} />;
      case "goals":
        return <GoalsPage onOpen={openSection} />;
      case "overlap":
        return <OverlapPage part={part} onOpen={(next) => openSection("overlap", next)} onOpenPage={openSection} holdings={holdings} assets={assets} />;
      case "loans":
        return <LoansPage onOpen={openSection} />;
      case "bonds":
        return (
          <BondsPage
            funds={assets.filter((a) => BOND_IDS.includes(a.id))}
            onSelect={select}
            isStarred={isInWatchlist}
            onToggleStar={toggleWatchlist}
            onLearn={() => openSection("learn", "bonds")}
            onOpenFunds={openMutualFunds}
            onOpenUsFunds={() => openUsSector("etf-bonds")}
          />
        );
      case "tools":
        return <ToolsPanel assets={assets} />;
      case "currencies":
        return (
          <>
            <h2 className="text-lg font-bold text-foreground">Global Currencies → INR</h2>
            <CurrenciesTab assets={visible} onSelect={select} />
          </>
        );
      case "global-indices":
        return (
          <>
            <h2 className="text-lg font-bold text-foreground">Global Indices</h2>
            {/* A wide table is hard to read on a phone, so phones get cards. */}
            <div className="lg:hidden">{renderCards(visible)}</div>
            <div className="hidden lg:block"><GlobalIndicesTab assets={visible} onSelect={select} /></div>
            <WorldMarketHours assets={assets} region={region} />
          </>
        );
      default:
        if (isStockPage(section)) {
          const page = section === "stocks"
            ? {
              title: "Indian Stocks", stocks: nifty100, sectors: SECTORS, onOpenSector: openSector,
              about: "Nifty 100: the 100 largest companies on NSE, by sector. The % is the average change today. Search to find any other company.",
            }
            : isFunds
              ? {
                title: "US ETFs", stocks: usFunds, sectors: US_ETF_GROUPS, onOpenSector: openFunds, extra: <UsMarketHours state={usState} region={region} />,
                about: "An ETF is one share that holds many companies, or gold. These are large, well-known US funds, by type. Prices are in dollars. Search to find any other fund.",
              }
              : {
                title: "US Stocks", stocks: usCompanies, sectors: US_SECTORS, onOpenSector: openUsSector, extra: <UsMarketHours state={usState} region={region} />,
                about: "The S&P 100 (100 of the largest US companies), and other big chip, storage, AI and space companies, by sector. Prices are in dollars (Samsung is in Korean won). The % is the average change of the last trading day. Search to find any other company.",
              };
          return (
            <StocksPage
              {...page}
              choice={marketChoice}
              sector={part}
              sort={sort}
              isGrouped={viewMode === "grid"}
              toolbar={toolbar}
              renderList={renderList}
              searchResults={query ? results : null}
            />
          );
        }
        return (
          <>
            {section !== "all" && <h2 className="text-lg font-bold text-foreground">{labelOf(section)}</h2>}
            {section === "all" && !query && (isIndia ? <CheckCard onOpen={openSection} /> : <SalaryCard region={region} onOpen={openSection} />)}
            {toolbar}
            {section === "all" && !query ? (
              <>
                <KeyPrices assets={assets} region={region} onRegion={changeRegion} onSelect={select} />
                <WorldMarkets assets={assets} region={region} onSelect={select} onOpen={openSection} />
                <MyStocksSummary holdings={holdings} assets={assets} onAdd={addStock} onOpenPage={() => open("my-stocks")} money={money} first={firstMarket} />
                {isIndia && <EconomyFacts onOpen={openSection} />}
                <ShareMarket key={firstMarket} first={isIndia ? "in" : "us"} indian={nifty100} american={usCompanies} onSelect={select} onOpenSector={openMarketSector} />
                {!isIndia && <EconomyFacts onOpen={openSection} />}
                <LearnLink onLearn={openLearn} />
              </>
            ) : results}
          </>
        );
    }
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header onRefresh={refresh} isLoading={isLoading} isOffline={isOffline} lastUpdated={lastUpdated} newCount={important.unseen.length} onBell={() => setIsBellOpen(true)} />
      {/* The dashboard already shows the main prices. */}
      {section !== "all" && <MarketTicker assets={assets} savedIds={mine} />}

      <div className="flex flex-1">
        <DesktopSidebar section={section} onOpen={open} newsCount={important.unseen.length} />
        <main className="flex-1 min-w-0 pb-24 md:pb-0">
          <div className="mx-auto max-w-[1600px] space-y-5 p-3 sm:p-4 md:p-6">
            <Suspense fallback={<div className="h-[440px]" />}>{renderSection()}</Suspense>
            <p className="pt-4 text-xs text-muted-foreground">
              Prices can be 15 minutes late or more. MarketPulse is for learning and information only. It is not investment advice. No login: what you own and type stays in this browser. Version {version}.
            </p>
          </div>
        </main>
      </div>

      <BottomNav section={section} onOpen={open} newsCount={important.unseen.length} />
      {isBellOpen && (
        <Suspense fallback={null}>
          <AlertsPanel
            alerts={important.alerts}
            newIds={important.unseen}
            canAskDesktop={important.canAskDesktop}
            onAskDesktop={important.askDesktop}
            onOpen={openAlert}
            onAllNews={() => { setIsBellOpen(false); open("news"); }}
            onSeen={important.markSeen}
            onClose={() => setIsBellOpen(false)}
          />
        </Suspense>
      )}
      {selectedId && (
        <Suspense fallback={null}>
          <AssetDialog
            asset={assets.find((a) => a.id === selectedId) ?? null}
            onClose={() => setSelectedId(null)}
            isStarred={isInWatchlist(selectedId)}
            onToggleStar={toggleWatchlist}
            isMine={holdings.some((h) => h.id === selectedId)}
            rate={rupeeRate(assets.find((a) => a.id === selectedId), assets)}
            onEditMine={(id) => { setSelectedId(null); setEditingId(id); }}
          />
        </Suspense>
      )}
      {isImporting && <Suspense fallback={null}><ImportDialog holdings={holdings} onSave={saveHolding} onClose={() => setIsImporting(false)} /></Suspense>}
      {editingId !== null && (
        <Suspense fallback={null}>
          <HoldingDialog
            asset={assets.find((a) => a.id === editingId) ?? null}
            holding={holdings.find((h) => h.id === editingId)}
            startWith={addKind}
            onPick={setEditingId}
            onSave={(holding) => { saveHolding(holding); open("my-stocks"); }}
            onRemove={removeStock}
            onClose={() => setEditingId(null)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default Index;
