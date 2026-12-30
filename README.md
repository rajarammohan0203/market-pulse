# MarketPulse 📈

**One free dashboard for your money and the markets, made easy for beginners.** Live prices of shares, gold, funds and currencies, your own stocks with profit and loss, planners for goals and loans, and news from official sources. No login, no ads. Made for India first, and useful for people in the US, Ireland, Germany and the Netherlands.

![The MarketPulse dashboard with prices, world markets and my stocks](docs/images/dashboard.png)

**On this page:** [What it does](#what-it-does) · [How it works](#how-it-works) · [Tech stack](#tech-stack) · [Run it](#run-it) · [Project structure](#project-structure) · [Workflow](#workflow-from-code-to-live-website) · [Security and privacy](#security-and-privacy) · [Limits](#limits)

## What it does

| Part | Pages | What you can do there |
| --- | --- | --- |
| **My money** | Dashboard, My Stocks, Watchlist & Alerts, My Total Wealth, Goal Planner, Money Health Check, Loan Planner | See profit and loss, get a warning when a stock falls, add shares, gold, deposits and loans together, plan a goal, and find out which loan to pay first |
| **Invest** | Indian Stocks, US Stocks & ETFs, Mutual Funds, Fund Overlap, Bonds & Repo Rate | See the Nifty 100 and S&P 100 by sector, compare funds, and check if two funds own the same companies |
| **Prices** | Indian Indices, Global Indices, Commodities, Currencies, Crypto, Fuel | Follow 347 prices, with charts from 1 day to 5 years |
| **Know more** | India & States, World Economy, Salary & Tax, Foreign Job Offer, Market News, Learn, Calculators | Explore maps, compare a salary after tax in 18 countries, read the news, and learn the words of the market |

Good to know:

- **Your own stocks**: search any company in India or the US, or bring in the holdings file of Zerodha or Groww. News, results and dividend dates of your companies are on the same page.
- **Your country**: choose where you live. Then your own market comes first, and the total of My Stocks is in ₹, $ or €.
- **Honest numbers**: the app never shows a made-up price. It says **Loading**, **Old price**, **Unavailable** or **est.** (estimate).
- **All devices**: phone, tablet and computer. On a phone you can add it to the home screen.

## How it works

The browser shows the pages. A small server collects prices from public websites, keeps them in memory, and gives all visitors the same answer. There is **no database and no API key**.

```mermaid
flowchart LR
    subgraph browser["Browser (React)"]
        pages["25 pages"]
        saved[("Your stocks, goals and loans: localStorage")]
        pages <--> saved
    end
    subgraph host["Vercel, Render or Docker"]
        files["Page files"]
        api["API (Express)"]
        memory[("Last good prices, in memory")]
        api <--> memory
    end
    subgraph sources["Public sources"]
        prices["Prices: Yahoo Finance, BankBazaar, TradingEconomics, AMFI, mfapi.in"]
        official["Official: RBI, SEBI, NSE, IMF, US Federal Reserve, ECB"]
        news["News feeds of 12 publishers"]
    end
    files --> pages
    pages -->|"asks every 60 seconds"| api
    api --> prices
    api --> official
    api --> news
```

What happens when you open the app:

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    participant W as Public sources
    B->>S: Give me the prices
    alt Prices are about 1 minute old or newer
        S-->>B: Prices from memory
    else Prices are older
        S-->>B: Last good prices at once
        S->>W: Ask for new prices
        W-->>S: New prices, checked before use
        B->>S: Ask again after 2 seconds
        S-->>B: New prices
    end
    Note over B: Profit and loss are worked out here, not on the server
```

If a source fails, the last good price stays. After 15 minutes it is marked as old, and after 24 hours it is removed.

## Tech stack

| Part | Tool | Why |
| --- | --- | --- |
| Pages | React 18, TypeScript, Vite 5 | Fast pages, and mistakes are found before they go live |
| Design | Tailwind CSS 3, shadcn/ui, Lucide icons | One look on all pages, for phone and computer |
| Charts | Recharts, own SVG maps | Price charts, world map and India map |
| Server | Node.js 22, Express 5, yahoo-finance2 | Only two packages run on the live server |
| Saved data | Browser `localStorage` | No login and no database |
| Tests | Vitest, Testing Library, ESLint | More than 260 tests with fake data, so no internet is needed |
| Hosting | Vercel, Render or Docker | The same code works on all three |
| Pipeline | GitHub Actions, Dependabot | Checks each change, and suggests updates |

## Run it

You need [Node.js 22](https://nodejs.org).

```bash
git clone https://github.com/rajarammohan0203/market-pulse.git
cd market-pulse
npm ci
npm run build
npm start          # open http://localhost:3055
```

No `.env` file and no keys are needed. For another port: `PORT=3056 npm start`.

**While you change the code** (the page updates by itself):

```bash
npm run dev:full   # open http://localhost:8080
```

**With Docker** (image of about 55 MB, does not run as root):

```bash
docker build -t marketpulse .
docker run -d --name marketpulse -p 3055:3055 marketpulse
```

**Check your work:**

| Command | What it does |
| --- | --- |
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks TypeScript |
| `npm run lint` | Checks code style |
| `node scripts/verify-deployment.js [url]` | Checks the prices, charts and news of a running server |
| `node scripts/check-security.js [url]` | Tries simple attacks on your own running server |

## Project structure

```
market-pulse/
├── src/                 The pages (browser)
│   ├── pages/           Main page, which opens all other pages
│   ├── components/      One file for each page or part of a page
│   ├── hooks/           Loading prices, saved stocks, alerts
│   ├── lib/             Maths and rules without design: tax, loans, goals, market hours
│   └── data/            Maps and official numbers
├── server/              The API: app.js (addresses), market.js (prices), sources.js (other websites)
├── api/index.js         Starts the same API on Vercel
├── scripts/             Checks, and updates of the lists (Nifty 100, funds, taxes)
├── docs/                Developer guide and release guide
├── .github/workflows/   The pipeline
├── Dockerfile           Small image for Docker and Render
└── vercel.json          Settings for Vercel
```

Tests are next to the file they test, for example `tax.ts` and `tax.test.ts`.

## Workflow: from code to live website

```mermaid
flowchart LR
    branch["New branch"] --> pr["Pull request"]
    pr --> checks{"Checks on GitHub"}
    checks -->|"a check fails"| fix["Repair it"]
    fix --> pr
    checks -->|"all green"| merge["Merge to main"]
    merge --> build["Vercel builds, and waits for the checks"]
    build --> live["Live website"]
    live --> tag["Version tag and GitHub release"]
    live -->|"a problem"| back["Instant Rollback"]
```

The checks: code style, TypeScript, all tests, build, known security problems in packages, a start in Docker, and simple attacks on the running app.

Setting up Vercel, a new version, rollback, and what to do during an attack: **[docs/DEPLOY.md](docs/DEPLOY.md)**. The version is in `package.json` and at the bottom of every page.

## Security and privacy

- What you own and type stays in your browser. For live prices and news, the server gets the names of your companies, never how many shares you have.
- There are no accounts, passwords, cookies for advertising, or trackers.
- Security headers allow only the app's own scripts, and no other website can read the API from a browser.
- The server limits how often it asks other websites, so many visitors cannot overload them.

Found a security problem? Please do not write it in a public issue. Use **Security > Report a vulnerability** on GitHub.

## Limits

- Prices can be 15 minutes late or more, and a source can be wrong.
- Total Wealth, Goals, Loans and Money Health Check are in rupees, with Indian rules.
- Tax results are for a simple case: one employee without children.
- Messages about falls and news come only while the app is open.
- After a quiet time the first visit is slower, because the server starts again with an empty memory.

MarketPulse is for learning and personal use. **It is not investment advice.**

## More documents

| File | For whom |
| --- | --- |
| [docs/README.md](docs/README.md) | Developers: every file, every API address, the rules for prices, and the data sources |
| [docs/DEPLOY.md](docs/DEPLOY.md) | The person who publishes a new version |
| [SKILLS.md](SKILLS.md) | People and AI tools that change the code: the specification and step-by-step recipes |
