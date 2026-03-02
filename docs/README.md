# MarketPulse — Real-Time Market Monitor

> A comprehensive real-time financial dashboard that tracks **41+ assets** across commodities, Indian indices, global indices, currencies, and fuel prices — all in one premium dark-themed UI.

---

## Table of Contents

- [Overview](#overview)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Data Flow Diagram](#data-flow-diagram)
- [Data Sources & Fetch Methods](#data-sources--fetch-methods)
- [Asset Categories](#asset-categories)
  - [Commodities (10 assets)](#1-commodities-10-assets)
  - [Indian Indices (8 assets)](#2-indian-indices-8-assets)
  - [Currencies (12 assets)](#3-currencies-12-assets)
  - [Global Indices (9 assets)](#4-global-indices-9-assets)
  - [Fuel (2 assets)](#5-fuel-2-assets)
- [API Endpoints](#api-endpoints)
- [Caching Strategy](#caching-strategy)
- [Chart System](#chart-system)
- [Frontend Components](#frontend-components)
- [How to Run](#how-to-run)
- [Project Structure](#project-structure)

---

## Overview

MarketPulse is a **single-page application** that provides real-time price tracking for Indian and global financial assets. It features:

- **Live price cards** with green/red flash animations on price changes
- **Interactive charts** (1D, 1W, 1M, 3M, 1Y, 2Y, 3Y, 5Y) for all assets
- **52-week high/low range bars** for every asset
- **Day high/low bars** with visual position indicator
- **Sparkline mini-charts** on each card
- **Scrolling market ticker** at the top
- **Watchlist** with favorites (saved in localStorage)
- **Search/filter** across all assets
- **Grid/Table view** toggle
- **Auto-refresh** every 60 seconds + manual refresh button

---

## Technology Stack

### Frontend

| Technology               | Purpose                                                           |
| ------------------------ | ----------------------------------------------------------------- |
| **React 18**             | UI framework (functional components + hooks)                      |
| **TypeScript**           | Type-safe development                                             |
| **Vite 5**               | Build tool & dev server (port 8080)                               |
| **TailwindCSS 3**        | Utility-first styling with dark theme                             |
| **shadcn/ui** (Radix UI) | Accessible UI primitives (buttons, dialogs, tabs, tooltips, etc.) |
| **Recharts 2**           | Interactive area/line charts with gradient fills                  |
| **TanStack React Query** | Server state management & caching                                 |
| **React Router DOM 6**   | Client-side routing                                               |
| **Lucide React**         | Icon library                                                      |
| **date-fns**             | Date formatting                                                   |

### Backend

| Technology         | Purpose                                                          |
| ------------------ | ---------------------------------------------------------------- |
| **Node.js** (ESM)  | Server runtime                                                   |
| **Express 5**      | HTTP server framework (port 3001)                                |
| **yahoo-finance2** | Yahoo Finance API wrapper for quotes & charts                    |
| **axios**          | HTTP client for web scraping                                     |
| **cheerio**        | HTML parser for scraping (BankBazaar, MyPetrolPrice, KeralaGold) |
| **CORS**           | Cross-origin support for dev environment                         |

---

## Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend (React + Vite — :8080)"]
        UI["UI Components"]
        Hook["useMarketData Hook"]
        Chart["MainChart Component"]
        RQ["React Query"]
    end

    subgraph Backend["Backend (Express — :3001)"]
        API["/api/market-data"]
        ChartAPI["/api/chart-data/:assetId"]
        Cache["In-Memory Cache (5min TTL)"]
        ChartCache["Chart Cache (30min TTL)"]
        Fetch["fetchAllAssets()"]
    end

    subgraph Sources["External Data Sources"]
        BB["BankBazaar.com"]
        PP["ParkPlus.io"]
        MPP["MyPetrolPrice.com"]
        KG["KeralaGold.com"]
        YF["Yahoo Finance API"]
        TE["TradingEconomics.com"]
    end

    UI --> Hook
    Hook -->|"fetch every 60s"| API
    Chart -->|"on asset click"| ChartAPI
    API --> Cache
    Cache -->|"miss"| Fetch
    ChartAPI --> ChartCache
    ChartAPI -->|"Yahoo assets"| YF
    Fetch --> BB
    Fetch --> PP
    Fetch --> MPP
    Fetch --> KG
    Fetch --> YF
    Fetch --> TE
```

---

## Data Flow Diagram

This diagram shows the **complete lifecycle** of a data fetch, from server startup to UI rendering:

```mermaid
sequenceDiagram
    participant S as Server Startup
    participant Cache as In-Memory Cache
    participant BB as BankBazaar
    participant PP as ParkPlus.io
    participant MPP as MyPetrolPrice
    participant KG as KeralaGold
    participant YF as Yahoo Finance
    participant UI as React Frontend

    Note over S: Server starts on :3001
    S->>S: Pre-warm cache (fetchAllAssets)

    par Step 1 — Parallel Scraping
        S->>BB: GET bankbazaar.com/gold-rate-tamil-nadu (Cheerio)
        BB-->>S: Gold 22K ₹/g, Gold 24K ₹/g
        S->>BB: GET bankbazaar.com/silver-rate-tamil-nadu (Cheerio)
        BB-->>S: Silver ₹/g
        S->>PP: GET parkplus.io/...chennai (JSON from __NEXT_DATA__)
        PP-->>S: Petrol ₹/L, Diesel ₹/L + 10-day history
        S->>KG: GET keralagold.com/diamond-rate-india (Cheerio)
        KG-->>S: Diamond ₹/ct + variants range
        S->>TE: GET tradingeconomics.com/commodity/{slug} (https+Cheerio)
        TE-->>S: Coal $/ton, Crude Oil $/bbl, Copper $/lb, Steel CNY/T, Platinum $/oz, Palladium $/oz
    end

    S->>MPP: GET mypetrolprice.com (sequential)
    MPP-->>S: Petrol 52W High/Low, Diesel 52W High/Low

    par Step 2 — Yahoo Finance (batched)
        S->>YF: quote() — Batch 1/5 (8 symbols)
        YF-->>S: Price, Change, 52W data
        Note over S: Wait 3-5s between batches
        S->>YF: quote() — Batch 2/5
        S->>YF: quote() — Batch 3/5
        S->>YF: quote() — Batch 4/5
        S->>YF: quote() — Batch 5/5
    end

    S->>S: Compute RUB/INR from RUB/USD
    S->>Cache: Store results (5-min TTL)

    loop Every 60 seconds
        UI->>Cache: GET /api/market-data
        Cache-->>UI: JSON (40+ assets)
        UI->>UI: Update prices, flash animations
    end

    UI->>UI: User clicks asset card
    UI->>Cache: GET /api/chart-data/petrol?range=1M
    alt Yahoo Finance Asset
        Cache->>YF: yahooFinance.chart(symbol, range)
        YF-->>Cache: Historical OHLCV data
    else Fuel/Diamond Asset
        Cache->>Cache: Build from ParkPlus history + synthetic 52W
    end
    Cache-->>UI: Chart points array
```

---

## Data Sources & Fetch Methods

### Source Details

| Source               | URL                                                     | Method                                                | Data Extracted                                     | Assets                                              |
| -------------------- | ------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------- |
| **BankBazaar**       | `bankbazaar.com/gold-rate-tamil-nadu`                   | HTTP GET + Cheerio HTML parsing                       | Gold 22K/24K per gram (₹), daily change            | Gold 24K, Gold 22K                                  |
| **BankBazaar**       | `bankbazaar.com/silver-rate-tamil-nadu`                 | HTTP GET + Cheerio HTML parsing                       | Silver per gram (₹), daily change                  | Silver                                              |
| **ParkPlus.io**      | `parkplus.io/fuel-price/petrol-diesel-price-in-chennai` | HTTP GET + Regex JSON extraction from `__NEXT_DATA__` | Petrol/Diesel ₹/L, 10-day daily history with dates | Petrol, Diesel                                      |
| **MyPetrolPrice**    | `mypetrolprice.com/2/Petrol-price-in-Chennai`           | HTTP GET + Cheerio HTML parsing                       | 52-week high/low for petrol & diesel               | Petrol 52W, Diesel 52W                              |
| **KeralaGold**       | `keralagold.com/diamond-rate-india`                     | HTTP GET + Cheerio HTML parsing                       | Diamond per carat (₹), variant price range for 52W | Diamond                                             |
| **TradingEconomics** | `tradingeconomics.com/commodity/{slug}`                 | Native `https` GET + Cheerio HTML parsing             | Price, change, %change for 6 commodities           | Coal, Crude Oil, Copper, Steel, Platinum, Palladium |
| **Yahoo Finance**    | `yahoo-finance2` npm library                            | `yahooFinance.quote(symbol)` API                      | Price, change, 24h high/low, 52W high/low          | Indices, currencies, Gold/Silver 52W                |
| **Yahoo Finance**    | `yahoo-finance2` npm library                            | `yahooFinance.chart(symbol, options)` API             | Historical OHLCV time series                       | Chart data for Yahoo-sourced assets                 |

### Fetch Frequency

| Event                       | Frequency            | Details                                                                   |
| --------------------------- | -------------------- | ------------------------------------------------------------------------- |
| **Server startup**          | Once                 | Pre-warms cache with all 40+ assets                                       |
| **Auto-refresh (frontend)** | Every **60 seconds** | `useMarketData` hook polls `/api/market-data`                             |
| **Manual refresh**          | On button click      | User clicks "Refresh" → calls `/api/market-data/refresh` (bypasses cache) |
| **Cache expiry**            | Every **5 minutes**  | Server fetches fresh data from all sources when cache expires             |
| **Chart data cache**        | Every **30 minutes** | Per asset+range combination, cached independently                         |

### Rate Limiting Strategy

Yahoo Finance requests are **batched** to avoid rate limiting:

- **Batch size**: 8 symbols per batch
- **Delay between batches**: 3–5 seconds (randomized)
- **Total batches**: 5 (for 32 Yahoo symbols)
- **MyPetrolPrice**: Fetched **sequentially** (not in parallel) to avoid 429 errors

---

## Asset Categories

### 1. Commodities (10 assets)

| Asset         | ID          | Source           | Unit  | How Price is Obtained                              |
| ------------- | ----------- | ---------------- | ----- | -------------------------------------------------- |
| Gold (24K)    | `xau`       | BankBazaar TN    | ₹/g   | Scraped from Tamil Nadu gold rate page             |
| Gold (22K)    | `xau22k`    | BankBazaar TN    | ₹/g   | Scraped alongside 24K, ratio ≈ 0.953               |
| Silver        | `xag`       | BankBazaar TN    | ₹/g   | Scraped from Tamil Nadu silver rate page           |
| Platinum      | `platinum`  | TradingEconomics | $/oz  | Direct from TradingEconomics commodity page        |
| Palladium     | `palladium` | TradingEconomics | $/oz  | Direct from TradingEconomics commodity page        |
| Copper        | `copper`    | TradingEconomics | $/lb  | Direct from TradingEconomics commodity page        |
| Steel         | `steel`     | TradingEconomics | CNY/T | Direct from TradingEconomics commodity page        |
| Diamond (1ct) | `diamond`   | KeralaGold       | ₹/ct  | Scraped retail price per carat from KeralaGold.com |
| Coal          | `coal`      | TradingEconomics | $/ton | Direct from TradingEconomics commodity page        |
| Crude Oil     | `crude`     | TradingEconomics | $/bbl | Direct from TradingEconomics commodity page        |

**Unit Notes:**

- Platinum & Palladium: Displayed in native **USD/oz** from TradingEconomics (no INR conversion)
- Steel: Displayed in **CNY/T** (Chinese Yuan per metric ton)
- Gold/Silver 52W: Fetched from Yahoo (`GC=F`, `SI=F`), converted to ₹/g using live USD/INR rate

---

### 2. Indian Indices (8 assets)

| Index            | ID              | Yahoo Symbol | Description                               |
| ---------------- | --------------- | ------------ | ----------------------------------------- |
| Nifty 50         | `nifty50`       | `^NSEI`      | NSE benchmark index (50 large-cap stocks) |
| Sensex           | `sensex`        | `^BSESN`     | BSE benchmark index (30 large-cap stocks) |
| Nifty Bank       | `niftybank`     | `^NSEBANK`   | Banking sector index                      |
| Nifty IT         | `niftyit`       | `^CNXIT`     | Information Technology sector index       |
| Nifty 100        | `nifty100`      | `^CNX100`    | Top 100 companies by market cap           |
| Nifty Midcap 100 | `niftymidcap`   | `^NSEMDCP50` | Mid-cap companies index                   |
| Nifty Small Cap  | `niftysmallcap` | `^CNXSC`     | Small-cap companies index                 |
| Nifty Pharma     | `niftypharma`   | `^CNXPHARMA` | Pharmaceutical sector index               |

**Data Method**: All fetched via `yahooFinance.quote(symbol)` — returns real-time price, change, day high/low, and 52-week high/low.

---

### 3. Currencies (12 assets)

| Currency           | ID        | Yahoo Symbol | Flag |
| ------------------ | --------- | ------------ | ---- |
| US Dollar          | `usd-inr` | `USDINR=X`   | 🇺🇸   |
| Euro               | `eur-inr` | `EURINR=X`   | 🇪🇺   |
| British Pound      | `gbp-inr` | `GBPINR=X`   | 🇬🇧   |
| Japanese Yen       | `jpy-inr` | `JPYINR=X`   | 🇯🇵   |
| Chinese Yuan       | `cny-inr` | `CNYINR=X`   | 🇨🇳   |
| UAE Dirham         | `aed-inr` | `AEDINR=X`   | 🇦🇪   |
| Malaysian Ringgit  | `myr-inr` | `MYRINR=X`   | 🇲🇾   |
| Singapore Dollar   | `sgd-inr` | `SGDINR=X`   | 🇸🇬   |
| New Zealand Dollar | `nzd-inr` | `NZDINR=X`   | 🇳🇿   |
| Australian Dollar  | `aud-inr` | `AUDINR=X`   | 🇦🇺   |
| Thai Baht          | `thb-inr` | `THBINR=X`   | 🇹🇭   |
| Russian Ruble      | `rub-inr` | Computed     | 🇷🇺   |

**Special Case — Russian Ruble:**
`RUBINR=X` doesn't exist on Yahoo Finance. Instead, the server:

1. Fetches `RUB=X` (RUB/USD rate)
2. Computes `RUB/INR = USD_INR / RUB_USD`
3. Inverts 52W high/low accordingly

---

### 4. Global Indices (9 assets)

| Index              | ID            | Yahoo Symbol | Country      |
| ------------------ | ------------- | ------------ | ------------ |
| Dow Jones          | `dow`         | `^DJI`       | 🇺🇸 USA       |
| S&P 500            | `sp500`       | `^GSPC`      | 🇺🇸 USA       |
| NASDAQ             | `nasdaq`      | `^IXIC`      | 🇺🇸 USA       |
| Dow Futures        | `dow-futures` | `YM=F`       | 🇺🇸 USA       |
| NIKKEI 225         | `nikkei`      | `^N225`      | 🇯🇵 Japan     |
| Hang Seng          | `hangseng`    | `^HSI`       | 🇭🇰 Hong Kong |
| DAX                | `dax`         | `^GDAXI`     | 🇩🇪 Germany   |
| FTSE 100           | `ftse`        | `^FTSE`      | 🇬🇧 UK        |
| Shanghai Composite | `shanghai`    | `000001.SS`  | 🇨🇳 China     |

**Data Method**: All fetched via `yahooFinance.quote(symbol)`.

---

### 5. Fuel (2 assets)

| Fuel   | ID       | Primary Source        | 52W Source        | Unit |
| ------ | -------- | --------------------- | ----------------- | ---- |
| Petrol | `petrol` | ParkPlus.io (Chennai) | MyPetrolPrice.com | ₹/L  |
| Diesel | `diesel` | ParkPlus.io (Chennai) | MyPetrolPrice.com | ₹/L  |

**How Fuel Prices are Fetched:**

1. **ParkPlus.io** — Primary source for current price + 10-day history:
   - Fetches HTML page and extracts embedded `__NEXT_DATA__` JSON
   - Parses `"petrol":[...]` and `"diesel":[...]` arrays from the JSON
   - Each entry has `{ date, price, change }` — 10 days of daily data
   - Provides: current price, daily change, sparkline data, dated history for charts

2. **MyPetrolPrice.com** — 52-week high/low (secondary):
   - Fetched **sequentially** after ParkPlus (to avoid rate limiting)
   - Uses Cheerio to parse `span.highLowPrice_52_high/low` elements
   - Fetches petrol first, waits 2s, then fetches diesel

---

## API Endpoints

| Endpoint                                | Method | Description                                         | Cache                      |
| --------------------------------------- | ------ | --------------------------------------------------- | -------------------------- |
| `GET /api/market-data`                  | GET    | Returns all 40+ assets. Serves from cache if valid. | 5-min TTL                  |
| `GET /api/market-data/refresh`          | GET    | Force-refreshes all data, bypassing cache.          | Replaces cache             |
| `GET /api/chart-data/:assetId?range=1M` | GET    | Returns chart data points for a specific asset.     | 30-min TTL per asset+range |

### Chart Data Response Format

```json
{
  "points": [
    { "time": 1771353000000, "price": 100.8 },
    { "time": 1771266600000, "price": 100.8 }
  ],
  "range": "1M",
  "symbol": "petrol",
  "source": "scraped-cached"
}
```

### Market Data Response Format

```json
{
  "xau": {
    "price": 14942,
    "change": 0,
    "changePercent": 0,
    "high24h": 14942,
    "low24h": 14942,
    "week52High": 16278.8,
    "week52Low": 8258.88,
    "success": true,
    "source": "bankbazaar-tamil-nadu"
  },
  "petrol": {
    "price": 100.8,
    "change": -0.1,
    "changePercent": -0.099,
    "sparkline": [100.8, 100.85, ...],
    "history": [{ "date": "2026-02-18", "price": 100.8 }, ...],
    "week52High": 110.08,
    "week52Low": 94.76,
    "source": "parkplus-chennai"
  }
}
```

Supported chart ranges: `1D`, `1W`, `1M`, `3M`, `1Y`, `2Y`, `3Y`, `5Y`

---

## Caching Strategy

```mermaid
graph LR
    subgraph Market Data Cache
        A["Request arrives"] --> B{Cache valid?}
        B -->|"Yes (< 5 min old)"| C["Return cached data"]
        B -->|"No (expired)"| D["fetchAllAssets()"]
        D --> E["Store in cache"]
        E --> C
    end

    subgraph Chart Cache
        F["Chart request"] --> G{Chart cached?}
        G -->|"Yes (< 30 min old)"| H["Return cached chart"]
        G -->|"No"| I{Yahoo or Scraped?}
        I -->|"Yahoo"| J["yahooFinance.chart()"]
        I -->|"Fuel/Diamond"| K["Build from cache + synthetic"]
        J --> L["Store in chart cache"]
        K --> L
        L --> H
    end
```

| Cache       | TTL            | Storage              | Key                     |
| ----------- | -------------- | -------------------- | ----------------------- |
| Market Data | **5 minutes**  | In-memory object     | Single key (all assets) |
| Chart Data  | **30 minutes** | In-memory Map        | `${assetId}-${range}`   |
| Watchlist   | Permanent      | Browser localStorage | `marketpulse-watchlist` |

---

## Chart System

### Yahoo Finance Assets

Chart data is fetched directly from Yahoo Finance using `yahooFinance.chart()`:

- Provides genuine historical OHLCV data
- Supports all timeframes: 1D (5-min candles) to 5Y (daily candles)
- Gold/Silver charts: USD data converted to INR/gram using live exchange rate
- 22K Gold: Charts scaled by 22K/24K price ratio (~0.953)

### Fuel Charts (Petrol & Diesel)

Since no financial API provides Indian fuel price history, charts use a **hybrid approach**:

1. **Real data (1D–1W)**: ParkPlus 10-day daily history (date + price pairs stored in cache)
2. **Synthetic backfill (1M–5Y)**: Generated weekly price points using the 52-week high/low range
   - Starts from the midpoint of 52W range
   - Trends toward the first real data point using `Math.pow(progress, 0.6)` curve
   - Adds ±0.3% sinusoidal variation for realistic appearance

### Diamond Charts

Synthetic chart data generated from the 52-week price range (₹67,000 — ₹1,12,000):

- Daily points with sine/cosine variation for organic feel
- Trends upward toward current price
- Supports all timeframes

---

## Frontend Components

### Main Layout

| Component        | File                 | Purpose                                                                                         |
| ---------------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| `Header`         | `Header.tsx`         | Live clock, date, "Updated" timestamp, refresh button                                           |
| `MarketTicker`   | `MarketTicker.tsx`   | Scrolling top bar with all asset prices                                                         |
| `DesktopSidebar` | `DesktopSidebar.tsx` | Navigation: Dashboard, Commodities, Indian Indices, Global Indices, Currencies, Fuel, Watchlist |
| `BottomNav`      | `BottomNav.tsx`      | Mobile bottom navigation                                                                        |

### Data Display

| Component      | File               | Purpose                                                 |
| -------------- | ------------------ | ------------------------------------------------------- |
| `AssetCard`    | `AssetCard.tsx`    | Price card with sparkline, change %, day/52W range bars |
| `AssetTable`   | `AssetTable.tsx`   | Table view with sortable columns                        |
| `MainChart`    | `MainChart.tsx`    | Full interactive chart with range selector (1D–5Y)      |
| `PriceChart`   | `PriceChart.tsx`   | Recharts area chart with gradient fill                  |
| `Sparkline`    | `Sparkline.tsx`    | Mini SVG sparkline on each card                         |
| `SearchFilter` | `SearchFilter.tsx` | Asset search bar                                        |

### Feature Components

| Component          | File                   | Purpose                                       |
| ------------------ | ---------------------- | --------------------------------------------- |
| `WatchlistPanel`   | `WatchlistPanel.tsx`   | Favorite assets with alerts (localStorage)    |
| `GoldCalculator`   | `GoldCalculator.tsx`   | Calculate gold price for custom weight/purity |
| `CurrenciesTab`    | `CurrenciesTab.tsx`    | Currency pairs with country flags             |
| `GlobalIndicesTab` | `GlobalIndicesTab.tsx` | World indices with country flags              |

### Custom Hooks

| Hook            | File               | Purpose                                                         |
| --------------- | ------------------ | --------------------------------------------------------------- |
| `useMarketData` | `useMarketData.ts` | Fetches & polls market data every 60s, manages flash animations |
| `useWatchlist`  | `useWatchlist.ts`  | Watchlist state persisted in localStorage                       |
| `use-mobile`    | `use-mobile.tsx`   | Responsive breakpoint detection                                 |
| `use-toast`     | `use-toast.ts`     | Toast notification management                                   |

---

## How to Run

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9

### Quick Start

```bash
# 1. Clone and install dependencies
cd gold-market-pulse
npm install

# 2. Start both frontend and backend
npm run dev:full
```

This runs:

- **Backend**: `node server/index.js` → `http://localhost:3001`
- **Frontend**: `vite` → `http://localhost:8080`

### Alternative (manual)

```bash
# Terminal 1 — Backend
node server/index.js

# Terminal 2 — Frontend
npx vite --port 8080
```

### Available Scripts

| Script     | Command            | Description                           |
| ---------- | ------------------ | ------------------------------------- |
| `dev`      | `npm run dev`      | Frontend only (Vite dev server)       |
| `dev:full` | `npm run dev:full` | Frontend + Backend (via concurrently) |
| `build`    | `npm run build`    | Production build                      |
| `test`     | `npm run test`     | Run unit tests (Vitest)               |
| `lint`     | `npm run lint`     | ESLint check                          |

---

## Project Structure

```
gold-market-pulse/
├── server/
│   └── index.js              # Express backend (~1090 lines)
│                              #   ├── Yahoo Finance integration
│                              #   ├── BankBazaar scraper (Gold/Silver)
│                              #   ├── ParkPlus scraper (Fuel)
│                              #   ├── MyPetrolPrice scraper (52W)
│                              #   ├── KeralaGold scraper (Diamond)
│                              #   ├── TradingEconomics scraper (6 commodities)
│                              #   ├── Chart data handlers
│                              #   └── In-memory caching
├── src/
│   ├── App.tsx                # Root component with routing
│   ├── main.tsx               # Entry point
│   ├── pages/
│   │   ├── Index.tsx          # Main dashboard page (all tabs)
│   │   └── NotFound.tsx       # 404 page
│   ├── components/
│   │   ├── Header.tsx         # Top header with clock
│   │   ├── MarketTicker.tsx   # Scrolling price ticker
│   │   ├── DesktopSidebar.tsx # Left navigation
│   │   ├── AssetCard.tsx      # Individual asset card
│   │   ├── AssetTable.tsx     # Table view
│   │   ├── MainChart.tsx      # Interactive chart
│   │   ├── PriceChart.tsx     # Recharts chart
│   │   ├── Sparkline.tsx      # Mini sparkline SVG
│   │   ├── WatchlistPanel.tsx # Watchlist management
│   │   ├── GoldCalculator.tsx # Gold weight calculator
│   │   ├── CurrenciesTab.tsx  # Currency pairs view
│   │   ├── GlobalIndicesTab.tsx # World indices view
│   │   └── ui/               # shadcn/ui primitives (49 components)
│   ├── hooks/
│   │   ├── useMarketData.ts   # Market data polling hook
│   │   ├── useWatchlist.ts    # Watchlist persistence
│   │   ├── use-mobile.tsx     # Responsive detection
│   │   └── use-toast.ts       # Toast notifications
│   └── lib/
│       └── utils.ts           # Utility functions
├── docs/
│   └── README.md              # This documentation
├── package.json               # Dependencies & scripts
├── vite.config.ts             # Vite configuration
├── tailwind.config.ts         # TailwindCSS theme
├── tsconfig.json              # TypeScript configuration
└── index.html                 # HTML entry point
```

---

## Summary

MarketPulse combines **web scraping** (BankBazaar, ParkPlus, MyPetrolPrice, KeralaGold) with the **Yahoo Finance API** to deliver a unified real-time view of 40+ financial assets. The scraping approach is necessary for Indian-specific data (Tamil Nadu gold/silver prices, Chennai fuel prices, diamond rates) that isn't available through standard financial APIs.

The system is designed for **reliability** with:

- Multiple fallback sources (ParkPlus → MyPetrolPrice for fuel)
- In-memory caching to minimize external requests
- Rate-limited batching for Yahoo Finance
- Sequential fetching for rate-sensitive scrapers
- Synthetic chart data generation when historical data isn't available
- Native `https` + Cheerio scraping for TradingEconomics commodities

---

## 📸 Application Screenshots

### Dashboard — Commodities Overview

![Dashboard showing all commodities with real-time prices from TradingEconomics](images/dashboard-commodities.png)

### Chart Detail — Gold 22K Weekly View

![Gold 22K detailed chart with 1W timeframe, indices and fuel prices](images/chart-detail.png)

### Currencies — All 12 INR Pairs

![Currencies tab showing 12 INR pairs with day and 52-week ranges](images/currencies.png)
