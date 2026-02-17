# MarketPulse — Skills & Implementation Reference

This document provides a detailed technical breakdown of every feature, component, and pattern implemented in MarketPulse. Use this as a reference when prompting any AI model to enhance or extend the application.

---

## 1. Real-Time Mock Data Engine

### File: `src/hooks/useMarketData.ts`

**What it does:**
- Maintains an array of 30+ financial assets across 5 categories
- Simulates live price changes every 3 seconds (±0.5% random fluctuation)
- Generates 24-point sparkline data for each asset
- Tracks 24h high/low, open, previous close
- Sets a `flashDirection` ("up" | "down" | null) on each tick, reset after 600ms

**Key functions:**
- `generateSparkline(basePrice)` — creates 24 random price points around a base
- `fluctuatePrice(currentPrice)` — applies ±0.5% random change
- `useMarketData()` — React hook returning `Asset[]`, auto-updating via `setInterval`

**Asset categories:**
- `commodities`: Gold (24K) ₹/g, Silver ₹/g, Platinum ₹/g, Coal $/ton, Crude Oil $/bbl
- `indices`: Nifty 50, Sensex, Nifty IT, Nifty Bank, Nifty 100, Nifty Midcap 100, Nifty Small Cap, Nifty Pharma
- `fuel`: Petrol ₹/L, Diesel ₹/L (only updates 5% of ticks)
- `currencies`: USD/INR, EUR/INR, GBP/INR, JPY/INR, CNY/INR, RUB/INR, AED/INR
- `global-indices`: GIFT NIFTY, Dow Jones, Dow Futures, S&P 500, NASDAQ, NIKKEI 225, Hang Seng, DAX, FTSE 100, Shanghai Composite

**To replace with real API:**
1. Keep the `Asset` interface unchanged
2. Replace `setInterval` tick with TanStack Query polling or WebSocket
3. Map API response to the same `Asset` shape

---

## 2. Watchlist & Price Alerts

### File: `src/hooks/useWatchlist.ts`

**What it does:**
- Manages a `Set<string>` of starred asset IDs
- Manages an array of `PriceAlert` objects
- Persists both to `localStorage`

**Exposed API:**
```typescript
{
  watchlist: Set<string>,
  toggleWatchlist: (assetId: string) => void,
  isInWatchlist: (assetId: string) => boolean,
  alerts: PriceAlert[],
  addAlert: (alert: { assetId, assetName, targetPrice, direction }) => void,
  removeAlert: (alertId: string) => void,
}
```

**Price Alert structure:**
```typescript
{
  id: string,           // crypto.randomUUID()
  assetId: string,
  assetName: string,
  targetPrice: number,
  direction: "above" | "below",
  active: boolean,
  createdAt: Date,
}
```

**To enhance:**
- Add alert triggering logic (compare current price vs target in a useEffect)
- Add toast/push notifications when alert triggers
- Move to database (Lovable Cloud) for cross-device sync

---

## 3. Market Ticker (Scrolling Top Bar)

### File: `src/components/MarketTicker.tsx`

**What it does:**
- Renders a horizontally scrolling bar at the top of the viewport
- Shows key assets: Nifty 50, Sensex, Gold, Silver, Petrol, Diesel, Crude Oil, Coal
- Uses CSS `@keyframes ticker-scroll` for infinite loop animation
- Content is duplicated (rendered twice) to create seamless infinite scroll
- Green text + TrendingUp icon for positive change, Red + TrendingDown for negative

**Styling:**
- Background: `bg-card/80 backdrop-blur-md`
- Fixed position, full width, `z-50`
- Animation speed: 30s linear infinite

---

## 4. Asset Cards (Bento Grid)

### File: `src/components/AssetCard.tsx`

**What it does:**
- Displays a single asset as a card in the grid
- Shows: name, symbol, price, unit, change%, sparkline, high/low bar
- Star button to toggle watchlist membership
- Flash animation on price change (green/red background pulse)

