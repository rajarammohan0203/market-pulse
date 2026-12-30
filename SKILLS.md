# MarketPulse: specification and recipes

For people and AI tools that change this code. Read this first, then [docs/README.md](docs/README.md) for the job of each file and the API. What the app is: [README.md](README.md).

## Goal

A free money and market dashboard for beginners. India is the main country. People in the US, Ireland, Germany and the Netherlands also get their own first page. Simple English, one idea on each card, no login.

## Rules that must stay true

1. **Never invent a number.** A missing price is `null` and shows "—" or **Unavailable**. An estimate is marked **est.**
2. **Private data stays in the browser.** Quantities, buy prices, salary, loans and goals are never sent. Only ids of companies and funds go to the server.
3. **One failing source must not break the page.** Keep the last good value, and mark it as old.
4. **All visitors share one update.** A visitor must not be able to start unlimited requests to other websites (see `createBudget` in `server/lib.js`).
5. **Never tell people what to buy.** Explain types and risks only.
6. **No keys in the code.** The repository is public, and the app needs no keys.
7. **Works at 320 px width**, with a finger (buttons about 44 px high) and with a keyboard.

## Architecture in short

| Layer | Where | Job |
| --- | --- | --- |
| Pages | `src/pages/Index.tsx`, `src/components/` | Shows data. The open page is in the address after `#`, for example `#stocks/banks` (`src/hooks/useSection.ts`) |
| State | `src/hooks/` | Loads from the API, and saves in `localStorage` |
| Rules and maths | `src/lib/` | Plain functions without design, each with tests |
| API | `server/app.js` | Addresses, security headers, shared answers on Vercel |
| Collecting | `server/market.js`, `funds.js`, `economy.js`, `news.js`, `stocks.js` | Decide when to ask again, and keep the last good value in memory |
| Outside world | `server/sources.js` | Nearly all requests to other websites, with time limit and second try |

Started by `server/index.js` (Docker, Render, own computer) or `api/index.js` (Vercel).

### Main types (`src/lib/market.ts`)

- `AssetInfo`: what an asset is: `id`, `name`, `symbol`, `category`, `unit`, and maybe `flag` or `sector`.
- `Asset`: `AssetInfo` plus live values. Every value can be `null`. `status` is `loading`, `live`, `stale` or `unavailable`.
- `Holding` (`src/lib/stocks.ts`): `id`, `quantity`, `buyPrice`. The id tells the market: `tcs` (in our list), `KTKBANK.NS` (added, India), `SHOP.US` (added, US), `122639.MF` (mutual fund).

### Saved in the browser

`my-stocks`, `watchlist`, `price-alerts`, `fall-rules`, `wealth`, `wealth-history`, `goals`, `loans`, `money-check`, `my-country`. Always check saved data when reading it (`src/lib/storage.ts`): it can be old or damaged. Something the user typed also belongs in `src/lib/backup.ts`.

## Features and where they are

| Feature | Page | Rules and maths |
| --- | --- | --- |
| Dashboard, country choice | `Dashboard.tsx`, `CountryChoice.tsx` | `lib/region.ts` |
| My Stocks, import, warnings, news | `MyStocks.tsx`, `ImportDialog.tsx`, `FallAlerts.tsx`, `MyNews.tsx` | `lib/stocks.ts`, `broker.ts`, `falls.ts`, `mynews.ts` |
| Total wealth, goals, loans, health check | `WealthPage.tsx`, `GoalsPage.tsx`, `LoansPage.tsx`, `CheckPage.tsx` | `lib/wealth.ts`, `goals.ts`, `loans.ts`, `check.ts` |
| Stocks by sector | `StocksPage.tsx`, `StockSearch.tsx` | `lib/sectors.ts` |
| Mutual funds, overlap | `FundsPage.tsx`, `FundCompare.tsx`, `OverlapPage.tsx` | `lib/funds.ts`, `growth.ts`, `overlap.ts` |
| Bonds and world economy | `BondsPage.tsx`, `WorldPage.tsx`, `IndiaPage.tsx` | `lib/economy.ts`, `states.ts`, `worldmap.ts` |
| Salary, tax, job offer | `SalaryPage.tsx`, `OfferPage.tsx` | `lib/tax.ts`, `salary.ts`, `offer.ts` |
| Market hours | `MarketHours.tsx` | `lib/hours.ts` |
| News and bell | `NewsPanel.tsx`, `AlertsPanel.tsx` | `lib/news.ts`, `server/news.js`, `server/alerts.js` |
| Calculators | `ToolsPanel.tsx` | `lib/calculators.ts` |

## Recipes

**Add a price from Yahoo**
1. Add one line in `ASSETS` (`src/lib/market.ts`) and the Yahoo symbol in `server/assets.js`, with the same id.
2. Explain it in `src/lib/learn.ts`.
3. Raise `EXPECTED_ASSETS` in `scripts/verify-deployment.js`.

**Add a country for "I live in"**
1. Its market in `src/lib/hours.ts` and `ASSETS`, and its flag in `src/components/Flag.tsx`.
2. Its tax rules in `src/lib/tax.ts`, from an official source, with an example worked out by hand in `tax.test.ts`.
3. One line and the time zone in `src/lib/region.ts`.

**Add a page**
1. The component in `src/components/`, loaded with `lazy` in `Index.tsx`.
2. The menu line in `src/lib/nav.ts`, and a `case` in `renderSection`.

**Add a source**
1. The request in `server/sources.js`, with a time limit. Check that the website allows it.
2. Check the answer before use, and keep the last good value when it fails.
3. A test with a saved piece of the answer, also for an empty and a broken answer.

**Yearly and quarterly work**: see the commands `npm run update:*` in `package.json` and when to run them in `docs/README.md`. Tax rules in `tax.ts` have an `until` date, and the page warns after it.

## Design

- Dark colours only. Use the names from `src/index.css` (`text-foreground`, `text-muted-foreground`, `bg-card`, `text-positive`, `text-negative`), never fixed colours.
- Fonts: Inter for text, JetBrains Mono for numbers.
- Colour is never the only sign: up and down also have an arrow or a + and −.
- Short everyday words. Explain a market word the first time.

## Before you say "ready"

```bash
npm run lint && npm run typecheck && npm test && npm run build
npm start                             # in a second terminal:
node scripts/verify-deployment.js
node scripts/check-security.js
```

Look at the page at 320, 768 and 1280 px. Test the strange cases: empty box, very big number, damaged saved data, no internet, a source that fails. Then follow [docs/DEPLOY.md](docs/DEPLOY.md).
