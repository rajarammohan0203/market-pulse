// Everything that talks to other websites.
import net from 'node:net';
import YahooFinance from 'yahoo-finance2';
import { parseGold, parseSilver, parseFuel, parseDiamond, parseTradingEconomics } from './lib.js';

// Node waits only 250 ms per address by default, which causes random "fetch failed" on slower networks.
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);

const TIMEOUT_MS = 10_000;
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const yahoo = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

let busy = 0; // requests that are still running
async function withRetry(fn) {
  busy++;
  try {
    return await fn();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return await fn();
  } finally {
    busy--;
  }
}

/** Waits until nothing is loading any more. Needed on Vercel, see api/index.js. */
export async function whenQuiet(maxWait = 45_000, step = 250) {
  const end = Date.now() + maxWait;
  for (let quiet = 0; quiet < 3 && Date.now() < end;) {
    await new Promise((resolve) => setTimeout(resolve, step));
    quiet = busy ? 0 : quiet + 1;
  }
}

function withTimeout(promise, ms = TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${ms / 1000}s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export const getPage = (url, accept = 'text/html', ms = TIMEOUT_MS) =>
  withRetry(async () => {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: accept, 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(ms),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  });

const commodity = (id, slug, name) => ({
  name: `TradingEconomics ${name}`,
  load: async () => ({
    [id]: { ...parseTradingEconomics(await getPage(`https://tradingeconomics.com/commodity/${slug}`), name), source: 'TradingEconomics' },
  }),
});

const fuel = (id) => ({
  name: `ParkPlus ${id}`,
  load: async () => ({
    [id]: { ...parseFuel(await getPage(`https://parkplus.io/fuel-price/${id}-price-in-chennai`)), source: 'ParkPlus (Chennai)' },
  }),
});

/** Each page loads on its own, so one slow or broken site never blocks the others. */
export const PAGE_SOURCES = [
  {
    name: 'BankBazaar gold',
    load: async () => {
      const gold = parseGold(await getPage('https://www.bankbazaar.com/gold-rate-tamil-nadu.html'));
      const source = 'BankBazaar (Tamil Nadu)';
      return { xau: { ...gold.xau, source }, xau22k: { ...gold.xau22k, source } };
    },
  },
  {
    name: 'BankBazaar silver',
    load: async () => ({
      xag: { ...parseSilver(await getPage('https://www.bankbazaar.com/silver-rate-tamil-nadu.html')), source: 'BankBazaar (Tamil Nadu)' },
    }),
  },
  {
    name: 'KeralaGold diamond',
    load: async () => ({
      diamond: { ...parseDiamond(await getPage('https://www.keralagold.com/diamond-prices.htm')), source: 'KeralaGold' },
    }),
  },
  fuel('petrol'),
  fuel('diesel'),
  commodity('coal', 'coal', 'Coal'),
  commodity('crude', 'crude-oil', 'Crude Oil'),
  commodity('copper', 'copper', 'Copper'),
  commodity('steel', 'steel', 'Steel'),
  commodity('platinum', 'platinum', 'Platinum'),
  commodity('palladium', 'palladium', 'Palladium'),
];

/** All quotes in one request. */
export const getQuotes = (symbols) =>
  withRetry(() => withTimeout(yahoo.quote(symbols, {}, { validateResult: false })));

export async function getHistory(symbol, { from, to, interval }) {
  const result = await withRetry(() => withTimeout(yahoo.chart(symbol, { period1: from, period2: to, interval, includePrePost: false })));
  return {
    gmtOffset: result.meta?.gmtoffset ?? 0,
    points: result.quotes
      .filter((q) => Number.isFinite(q.close) && q.close > 0)
      .map((q) => ({ time: new Date(q.date).getTime(), price: q.close })),
  };
}

/** Today's price of every Indian mutual fund, from AMFI, the official body of the fund companies. */
export const getNavFile = () => getPage('https://portal.amfiindia.com/spages/NAVAll.txt', '*/*');

const SLOW_MS = 25_000; // the websites with old fund prices often need more than 10 seconds
const isoDay = (time) => new Date(time).toISOString().slice(0, 10);

/** The prices of all funds on some old days, also from AMFI. Its website hangs when we ask for two files at once. */
export const getOldNavFile = (from, to) => {
  const day = (time) => new Date(time).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('Sept', 'Sep').replaceAll(' ', '-');
  return getPage(`https://portal.amfiindia.com/DownloadNAVHistoryReport_Po.aspx?tp=1&frmdt=${day(from)}&todt=${day(to)}`, '*/*', SLOW_MS);
};

/** Older prices of one fund, oldest first. mfapi.in is a free copy of the AMFI prices. */
export async function getFundHistory(code, from) {
  const url = `https://api.mfapi.in/mf/${code}?startDate=${isoDay(from)}&endDate=${isoDay(Date.now())}`;
  // It normally answers in under a second, but some connections hang. A new connection is faster than waiting.
  const { meta, data } = JSON.parse(await getPage(url, 'application/json', 4000).catch(() => getPage(url, 'application/json', SLOW_MS)));
  if (meta?.scheme_code !== code || !Array.isArray(data)) throw new Error(`no history for fund ${code}`);
  return data
    .map(({ date, nav }) => {
      const [d, m, y] = String(date).split('-').map(Number);
      return { time: Date.UTC(y, m - 1, d), price: Number(nav) };
    })
    .filter((p) => Number.isFinite(p.time) && p.price > 0)
    .sort((a, b) => a.time - b.time);
}

/** The shares inside every mutual fund, read each month from the files of the fund houses. Data: Capital Friends, CC BY 4.0. */
export const getHoldingsFile = async (path) =>
  JSON.parse(await getPage(`https://jagadeeshkmanne.github.io/capital-friends-india-mf-data/v1/${path}`, 'application/json', 4000)); // normally 0.4 seconds, so a short limit makes the second try come sooner

// Yahoo sends some rows without a type for Indian companies, and the package writes each one to the log.
const silent = () => {};
const quietYahoo = new YahooFinance({ suppressNotices: ['yahooSurvey'], logger: { info: silent, warn: silent, error: silent, debug: silent, dir: silent } });
const timeOf = (value) => (value ? new Date(value).getTime() || null : null);

/** Profit of each quarter, and the next dates of one company. */
export async function getCompanyFacts(symbol) {
  const [rows, summary] = await Promise.all([
    withRetry(() => withTimeout(quietYahoo.fundamentalsTimeSeries(symbol, { period1: new Date(Date.now() - 700 * 24 * 3600_000), type: 'quarterly', module: 'financials' }, { validateResult: false }))),
    withRetry(() => withTimeout(quietYahoo.quoteSummary(symbol, { modules: ['calendarEvents', 'earnings'] }, { validateResult: false }))).catch(() => null), // the profits alone are useful too
  ]);
  const calendar = summary?.calendarEvents;
  return {
    rows: rows.map(({ date, netIncome }) => ({ date, netIncome })), currency: summary?.earnings?.financialCurrency ?? null,
    nextResults: timeOf(calendar?.earnings?.earningsDate?.[0]), isEstimate: calendar?.earnings?.isEarningsDateEstimate !== false, exDividend: timeOf(calendar?.exDividendDate),
  };
}

export async function getCompanyStories(name) {
  const { news } = await withRetry(() => withTimeout(quietYahoo.search(name, { newsCount: 10, quotesCount: 0 }, { validateResult: false })));
  return (news ?? []).map((n) => ({ title: String(n.title ?? ''), link: String(n.link ?? ''), source: String(n.publisher ?? 'News'), time: timeOf(n.providerPublishTime) ?? 0, tickers: n.relatedTickers ?? [] }));
}

export async function searchYahoo(text, fuzzy = false, market = 'IN') {
  const options = { newsCount: 0, quotesCount: 20, region: market, lang: `en-${market}`, enableFuzzyQuery: fuzzy };
  return (await withRetry(() => withTimeout(yahoo.search(text, options, { validateResult: false })))).quotes ?? [];
}