**Props:** `{ asset: Asset, onClick: () => void, isStarred: boolean, onToggleStar: () => void }`

**Visual elements:**
- Sparkline SVG in top-right area
- High/Low progress bar: a thin bar showing where current price sits between 24h low and high
- Badge showing +X.XX% or -X.XX% with color coding

---

## 5. Asset Table

### File: `src/components/AssetTable.tsx`

**What it does:**
- Renders all filtered assets in a table format
- Columns: Asset (name + symbol), Price, Change, Change%, 24h High, 24h Low, Trend (sparkline)
- Sticky header
- Clickable rows to select asset for chart view
- Horizontally scrollable on mobile via `overflow-x-auto`

---

## 6. Sparkline

### File: `src/components/Sparkline.tsx`

**What it does:**
- Pure SVG sparkline (no chart library)
- Takes `data: number[]` and renders a polyline
- Auto-scales to fit the SVG viewBox
- Color: green if trending up (last > first), red if down

**Props:** `{ data: number[], width?: number, height?: number, className?: string }`

---

## 7. Main Interactive Chart

### File: `src/components/MainChart.tsx`

**What it does:**
- Full-width Recharts AreaChart for the selected asset
- Time range buttons: 1D, 1W, 1M, 3M, 1Y, 5Y
- Generates mock historical data based on selected range with appropriate volatility
- Shows: asset name, current price, change, change%, All-Time High
- Gradient fill (green for positive, red for negative trend)
- Custom tooltip with date and formatted price

**Data generation per range:**
| Range | Points | Volatility | Format       |
| ----- | ------ | ---------- | ------------ |
| 1D    | 48     | 0.1%       | HH:mm        |
| 1W    | 7×24   | 0.15%      | ddd HH:mm    |
| 1M    | 30     | 0.3%       | MMM dd       |
| 3M    | 90     | 0.4%       | MMM dd       |
| 1Y    | 365    | 0.5%       | MMM dd       |
| 5Y    | 260×5  | 0.6%       | MMM yyyy     |

---

## 8. Global Indices Tab

### File: `src/components/GlobalIndicesTab.tsx`

**What it does:**
- Dedicated view for international stock indices
- Table layout with flag emoji, name, symbol, price, change, change%, sparkline
- Click to select for detailed chart view
- Indices: GIFT NIFTY, Dow Jones, Dow Futures, S&P 500, NASDAQ, NIKKEI, Hang Seng, DAX, FTSE, Shanghai

---

## 9. Currencies Tab

### File: `src/components/CurrenciesTab.tsx`

**What it does:**
- Forex dashboard showing global currencies converted to INR
- Table with flag, currency name, symbol, rate (₹), change%, sparkline
- Currencies: USD, EUR, GBP, JPY, CNY, RUB, AED
- Click to select for chart view

---

## 10. Watchlist Panel

### File: `src/components/WatchlistPanel.tsx`

**What it does:**
- Shows all starred/favorited assets in a list
- Each item shows: name, price, change%, remove button
- Price alert creation form: select asset, enter target price, choose direction
- Alert list: shows all active alerts with status badges
- Delete alert button per item

---

## 11. Navigation Components

### Desktop Sidebar (`src/components/DesktopSidebar.tsx`)
- Vertical nav with icon + label for each category
- Active state with primary color highlight
- Categories: Dashboard, Indices, Global Indices, Currencies, Fuel, Watchlist
- Hidden on mobile (`hidden md:flex`)

### Bottom Nav (`src/components/BottomNav.tsx`)
- Fixed bottom bar with 5-6 icon tabs
- Active tab indicator (primary color)
- Visible only on mobile (`md:hidden`)
- iPhone-style design with safe area padding

---

## 12. City-Based Metal Pricing

### File: `src/components/CitySelector.tsx`
- Dropdown select with 15+ Indian cities
- Cities include: Mumbai, Delhi, Bangalore, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow, Chandigarh, Bhopal, Patna, Kochi, Coimbatore

