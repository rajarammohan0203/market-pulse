# How MarketPulse works

For developers. New here? Start with the [README](../README.md). To publish a version, see [DEPLOY.md](DEPLOY.md).

```mermaid
graph LR
    Browser["Browser (React)"] -->|every 60 seconds| API["Express server"]
    API --> Memory["Prices in memory"]
    Memory -->|"Yahoo: about 1 minute, web pages: 5 minutes, news: 10 minutes"| Sources
    subgraph Sources
        BB["BankBazaar: gold, silver"]
        PP["ParkPlus: Chennai petrol, diesel"]
        KG["KeralaGold: diamond"]
        TE["TradingEconomics: oil, coal, copper, steel, platinum, palladium"]
        MF["AMFI and mfapi.in: mutual funds"]
        RB["RBI: repo rate, Indian bond yields"]
        IM["IMF: GDP, growth, inflation, gold of central banks"]
        YF["Yahoo Finance: stocks, indices, currencies, crypto, history"]
        NW["News feeds of 12 publishers and 10 official offices"]
    end
```

There is no database and no API key.

## Files

| File | Job |
| --- | --- |
| `server/index.js` | Starts and stops the server |
| `server/app.js` | API addresses, security headers, static files |
| `api/index.js`, `vercel.json` | The same server for Vercel, and its settings. The security headers are in both places, and a test compares them |
| `.github/workflows/` | `ci.yml`: checks for each change. `live-check.yml`: tests the real website every morning. `release.yml`: makes a GitHub release from a version tag |
| `scripts/check-security.js` | Simple attacks on your own running server |
| `src/components/ErrorBoundary.tsx` | A message instead of a white page. Loads the page again once when a new version has replaced the files |
| `server/companynews.js` | News, results and coming dates of the companies in My Stocks: which headline is about which company, and what is important |
| `server/market.js` | Collects prices and keeps the last good ones |
| `server/charts.js` | Price history |
| `server/nifty100.js` | The Nifty 100 companies and their sectors. Made by `npm run update:nifty100` from the official NSE list, together with `server/nse-sectors.js` (the NSE sector of about 750 companies, for the pie chart on My Stocks). Run it again after NSE changes the list (about March and September) |
| `server/funds.js` | Mutual funds: prices, search and comparison |
| `server/holdings.js` | What each mutual fund owns, for Fund Overlap. Asked only when somebody opens the page, and kept for 12 hours |
| `server/topfunds.js` | The biggest funds of each type. Made by `npm run update:funds` from AMFI's official sizes. Run it again every three months |
| `server/economy.js` | Repo rate and bond yields (asked every 15 minutes), central bank gold (every 6 hours), GDP (every 12 hours) |
| `server/bonds.js` | The five Indian bond ETFs on the Bonds page. Kept by hand |
| `server/us.js` | The S&P 100 companies, 31 other companies (chips, storage, Anthropic and space) and 65 US funds, with sector and explanation. Kept by hand. S&P announces changes in March, June, September and December |
| `server/stocks.js` | Search and prices for any Indian or US company the user adds |
| `server/news.js` | List of news feeds. Joins the same story of several publishers, cuts long headlines, and leaves the formalities of the offices out |
| `server/currencies.js` | The currency of each country |
| `server/compress.js` | Sends answers and scripts packed with gzip |
| `server/alerts.js` | Rules for the important news of the bell |
| `server/sources.js` | Everything that talks to other websites |
| `server/lib.js` | Page reading and chart maths (tested) |
| `server/assets.js` | Yahoo symbols |
| `src/lib/market.ts` | The list of assets, and how prices are shown |
| `src/lib/sectors.ts` | Sector names and explanations |
| `src/lib/funds.ts` | Fund types and explanations |
| `src/lib/tax.ts` | Take-home pay after tax, for 18 countries |
| `src/lib/check.ts` | Questions, points and advice of the Money Health Check |
| `src/lib/loans.ts` | Loan maths: order, end date and interest |
| `src/lib/wealth.ts` | My Total Wealth: value of gold, deposits and the rest, minus loans |
| `src/lib/goals.ts` | Goal Planner: monthly amount, share part by years, types of fund |
| `src/data/goals.json` | Returns of monthly investing since April 2006, written by `npm run update:goals`. Run it again once a year |
| `src/lib/overlap.ts` | Common companies and sectors of funds |
| `src/lib/sheet.ts` | Reads CSV and Excel files inside the browser, without a package |
| `src/lib/region.ts` | Where the user lives: first cards, money and time. A new country needs one line here, a market in `hours.ts` and tax rules in `tax.ts` |
| `src/lib/falls.ts` | My warnings: limits for falls, and since when a stock is below them |
| `src/lib/mynews.ts` | News about my stocks, and which of it goes to the bell |
| `src/lib/calculators.ts` | Maths of the calculators. The Indian tax on share profits is here: check it after every Budget (February) |
| `src/assets/fonts` | Our own copies of Inter and JetBrains Mono (Open Font License) |
| `src/lib/broker.ts` | Finds the holdings in a file of Zerodha, Groww or another broker |
| `src/data/isin.json` | Official number (ISIN) of each share, ETF and fund, written by `npm run update:isin` from the NSE and AMFI lists. Run it again every three months. Loaded only when a file is imported |
| `src/lib/backup.ts` | The file with a copy of everything the user typed |
| `src/lib/offer.ts` | Compares a job offer in another country with the salary in India |
| `src/lib/salary.ts` | Buying power (PPP) and exchange rates |
| `src/lib/portfolio.ts` | Sector of each share and fund, for the ring on My Stocks |
| `src/data/taxes.json` | Main tax rates of each country, written by `npm run update:taxes` |
| `src/lib/economy.ts` | Map colours and steps, savings rates, RBI meeting dates, bond maths |
| `src/data/world.json` | Shapes of the countries (Natural Earth, public domain, the edition with India's official borders) |
| `src/lib/states.ts` | Maps, colours and explanations of India & States |
| `src/data/states.json` | Shapes and official numbers of the Indian states (see "Numbers of the states") |
| `src/components/ShapeMap.tsx` | Draws the world map and the India map |
| `src/lib/hours.ts` | Market hours and US holidays (NYSE list until 2029) |
| `src/lib/stocks.ts` | Profit and loss of the user's own stocks |
| `src/hooks/useHoldings.ts` | Saves the user's own stocks in the browser (never sent to the server) |
| `src/lib/learn.ts` | Beginner texts and the explanation of each asset |
| `src/lib/nav.ts` | The menu |
| `src/hooks/useMarketData.ts` | Asks the server for prices |
| `src/pages/Index.tsx` | The main page |

## API

| Address | Answer |
| --- | --- |
| `GET /api/market-data` | `{ updatedAt, refreshing, assets }` |
| `GET /api/market-data/refresh` | The same, but asks for new prices. At most once every 30 seconds for all users together |
| `GET /api/chart-data/:id?range=1M` | `{ points, growth, isFull, low, high, note }`. Ranges: 1D, 1W, 1M, 3M, 1Y, 2Y, 3Y, 5Y. `isFull` is false when the price history is shorter than the range |
| `GET /api/returns/:id` | `{ returns }`: growth in % for each range, or null when there is no price that old |
| `GET /api/funds` | `{ refreshing, expected, funds }`: the listed mutual funds |
| `GET /api/funds/search?q=parag` | `{ items, similar }` from all open mutual funds |
| `GET /api/funds/chart?codes=122639,118955&range=3Y` | Growth of 1 to 3 funds. Ranges: 1M, 3M, 6M, 1Y, 3Y, 5Y |
| `GET /api/funds/holdings?codes=122639,118955` | `{ funds: [{ code, name, holdings: { month, source, hedged, shares } }] }` for 1 to 3 funds. `holdings` is null when the list is not available |
| `GET /api/stocks/search?q=natco` | `{ items: [{ id, symbol, name, exchange }], similar }`. `similar` means there was no exact match |
| `GET /api/stocks/search?q=shopify&market=US` | The same for US companies and funds on NYSE, Nasdaq and Cboe |
| `GET /api/stocks?symbols=KTKBANK.NS,SHOP.US` | `{ refreshing, assets }` for up to 100 added companies |
| `GET /api/stocks/news?symbols=infy,KTKBANK.NS` | `{ refreshing, items, dates, results }` for up to 100 companies. Nothing about how many shares somebody has is ever sent |
| `GET /api/economy` | `{ refreshing, checkedAt, india, us }`: RBI rates and bond yields |
| `GET /api/world` | `{ refreshing, year, hasGold, world, countries }`: numbers for each country, by 3-letter code |
| `GET /api/salary` | `{ refreshing, year, ratesAt, countries: { IND: { currency, ppp, rate } } }`: buying power from the IMF, live exchange rates from Yahoo |
| `GET /api/news` | `{ refreshing, items: [{ title, link, source, time, topics, summary?, also?, official?, isDay? }] }` |
| `GET /api/alerts` | `{ refreshing, alerts: [{ id, kind, title, source, time, link or assetId or page }] }`: important news of the last 48 hours |
| `GET /api/health` | `{ ok: true }`. Never calls other websites |

Other websites cannot read this API from a browser (no CORS).

## Rules for prices

1. If a source fails, keep the last good price. After 15 minutes it is marked **Old price**. After 24 hours it is removed.
2. If there is no price, show **Unavailable**. Never use a typed-in number.
3. All users share one update, so many visitors do not mean many requests to the sources.
4. The BankBazaar page sets 24K gold to "22K plus 5%". That is not correct by purity, so the app uses 22K × 24 / 22.
5. Yahoo prices for Indian shares are about 15 minutes late.
6. If the TradingEconomics page fails, oil, copper, platinum and palladium use the same futures contract on Yahoo.

7. Search and added companies may ask Yahoo at most 60 times per minute for all users together. After that, saved answers are used or a "try again" message is shown.
8. US prices are in dollars, from normal trading hours only. My Stocks changes them to rupees at today's dollar rate. If the dollar rate is missing, US shares are left out of the total.
9. Samsung is not on a US exchange, so its price comes from Korea in won. Its size is changed to dollars, so the sort by size is correct.
10. Yahoo's P/E for funds is often wrong, so funds show their yearly fee instead.

11. Fund prices come from AMFI's daily file. The returns on the cards come from AMFI's file of old prices (7 requests a day, one at a time) and the charts from mfapi.in, a free copy of the AMFI prices with one slow request per fund. When one of them fails, the other fills in. If AMFI fails, the listed funds still work with the newest price from mfapi.in.
12. Only the Growth option of open funds is used. The IDCW option pays money out, so its price falls and would look like a loss. ETFs and closed funds are left out.

13. GDP is the IMF's estimate for the full year (World Economic Outlook, new in April and October). From January to March the last year is shown, because the number for the new year is only a guess. There is no live GDP anywhere.
14. Gold of central banks comes from the IMF (International Liquidity), changed from ounces to tonnes. Most countries report each month, some months late. "Last month" is empty when a report is more than 3 months older than the newest one.
15. If the RBI page fails, only the repo rate is taken from TradingEconomics. The bond yields keep their own date.
16. The shares inside a fund come from Capital Friends (CC BY 4.0, the credit on the page must stay), which reads the monthly files of the fund houses. The page shows the month and links to the original file. On 29 December 2026 we compared it with the original files of six funds and with a second collection: the weights were the same.
17. The Goal Planner uses real results, not guesses: UTI Nifty 50 Index Fund and HDFC Liquid Fund, for every start month since April 2006. For goals above 10 years it uses the 10-year results, because longer periods are too few. HDFC changed the unit of its fund in August 2015 (price times 100), and the script corrects this.
18. Only an adviser registered with SEBI may tell people which fund to buy. So the app shows types of fund, and the biggest ones by AMFI's official size as examples.
19. Company messages, board meetings and dividends come from the official RSS feeds of NSE. The feed of messages holds only one day, so older ones are remembered for 14 days while the server runs. After a restart that memory is empty.
20. Profits come from Yahoo. A quarter is compared only with the same quarter of the year before. When a number is missing, the page says "not known".
21. Google News is not used, because its robots.txt does not allow programs to read the search.
22. Finished answers may be shared by Vercel for 20 seconds to 1 hour (`Vercel-CDN-Cache-Control`). Answers that are still loading, `/api/stocks` and `/api/stocks/news` are never shared. On Vercel each running copy has its own memory.
23. Official news comes only from feeds that the offices offer for programs. RBI sends Indian time without saying so, and SEBI writes dates in its own way: see `timeOf`. PIB (only Hindi, no dates), UN News and EIA (robots.txt forbids it) and IMF (refuses programs) are not used.
24. Headlines are only made shorter, never written again. The short text comes from the feed of the source.

### Update by hand (in `src/lib/economy.ts`, if no other file is named)

| What | When |
| --- | --- |
| `src/lib/tax.ts` | When a country starts a new tax year (January, April or July). After the end date the page says that the rules may be old |
| `npm run update:taxes` | Once or twice a year. Then read the list that it prints |
| `SAVINGS` (government savings rates) | Every 3 months. After the end date the page says that the rates may have changed |
| `MEETINGS` (next RBI decision) | When RBI publishes the dates of the new year. Old dates disappear by themselves |
| `REPO_CHANGES` (in `server/bonds.js`) | After a change, to show its month. The rate itself is always live, and the bell tells about a change by itself |

## Numbers of the states

`src/data/states.json` is made from official tables. They come out once a year, so there is no live source.

| Number | Table | New |
| --- | --- | --- |
| `gdp`, `income` | RBI Handbook of Statistics on Indian States, tables 21 and 19 (web pages of December 2025). A state keeps its own newest year | December |
| `debt` | RBI State Finances, statement 20, column 2025 (RE) | January |
| `people` | National Commission on Population, table 21, 1 March 2026 | After the census |
| `literacy` | PLFS 2023-24, age 7 and older. Taken from public copies of the table that agree with each other, because the report itself could not be downloaded | Yearly |
| `factories`, `output`, `top`, `industries` | Annual Survey of Industries 2023-24, statements 7A, 18 and 19 | September |
| `software` | Lok Sabha answer of 26 March 2025 (PIB 2115413), exports of STPI companies, without SEZ | When asked |
| shapes | DataMeet India, `States/Admin2.shp`, CC BY 4.0, made simpler | |

The tests check that the states add up to the total of India. RBI's newer PDF tables (November 2026) are behind a page that asks if you are human, so copy those by hand.

## Rules for profit and loss

- Growth is counted from the last price on or before the start day, to the newest price. Dividends and taxes are not counted.
- "1D" is the change since the last close.
- If a company or fund is younger than the range, the button shows "–" and the chart says from which day the prices start.
- When funds are compared, every line starts at 0% on the same day. The youngest fund decides that day.
- "A year" means yearly growth with interest on interest (CAGR).

## Rules for charts

| Asset | History |
| --- | --- |
| Gold, silver | Real daily prices from BankBazaar (about 180 days). Older dates are an **estimate**: world price × dollar rate, scaled to meet the real prices |
| Petrol, diesel | Real daily Chennai prices from ParkPlus (about 180 days) |
| Ruble, yuan | Calculated from two dollar rates |
| Diamond, coal, steel, Nifty Midcap 100, Nifty Small Cap | No reliable free history, so no chart |
| Everything else | Yahoo Finance |

GIFT Nifty was removed because there is no free source for it.

## When a source changes its page

The server log shows a line such as `❌ BankBazaar gold: gold prices not found on page`. Fix the matching `parse...` function in `server/lib.js` and add a test.
