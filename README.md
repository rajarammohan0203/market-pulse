# MarketPulse 📈

**A real-time financial market dashboard** that tracks **41+ assets** — commodities, Indian & global indices, currencies, and fuel prices — all in a premium dark-themed UI with interactive charts.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-06B6D4?logo=tailwindcss)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker)

---

## ✨ Features

- **41+ Live Assets** — Gold (22K/24K), Silver, Platinum, Palladium, Crude Oil, Coal, Copper, Steel, Diamond, Petrol, Diesel, Nifty 50, Sensex, S&P 500, NASDAQ, 12 currency pairs, and more
- **Interactive Charts** — 8 timeframes (1D, 1W, 1M, 3M, 1Y, 2Y, 3Y, 5Y) powered by Recharts
- **Real-Time Price Flashing** — Green/red flash animations on price changes
- **52-Week Range Bars** — Visual high/low indicators for every asset
- **Sparkline Mini-Charts** — Trend at a glance on each card
- **Scrolling Market Ticker** — Live price banner across the top
- **Watchlist & Alerts** — Favorite assets saved in localStorage
- **Grid/Table View Toggle** — Switch between card and table layouts
- **Gold Calculator** — Calculate price for custom weight/purity
- **Auto-Refresh** — Polls every 60 seconds + manual refresh button
- **Responsive Design** — Desktop sidebar + mobile bottom navigation

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Browser (:8080)                            │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌──────────────────┐  │
│  │  Header   │  │  Ticker   │  │  Sidebar   │  │ Asset Cards/Table│  │
│  └──────────┘  └──────────┘  └───────────┘  └──────────────────┘  │
│        │              │             │                │              │
│        └──────────────┴─────────────┴────────────────┘              │
│                               │                                     │
│                    useMarketData Hook                               │
│                   (polls every 60 seconds)                          │
└────────────────────────────────┬────────────────────────────────────┘
                                 │  HTTP (fetch)
                                 ▼
┌────────────────────────────────────────────────────────────────────┐
│                     Express API Server (:3001)                     │
│                                                                    │
│  GET /api/market-data          GET /api/chart-data/:id?range=1M   │
│         │                                │                         │
│    ┌────┴────┐                     ┌─────┴──────┐                  │
│    │  Cache   │ ◄─── 5-min TTL     │ Chart Cache │ ◄── 30-min TTL │
│    └────┬────┘                     └─────┬──────┘                  │
│         │ (on miss)                      │                         │
│    fetchAllAssets()              Yahoo / Cached+Synthetic           │
└─────────┬──────────────────────────────────────────────────────────┘
          │
          ▼
┌──────────────────────────────────────────────────────────────────┐
│                      External Data Sources                       │
│                                                                  │
│  ┌──────────────┐  ┌────────────┐  ┌───────────────────────┐    │
│  │  BankBazaar   │  │  ParkPlus   │  │  Yahoo Finance (API)  │    │
│  │  Gold/Silver  │  │  Fuel+Hist  │  │  Indices, Currencies  │    │
│  │  (Cheerio)    │  │  (JSON/RE)  │  │  (yahoo-finance2 npm) │    │
│  └──────────────┘  └────────────┘  └───────────────────────┘    │
│                                                                  │
│  ┌────────────────┐  ┌──────────────┐  ┌─────────────────────┐  │
│  │  MyPetrolPrice  │  │  KeralaGold   │  │ TradingEconomics    │  │
│  │  Fuel 52W H/L   │  │  Diamond ₹/ct │  │ Coal,Oil,Cu,Steel   │  │
│  │  (Cheerio)      │  │  (Cheerio)    │  │ Pt,Pd (https+cheer) │  │
│  └────────────────┘  └──────────────┘  └─────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 📡 Data Sources