### File: `src/components/PriceCard.tsx`
- Shows Gold (24K, 22K, 18K) prices per gram and per 8 grams
- Shows Silver price per gram and per kg
- Prices vary by city (offset applied to base rate)

### File: `src/components/MetalTabs.tsx`
- Tab switcher: Gold | Silver | Platinum
- Each tab renders relevant PriceCards

---

## 13. Gold Calculator

### File: `src/components/GoldCalculator.tsx`
- Two calculation modes: Weight → Amount, Amount → Weight
- Purity options: 24K, 22K, 18K
- Uses current gold price from data
- Real-time calculation on input change

---

## 14. Search & Filter

### File: `src/components/SearchFilter.tsx`
- Text input with search icon
- Filters assets by name or symbol (case-insensitive)
- Applied to current category view

---

## 15. Design System Tokens

### File: `src/index.css`

All colors use HSL format in CSS custom properties:

```
--background, --foreground, --card, --card-foreground
--primary, --primary-foreground
--secondary, --secondary-foreground
--muted, --muted-foreground
--accent, --accent-foreground
--destructive, --destructive-foreground
--border, --input, --ring
--positive, --negative (for price direction)
--gold, --silver (for metal accents)
--chart-1 through --chart-5
```

### File: `tailwind.config.ts`

Custom extensions:
- Colors mapped from CSS vars: `positive`, `negative`, `gold`, `silver`
- Animation: `ticker-scroll` keyframe
- Font: `mono: ["JetBrains Mono", ...]`

---

## 16. Page Orchestration

### File: `src/pages/Index.tsx`

**State management:**
- `activeCategory`: which tab is selected
- `selectedAsset`: which asset's chart to show
- `search`: search filter text
- `viewMode`: "grid" or "table"
- `showWatchlist`: whether watchlist panel is visible

**Filtering logic:**
- Dashboard ("all"): shows commodities + indices + fuel (excludes currencies and global-indices)
- Specific category: filters by that category
- Search: additional name/symbol filter on top

**Conditional rendering:**
- `showWatchlist` → WatchlistPanel
- `global-indices` → GlobalIndicesTab + MainChart
- `currencies` → CurrenciesTab + MainChart
- default → SearchFilter + AssetCards/AssetTable + MainChart

---

## Architecture Patterns

### State Flow
```
User clicks tab → setActiveCategory → useMemo filters assets → re-render cards/table
User clicks card → setSelectedAsset → MainChart receives live data via assets.find()
User stars asset → toggleWatchlist → localStorage update → watchlist Set updates
User creates alert → addAlert → localStorage update → alerts array updates
Price tick (3s) → setAssets → all components re-render with new prices
```

### Styling Pattern
- All components use Tailwind utility classes
- Colors reference CSS variables via Tailwind config: `text-positive`, `bg-card`, `border-border`
- No hardcoded colors in components
- Dark mode is the default and only theme currently

### Component Composition
- Small, focused components (single responsibility)
- Props-driven (no internal data fetching in display components)
- Hooks handle all state and data logic
- Shadcn/UI primitives for consistent UI patterns

---

## How to Extend This App

### Add a new asset:
1. Add entry to `initialAssets` in `useMarketData.ts`
2. It will automatically appear in the relevant category tab

### Add a new category:
1. Add to `AssetCategory` type in `useMarketData.ts`
2. Add tab entry in `DesktopSidebar.tsx` and `BottomNav.tsx`
3. Add conditional render in `Index.tsx`

### Connect real API:
1. Create a new hook (e.g., `useRealMarketData.ts`)
2. Use TanStack Query with appropriate polling intervals
3. Map API response to `Asset` interface
4. Replace `useMarketData()` call in `Index.tsx`

### Add authentication:
1. Enable Lovable Cloud
2. Create users table and auth flow
3. Move watchlist/alerts from localStorage to database
4. Add login/signup pages

### Add notifications:
1. Integrate Service Worker for push notifications
2. Add alert checking logic in `useEffect` that compares current prices to alert targets
3. Trigger toast (sonner) and/or push notification when alert conditions are met
