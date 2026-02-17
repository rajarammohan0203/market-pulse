# MarketPulse — Real-Time Financial Market Monitor

A high-performance, mobile-responsive real-time market monitoring web application built with React, Vite, TypeScript, Tailwind CSS, and Shadcn/UI. Styled as a premium financial terminal combining Bloomberg-style data density with Apple-inspired minimalist aesthetics.

**Live Preview:** [MarketPulse](https://id-preview--69a58211-dffd-4d3c-829c-6738337be7d7.lovable.app)

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Features](#features)
5. [Design System](#design-system)
6. [Data Layer](#data-layer)
7. [Component Architecture](#component-architecture)
8. [Navigation System](#navigation-system)
9. [Responsiveness](#responsiveness)
10. [How to Run](#how-to-run)
11. [Future Enhancements](#future-enhancements)

---

## Overview

MarketPulse is a fintech dashboard application that tracks real-time prices across multiple asset classes:

- **Metals**: Gold (24K), Silver, Platinum
- **Indian Indices**: Nifty 50, Sensex, Nifty IT, Nifty Bank, Nifty 100, Nifty Midcap 100, Nifty Small Cap, Nifty Pharma
- **Energy**: Coal, Crude Oil
- **Fuel**: Petrol, Diesel (India context, ₹/L)
- **Global Currencies**: USD, EUR, GBP, JPY, CNY, RUB, AED — all converted to INR in real-time
- **Global Indices**: GIFT NIFTY, Dow Jones, Dow Futures, S&P 500, NASDAQ, NIKKEI 225, Hang Seng, DAX, FTSE 100, Shanghai Composite

The app simulates live market data with ±0.5% price fluctuations every 3 seconds, producing realistic green/red flash animations on price changes.

---

## Tech Stack

| Layer          | Technology                                      |
| -------------- | ----------------------------------------------- |
| Framework      | React 18 + Vite                                 |
| Language       | TypeScript                                      |
| Styling        | Tailwind CSS + CSS Variables (HSL tokens)       |
| UI Components  | Shadcn/UI (Radix primitives)                    |
| Charts         | Recharts (AreaChart, sparklines)                |
| Icons          | Lucide React                                    |
| Data Fetching  | TanStack React Query (available, not yet wired) |
| Routing        | React Router DOM v6                             |
| Font           | JetBrains Mono (numerical data), system sans    |
| State          | React hooks + localStorage persistence          |

---

## Project Structure

```
src/
├── main.tsx                    # App entry point
├── App.tsx                     # Router + providers setup
├── App.css                     # Minimal global styles
├── index.css                   # Design system tokens (HSL variables, animations)
├── vite-env.d.ts
│
├── pages/
│   ├── Index.tsx               # Main dashboard page (orchestrates all components)
│   └── NotFound.tsx            # 404 page
│
├── hooks/
│   ├── useMarketData.ts        # Core data engine — mock price simulation
│   ├── useWatchlist.ts         # Watchlist + price alerts (localStorage)
│   └── use-mobile.tsx          # Mobile breakpoint detection
│
├── components/
│   ├── MarketTicker.tsx        # Infinite scrolling top bar (Nifty, Sensex, Gold, etc.)
│   ├── Header.tsx              # App header with branding
│   ├── DesktopSidebar.tsx      # Left sidebar navigation (desktop only)
│   ├── BottomNav.tsx           # iPhone-style bottom tab bar (mobile only)
│   ├── NavLink.tsx             # Reusable sidebar nav item
│   │
│   ├── AssetCard.tsx           # Bento-grid price card (price, change%, sparkline, high/low bar, star)
│   ├── AssetTable.tsx          # Sortable data table with sticky headers
│   ├── Sparkline.tsx           # Lightweight SVG mini-chart (24h trend)
│   ├── MainChart.tsx           # Interactive AreaChart with time range filters (1D–5Y)
│   │
│   ├── PriceCard.tsx           # Metal price display card (Gold 24K/22K/18K, Silver)
│   ├── PriceChart.tsx          # Historical price chart with range selector
│   ├── MetalTabs.tsx           # Gold / Silver / Platinum tab switcher
│   ├── CitySelector.tsx        # City dropdown for regional pricing
│   ├── GoldCalculator.tsx      # Weight ↔ Amount converter for gold
│   │
│   ├── SearchFilter.tsx        # Search input to filter assets by name/symbol
│   ├── GlobalIndicesTab.tsx    # Dedicated global indices dashboard
│   ├── CurrenciesTab.tsx       # Forex dashboard with INR conversion
│   ├── WatchlistPanel.tsx      # Starred assets + price alert management
│   ├── TrendingNews.tsx        # Placeholder for financial news feed
│   │
│   └── ui/                     # Shadcn/UI component library (40+ components)
│       ├── button.tsx
│       ├── card.tsx
│       ├── tabs.tsx
│       ├── table.tsx
│       ├── dialog.tsx
│       ├── badge.tsx
│       ├── scroll-area.tsx
│       ├── select.tsx
│       ├── separator.tsx
│       ├── progress.tsx
│       ├── skeleton.tsx
│       ├── tooltip.tsx
│       ├── toast.tsx / toaster.tsx
│       ├── ... (accordion, alert-dialog, avatar, breadcrumb, calendar,
│       │        carousel, chart, checkbox, collapsible, command, context-menu,
│       │        drawer, dropdown-menu, form, hover-card, input, input-otp,
│       │        label, menubar, navigation-menu, pagination, popover,
│       │        radio-group, resizable, sheet, sidebar, slider, sonner,
│       │        switch, textarea, toggle, toggle-group)
│       └── use-toast.ts
│
├── lib/
│   └── utils.ts                # cn() utility for className merging
│
└── test/
    ├── setup.ts                # Vitest setup
    └── example.test.ts         # Example test
```

---

## Features

### 1. Real-Time Market Ticker (Top Bar)
- **Component:** `MarketTicker.tsx`
- Infinite horizontal scrolling bar at the top of the page
- Shows live prices for key assets: Nifty 50, Sensex, Gold, Silver, Petrol, Diesel, Crude Oil, Coal
- Green/red color coding based on price direction
- Uses CSS `@keyframes ticker-scroll` animation for smooth infinite loop
- Duplicated content ensures seamless looping

### 2. Asset Price Cards (Bento Grid)
- **Component:** `AssetCard.tsx`
- Displays: asset name, symbol, current price, unit, % change
- Embedded `Sparkline` SVG for 24-hour trend visualization
- High/Low progress bar showing current price position within daily range
- Star ★ toggle button for adding to watchlist
- Flash animation: background briefly flashes green (price up) or red (price down) on each tick
- Responsive grid: 1 col (mobile) → 2 col (sm) → 3 col (lg) → 4 col (xl)

### 3. Interactive Main Chart
- **Component:** `MainChart.tsx`
- Full-width `recharts` AreaChart with gradient fill
- Time range selector buttons: **1D, 1W, 1M, 3M, 1Y, 5Y**
- Data generation uses range-specific volatility for realistic simulation
- Displays current price, change amount, change %, and **All-Time High (ATH)**
- Custom tooltip showing date and price on hover
- Gradient: green for positive trend, red for negative

### 4. Sparkline Mini-Charts
- **Component:** `Sparkline.tsx`
- Pure SVG implementation (no library dependency)
- 24-point trend line
- Color: green if last price > first price, red otherwise
- Used inside `AssetCard` and table rows

### 5. Data Table View
- **Component:** `AssetTable.tsx`
- Sortable columns: Name, Price, Change, Change%, 24h High, 24h Low, Trend
- Sticky header for scroll persistence
- Horizontally scrollable on mobile
- Toggle between Grid view and Table view via buttons

### 6. Search & Filter
- **Component:** `SearchFilter.tsx`
- Real-time search by asset name or symbol
- Filters the currently active category

### 7. Watchlist & Favorites
- **Hook:** `useWatchlist.ts`
- **Panel:** `WatchlistPanel.tsx`
- Star ★ any asset to add to personal watchlist
- Persisted in `localStorage` (survives page reload)
- Dedicated "Watchlist" tab in both sidebar and bottom nav
- Shows all starred assets with current prices

### 8. Price Alerts
- **Hook:** `useWatchlist.ts` (alerts state)
- **UI:** `WatchlistPanel.tsx`
- Create alerts: choose asset → set target price → set direction (Above/Below)
- Alerts stored in `localStorage`
- Alert list shows: asset name, target, direction, status badge
- Delete alerts individually

### 9. Global Currencies → INR Dashboard
- **Component:** `CurrenciesTab.tsx`
- Dedicated tab showing 7 major currencies converted to INR
- Currencies tracked: USD, EUR, GBP, JPY, CNY, RUB, AED
- Each row shows: flag emoji, currency name, symbol, rate in ₹, change%, sparkline
- Click any currency to open its detailed chart

### 10. Global Indices Dashboard
- **Component:** `GlobalIndicesTab.tsx`
- Dedicated tab for international stock indices
- Indices tracked: GIFT NIFTY, Dow Jones, Dow Futures, S&P 500, NASDAQ, NIKKEI 225, Hang Seng, DAX, FTSE 100, Shanghai Composite
- Each row shows: flag emoji, index name, price, change, change%, sparkline
- Click any index to open its detailed chart

### 11. Multi-City Gold/Silver Pricing
- **Component:** `CitySelector.tsx` + `PriceCard.tsx`
- Dropdown to select from 15+ Indian cities
- Shows Gold 24K, 22K, 18K prices per gram and per 8 grams
- Shows Silver price per gram and per kg
- City-specific price variations applied to base rates

### 12. Gold Calculator
- **Component:** `GoldCalculator.tsx`
- Two modes: Weight → Amount, Amount → Weight
- Purity selector: 24K, 22K, 18K
- Real-time calculation based on current gold price

### 13. Metal Tabs
- **Component:** `MetalTabs.tsx`
- Switch between Gold, Silver, and Platinum views
- Each tab shows relevant price cards and historical chart

### 14. Historical Price Charts
- **Component:** `PriceChart.tsx`
- Range selector: 1M, 3M, 6M, 1Y, 5Y
- Recharts AreaChart with responsive container
- Gradient fill matching the design system

### 15. Dual Navigation System
- **Desktop Sidebar** (`DesktopSidebar.tsx`):
  - Vertical icon + label navigation
  - Categories: Dashboard, Indices, Global Indices, Currencies, Fuel, Watchlist
  - Active state highlighting
  - Collapsible design
- **Mobile Bottom Nav** (`BottomNav.tsx`):
  - iPhone-style tab bar fixed to bottom
  - 5 primary tabs with icons
  - Active tab indicator
  - Hidden on desktop (md: breakpoint)

---

## Design System

### Color Tokens (HSL in `index.css`)

```css
:root {
  --background: 220 20% 4%;        /* Deep dark background */
  --foreground: 210 20% 92%;       /* Light text */
  --card: 220 18% 7%;              /* Card backgrounds */
  --primary: 152 60% 48%;          /* Emerald green (main accent) */
  --positive: 142 76% 46%;         /* Green for price up */
  --negative: 0 84% 60%;           /* Red for price down */
  --gold: 43 96% 56%;              /* Gold accent */
  --silver: 210 10% 70%;           /* Silver accent */
  --muted: 220 14% 12%;            /* Muted backgrounds */
  --border: 220 13% 15%;           /* Border color */
  --accent: 217 30% 18%;           /* Accent backgrounds */
}
```

### Typography
- **Numerical data:** `JetBrains Mono` (monospace, high readability for prices)
- **UI text:** System sans-serif stack via Tailwind

### Animations
- `ticker-scroll`: Infinite horizontal scroll for market ticker
- `flash-up` / `flash-down`: Brief green/red background flash on price change (600ms)
- Standard Tailwind transitions for hover/focus states

### Tailwind Config Extensions
- Custom colors mapped to CSS variables: `positive`, `negative`, `gold`, `silver`
- Custom animation keyframes: `ticker-scroll`
- Font family: `mono: ["JetBrains Mono", ...]`

---

## Data Layer

### `useMarketData.ts` — Core Data Engine

**Purpose:** Provides simulated real-time market data for all tracked assets.

**How it works:**
1. **Initialization:** Creates 30+ assets with base prices, generates a 24-point sparkline for each
2. **Tick cycle:** Every 3 seconds, each asset's price fluctuates by ±0.5%
3. **Flash direction:** Each tick sets `flashDirection` to `"up"` or `"down"`, which resets to `null` after 600ms
4. **Fuel exception:** Fuel prices (Petrol, Diesel) only change 5% of the time (simulating daily government updates)

**Asset interface:**
```typescript
interface Asset {
  id: string;              // Unique identifier (e.g., "xau", "nifty50")
  name: string;            // Display name (e.g., "Gold (24K)")
  symbol: string;          // Ticker symbol (e.g., "XAU")
  category: AssetCategory; // "commodities" | "indices" | "fuel" | "currencies" | "global-indices"
  price: number;           // Current price
  prevPrice: number;       // Previous tick price (for change calculation)
  change: number;          // Absolute change from prevPrice
  changePercent: number;   // Percentage change
  high24h: number;         // 24-hour high
  low24h: number;          // 24-hour low
  open: number;            // Opening price
  prevClose: number;       // Previous close
  sparkline: number[];     // 24-point price history array
  unit: string;            // Display unit (e.g., "₹/g", "$/bbl", "pts")
  flashDirection: "up" | "down" | null;  // Current flash state
  flag?: string;           // Country flag emoji (for currencies/global indices)
}
```

**Categories:**
| Category         | Assets                                                    |
| ---------------- | --------------------------------------------------------- |
| `commodities`    | Gold, Silver, Platinum, Coal, Crude Oil                   |
| `indices`        | Nifty 50, Sensex, Nifty IT, Bank, 100, Midcap, SmallCap, Pharma |
| `fuel`           | Petrol, Diesel                                            |
| `currencies`     | USD/INR, EUR/INR, GBP/INR, JPY/INR, CNY/INR, RUB/INR, AED/INR |
| `global-indices` | GIFT NIFTY, Dow, S&P 500, NASDAQ, NIKKEI, Hang Seng, DAX, FTSE, Shanghai |

### `useWatchlist.ts` — Personalization Layer

**Purpose:** Manages user's favorite assets and price alerts.

**Storage:** `localStorage` with keys `"watchlist"` and `"price-alerts"`

**Watchlist:** Set of asset IDs — toggle on/off, persisted across sessions

**Price Alerts:**
```typescript
interface PriceAlert {
  id: string;           // UUID
  assetId: string;      // Which asset to monitor
  assetName: string;    // Display name
  targetPrice: number;  // Alert trigger price
  direction: "above" | "below";  // Trigger direction
  active: boolean;      // Is alert active
  createdAt: Date;      // When created
}
```

---

## Component Architecture

### Page Composition (`Index.tsx`)

```
┌─────────────────────────────────────────────┐
│              MarketTicker (top bar)          │
├──────────┬──────────────────────────────────┤
│          │                                  │
│ Desktop  │   Main Content Area              │
│ Sidebar  │   ┌──────────────────────┐       │
│          │   │ Search + View Toggle │       │
│ - Dash   │   └──────────────────────┘       │
│ - Indices│   ┌──────────────────────┐       │
│ - Global │   │ Asset Cards (Grid)   │       │
│ - Forex  │   │ or Asset Table       │       │
│ - Fuel   │   └──────────────────────┘       │
│ - Watch  │   ┌──────────────────────┐       │
│          │   │ Main Chart           │       │
│          │   └──────────────────────┘       │
├──────────┴──────────────────────────────────┤
│         BottomNav (mobile only)             │
└─────────────────────────────────────────────┘
```

### Data Flow
```
useMarketData() → assets[] (updates every 3s)
       │
       ├──→ MarketTicker (top bar display)
       ├──→ filtered[] (by category + search) → AssetCard[] or AssetTable
       ├──→ liveSelected → MainChart (detailed view)
       ├──→ GlobalIndicesTab (filtered by category)
       ├──→ CurrenciesTab (filtered by category)
       └──→ WatchlistPanel (filtered by watchlist set)
```

---

## Navigation System

### Tab Categories
| Tab             | Sidebar Icon | Bottom Nav | Content                          |
| --------------- | ------------ | ---------- | -------------------------------- |
| Dashboard (all) | LayoutGrid   | Home       | Commodities + Indices + Fuel     |
| Indices         | BarChart3    | BarChart3  | Indian stock indices only        |
| Global Indices  | Globe        | Globe      | International indices            |
| Currencies      | DollarSign   | DollarSign | Forex rates in INR               |
| Fuel            | Fuel         | Fuel       | Petrol & Diesel                  |
| Watchlist       | Star         | Star       | User's starred assets + alerts   |

---

## Responsiveness

| Breakpoint | Layout                                      |
| ---------- | ------------------------------------------- |
| < 768px    | Single column, bottom nav, no sidebar       |
| 768px+     | Sidebar + main content, no bottom nav       |
| 1024px+    | 3-column grid for cards                     |
| 1280px+    | 4-column grid for cards                     |

- All tables use `overflow-x-auto` for horizontal scrolling on mobile
- Cards use responsive grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`
- Bottom nav is hidden on `md:` and above
- Sidebar is hidden below `md:`

---

## How to Run

```bash
# Clone the repository
git clone <YOUR_GIT_URL>
cd <YOUR_PROJECT_NAME>

# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

---

## Future Enhancements

These features are planned or can be added:

### Data & API
- [ ] Connect to real-time APIs (GoldAPI, ExchangeRate API, NSE API)
- [ ] Replace mock data with WebSocket feeds for sub-second updates
- [ ] TanStack Query integration with 10s polling for stocks, 12h cache for fuel
- [ ] Server-side price history storage for accurate 5Y charts

### Features
- [ ] Push notification price alerts (via Service Worker)
- [ ] Portfolio tracker — add holdings, track P&L
- [ ] News feed integration (RSS or API)
- [ ] Multi-city gold price comparison table
- [ ] Currency converter calculator
- [ ] Export data to CSV/PDF
- [ ] Dark/Light mode toggle (tokens already support it)

### Technical
- [ ] Lovable Cloud backend for persistent user data (watchlists, alerts)
- [ ] User authentication (login/signup)
- [ ] TradingView Lightweight Charts for advanced charting
- [ ] PWA support (offline caching, install prompt)
- [ ] Performance optimization with React.memo and virtualized lists
- [ ] E2E tests with Playwright

---

## Dependencies

| Package                    | Version  | Purpose                          |
| -------------------------- | -------- | -------------------------------- |
| react                      | ^18.3.1  | UI framework                     |
| react-dom                  | ^18.3.1  | DOM rendering                    |
| react-router-dom           | ^6.30.1  | Client-side routing              |
| recharts                   | ^2.15.4  | Charts and data visualization    |
| lucide-react               | ^0.462.0 | Icon library                     |
| @tanstack/react-query      | ^5.83.0  | Data fetching (ready to wire)    |
| tailwind-merge             | ^2.6.0   | Tailwind class merging           |
| tailwindcss-animate        | ^1.0.7   | Tailwind animation utilities     |
| class-variance-authority   | ^0.7.1   | Component variant management     |
| clsx                       | ^2.1.1   | Conditional classnames           |
| sonner                     | ^1.7.4   | Toast notifications              |
| zod                        | ^3.25.76 | Schema validation                |
| react-hook-form            | ^7.61.1  | Form management                  |
| date-fns                   | ^3.6.0   | Date utilities                   |
| vaul                       | ^0.9.9   | Drawer component                 |
| cmdk                       | ^1.1.1   | Command palette                  |
| embla-carousel-react       | ^8.6.0   | Carousel component               |
| react-resizable-panels     | ^2.1.9   | Resizable panel layouts          |
| next-themes                | ^0.3.0   | Theme management                 |

---

## License

Private project. All rights reserved.