| Source                   | Assets                                              | Method                                               | Fetch Frequency     |
| ------------------------ | --------------------------------------------------- | ---------------------------------------------------- | ------------------- |
| **BankBazaar.com**       | Gold 22K/24K, Silver (Tamil Nadu ₹/g)               | HTTP + Cheerio HTML scraping                         | Every 5 min (cache) |
| **ParkPlus.io**          | Petrol, Diesel (Chennai ₹/L) + 10-day history       | HTTP + JSON extraction from `__NEXT_DATA__`          | Every 5 min         |
| **MyPetrolPrice.com**    | Fuel 52-week high/low                               | HTTP + Cheerio scraping (sequential)                 | Every 5 min         |
| **KeralaGold.com**       | Diamond per carat (₹/ct)                            | HTTP + Cheerio scraping                              | Every 5 min         |
| **TradingEconomics.com** | Coal, Crude Oil, Copper, Steel, Platinum, Palladium | Native `https` + Cheerio HTML scraping               | Every 5 min         |
| **Yahoo Finance**        | Indices, currencies, Gold/Silver 52W                | `yahoo-finance2` npm API (batched 8/req, 3-5s delay) | Every 5 min         |

> **Note:** Platinum & Palladium are displayed in native **USD/oz** from TradingEconomics. Steel is displayed in **CNY/T**. Russian Ruble (RUB/INR) is computed from RUB/USD since RUBINR=X doesn't exist on Yahoo.

---

## 🛠️ Tech Stack

| Layer             | Technology                                   |
| ----------------- | -------------------------------------------- |
| **Frontend**      | React 18 · TypeScript · Vite 5               |
| **Styling**       | TailwindCSS 3 · shadcn/ui (Radix primitives) |
| **Charts**        | Recharts 2 (area charts with gradient fill)  |
| **State**         | TanStack React Query · Custom hooks          |
| **Routing**       | React Router DOM 6                           |
| **Backend**       | Node.js (ESM) · Express 5                    |
| **Data Fetching** | yahoo-finance2 · axios · cheerio             |
| **Icons**         | Lucide React                                 |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9
- **Docker** (optional, for containerized setup)

---

### Option 1: Local Setup (without Docker)

```bash
# 1. Clone the repository
git clone https://github.com/your-username/gold-market-pulse.git
cd gold-market-pulse

# 2. Install dependencies
npm install

# 3. Start both frontend + backend
npm run dev:full
```

This starts:

- **Frontend** → `http://localhost:8080` (Vite dev server)
- **Backend API** → `http://localhost:3001` (Express server)

Open `http://localhost:8080` in your browser.

#### Available Scripts

| Script     | Command            | Description                 |
| ---------- | ------------------ | --------------------------- |
| `dev`      | `npm run dev`      | Frontend only (Vite)        |
| `dev:full` | `npm run dev:full` | Frontend + Backend together |
| `build`    | `npm run build`    | Production build            |
| `test`     | `npm run test`     | Run unit tests (Vitest)     |
| `lint`     | `npm run lint`     | ESLint check                |

---

### Option 2: Docker Setup 🐳

The project includes a **multi-stage Dockerfile** following best practices:

```bash
# 1. Build the Docker image
docker build -t marketpulse .

# 2. Run the container
docker run -d \
  --name marketpulse \
  -p 8080:8080 \
  -p 3001:3001 \
  marketpulse
```

Open `http://localhost:8080` in your browser.

#### Docker Commands Reference

```bash
# Build with a specific tag
docker build -t marketpulse:v1.0 .

# Run in foreground (see logs)
docker run --rm -p 8080:8080 -p 3001:3001 marketpulse

# Run in background
docker run -d --name marketpulse -p 8080:8080 -p 3001:3001 marketpulse

# View logs
docker logs -f marketpulse

# Stop and remove
docker stop marketpulse && docker rm marketpulse

# Check health status
docker inspect --format='{{.State.Health.Status}}' marketpulse
```

#### Dockerfile Best Practices Used

| Practice              | Implementation                                                   |
| --------------------- | ---------------------------------------------------------------- |
| **Multi-stage build** | 3 stages: deps → builder → runner (smaller final image)          |
| **Layer caching**     | `package.json` copied first, `npm ci` cached when deps unchanged |
| **Non-root user**     | Container runs as `appuser:appgroup` (UID 1001)                  |
| **Minimal image**     | Only production deps + built assets in final stage               |
| **Health check**      | Pings `/api/market-data` every 30s                               |
| **Alpine base**       | `node:20-alpine` for smallest image size                         |
| **npm ci**            | Deterministic installs from lockfile                             |
| **Cache cleanup**     | `npm cache clean --force` after install                          |

---

