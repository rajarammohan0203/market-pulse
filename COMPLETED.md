> **Old setup notes.** This file describes an early version of the app. For the current version, see [README.md](README.md).

# Gold Market Pulse - Setup & Initialization

This project has been enhanced with a local proxy server to enable real-time data fetching from Google and Yahoo Finance, bypassing browser CORS restrictions.

## 🚀 Quick Start

1.  **Install Dependencies** (Frontend + Backend):

    ```bash
    npm install
    ```

2.  **Start Application** (Runs both Vite & Proxy Server):
    ```bash
    npm run dev:full
    ```

    - **Frontend**: http://localhost:8080 (or 5173/8081 depending on availability)
    - **Backend API**: http://localhost:3001/api/market-data

## 🏗️ Architecture

- **Frontend**: Vite + React + TypeScript
- **Backend Proxy**: Express.js server running on port 3001.
- **Data Source**:
  - Tries to fetch from **Google Finance** first (via HTML scraping).
  - Fallback to **Yahoo Finance** API if Google fails.
  - Updates every 5 seconds via `useMarketData` hook.

## 📂 Key Files

- `server/index.js`: The backend proxy implementation.
- `src/hooks/useMarketData.ts`: React hook that fetches from the local proxy.
- `package.json`: Updated with `dev:full` script using `concurrently`.