## ✅ Verification & Testing

To verify the deployment health, API integrity, and chart data, run the included verification script:

```bash
node scripts/verify-deployment.js
```

**Checks Performed:**

- **Health Check:** Verifies Root URL serving HTML
- **Real-Time Data:** Checks 41+ assets for valid prices and 52-week high/low data
- **Charts:** Verifies 5-Year historical data fetching for key assets (Gold, Nifty 50, USD/INR, Petrol)

**Expected Output:**

```text
✅ Root URL (Dashboard) is reachable and serving HTML
✅ Market Data API is reachable (41 assets found)
✅ All assets have valid real-time price data
✅ Gold (24K) 5Y Chart: 52 points fetched in 134ms
✅ Nifty 50 5Y Chart: 60 points fetched in 66ms
✅ USD/INR 5Y Chart: 60 points fetched in 71ms
✅ Petrol (Chennai) 5Y Chart: 61 points fetched in 1ms
✅ 🎉 Verification SUCCESSFUL! All systems GO.
```

---

## 🛑 Stopping & Troubleshooting

### How to Stop the Application

**Docker:**

```bash
# Stop and remove the container
docker stop marketpulse && docker rm marketpulse
```

**Local Setup:**

- Press `Ctrl + C` in the terminal window(s) running the server/client.

### Checking Logs

**Docker:**

```bash
# View real-time logs
docker logs -f marketpulse

# View last 100 lines
docker logs --tail 100 marketpulse
```

**Local Setup:**

- Check the terminal output where you started `npm run dev:full`.

### Docker Troubleshooting

If the container is behaving unexpectedly:

1.  **Access the container shell:**

    ```bash
    docker exec -it marketpulse sh
    # Now you are inside the container. You can run:
    # wget -qO- http://localhost:3001/api/market-data  (Test API)
    # ls -la /app/dist                                  (Check frontend files)
    # exit                                              (Exit container)
    ```

2.  **Clean up Docker resources:**
    ```bash
    # Remove unused containers, networks, and images (dangling)
    docker system prune
    ```

---

## 📁 Project Structure

```
gold-market-pulse/
├── Dockerfile                 # Multi-stage production build
├── .dockerignore              # Files excluded from Docker context
├── package.json               # Dependencies & scripts
├── vite.config.ts             # Vite build configuration
├── tailwind.config.ts         # TailwindCSS theme & dark mode
├── server/
│   └── index.js               # Express backend (API + scraping)
├── src/
│   ├── App.tsx                # Root component with routing
│   ├── main.tsx               # Entry point
│   ├── pages/
│   │   └── Index.tsx          # Main dashboard (all tabs)
│   ├── components/
│   │   ├── Header.tsx         # Clock, date, refresh button
│   │   ├── MarketTicker.tsx   # Scrolling price banner
│   │   ├── DesktopSidebar.tsx # Navigation sidebar
│   │   ├── AssetCard.tsx      # Asset price card
│   │   ├── MainChart.tsx      # Interactive chart
│   │   ├── WatchlistPanel.tsx # Favorites panel
│   │   ├── GoldCalculator.tsx # Weight/purity calculator
│   │   └── ui/               # shadcn/ui primitives (49 components)
│   └── hooks/
│       ├── useMarketData.ts   # Data polling (60s interval)
│       └── useWatchlist.ts    # Watchlist persistence
└── docs/
    └── README.md              # Detailed technical documentation
```

---

## 📖 Detailed Documentation

For comprehensive technical documentation including:

- Complete data flow diagrams (Mermaid)
- All 40+ assets with Yahoo symbols
- Caching strategy details
- Chart system internals
- Frontend component breakdown

See **[docs/README.md](docs/README.md)**

---

## 📸 Application Screenshots

### Dashboard — Commodities Overview

![Dashboard showing all commodities with real-time prices from TradingEconomics](docs/images/dashboard-commodities.png)

### Chart Detail — Gold 22K Weekly View

![Gold 22K detailed chart with 1W timeframe, indices and fuel prices](docs/images/chart-detail.png)

### Currencies — All 12 INR Pairs

![Currencies tab showing 12 INR pairs with day and 52-week ranges](docs/images/currencies.png)

---

## 📄 License

This project is for educational and personal use.
