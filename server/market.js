// Collects prices, remembers the last good ones, and never invents a price.
import { PAGE_SOURCES, getQuotes } from './sources.js';
import { changeFrom, rangeOf } from './lib.js';
import { getChart, hasHistory } from './charts.js';
import { QUOTE_SYMBOLS, FUTURES, HIDE_52_WEEK, ESTIMATED_52_WEEK, ASSET_IDS } from './assets.js';

const MINUTE = 60_000;
const QUOTES_FOR = 55_000;           // Yahoo: one small request, so ask about every minute
const PAGES_FOR = 5 * MINUTE;        // web pages change slowly
const RETRY_AFTER = 1 * MINUTE;      // fetch again sooner when something failed
const OLD_AFTER = 15 * MINUTE;       // mark a price as old
const DROP_AFTER = 24 * 60 * MINUTE; // too old to show at all
const REFRESH_COOLDOWN = 30_000;     // the Refresh button cannot hit the sources more often than this
const EXTRAS_FOR = 6 * 60 * MINUTE;  // sparklines and estimated 52-week ranges

const prices = new Map(); // asset id -> { price, change, ..., fetchedAt }
const futures = new Map(); // asset id -> Yahoo futures quote, for day and 52-week ranges
const extras = new Map(); // asset id -> { sparkline, week52Low, week52High, at }

const fullNames = new Map(); // asset id -> "Infosys Limited", to find the news about it
export const fullNameOf = (id) => fullNames.get(id) ?? null;

function save(id, data) {
  prices.set(id, { ...data, fetchedAt: Date.now() });
}

const isUsFund = (q) => q.quoteType === 'ETF' && q.currency === 'USD';

/** Yahoo sends 0 when it does not know a price, for example the day range of the Irish index. */
export function fromQuote(q) {
  return {
    price: q.regularMarketPrice,
    change: q.regularMarketChange ?? null,
    changePercent: q.regularMarketChangePercent ?? null,
    high24h: q.regularMarketDayHigh || null,
    low24h: q.regularMarketDayLow || null,
    open: q.regularMarketOpen || null,
    prevClose: q.regularMarketPreviousClose || null,
    week52High: q.fiftyTwoWeekHigh || null,
    week52Low: q.fiftyTwoWeekLow || null,
    asOf: q.regularMarketTime ? new Date(q.regularMarketTime).getTime() || null : null,
    marketState: q.marketState ?? null, // REGULAR means the market is open now (knows holidays too)
    // Yahoo's P/E for funds is often wrong, so only companies have one.
    pe: q.quoteType === 'EQUITY' ? q.trailingPE ?? null : null,
    // For US funds: the money inside the fund, and its yearly fee in %.
    marketCap: (q.quoteType === 'EQUITY' ? q.marketCap : isUsFund(q) ? q.netAssets : null) ?? null,
    fee: (isUsFund(q) ? q.netExpenseRatio : null) ?? null,
    source: 'Yahoo Finance',
  };
}

async function loadQuotes() {
  const symbols = [...Object.values(QUOTE_SYMBOLS), ...Object.values(FUTURES), 'RUB=X', 'KRW=X'];
  const bySymbol = new Map((await getQuotes(symbols)).map((q) => [q.symbol, q]));
  const valid = (q) => q?.regularMarketPrice > 0;

  // Yahoo sometimes skips a few symbols. Ask once more for only those.
  const skipped = symbols.filter((symbol) => !valid(bySymbol.get(symbol)));
  if (skipped.length) {
    const again = await getQuotes(skipped).catch(() => []);
    for (const q of again) bySymbol.set(q.symbol, q);
  }

  const missing = [];
  for (const [id, symbol] of Object.entries(QUOTE_SYMBOLS)) {
    const q = bySymbol.get(symbol);
    if (!valid(q)) { missing.push(id); continue; }
    if (q.longName) fullNames.set(id, q.longName);
    const data = fromQuote(q);
    if (q.currency === 'KRW') {
      // Company size in dollars, like all the others. Without the won rate we do not know it.
      const wonPerDollar = bySymbol.get('KRW=X');
      data.marketCap = data.marketCap && valid(wonPerDollar) ? data.marketCap / wonPerDollar.regularMarketPrice : null;
    }
    if (HIDE_52_WEEK.has(id)) data.week52High = data.week52Low = null;
    save(id, data);
  }
  for (const [id, symbol] of Object.entries(FUTURES)) {
    const q = bySymbol.get(symbol);
    if (valid(q)) futures.set(id, { ...fromQuote(q), fetchedAt: Date.now() });
  }

  // Yahoo has no good direct price in rupees for the ruble and the won, so use (rupees per dollar) / (rubles per dollar).
  const usdInr = bySymbol.get('USDINR=X');
  for (const [id, symbol, digits] of [['rub-inr', 'RUB=X', 4], ['krw-inr', 'KRW=X', 6]]) {
    const other = bySymbol.get(symbol);
    if (!valid(usdInr) || !valid(other)) { missing.push(id); continue; }
    const price = Number((usdInr.regularMarketPrice / other.regularMarketPrice).toFixed(digits));
    const prevClose = usdInr.regularMarketPreviousClose / other.regularMarketPreviousClose || null;
    save(id, { price, ...changeFrom(price, prevClose), prevClose, source: 'Yahoo Finance (calculated)' });
  }

  if (missing.length) throw new Error(`no price for ${missing.join(', ')}`);
}

/** Small card charts and estimated 52-week ranges. Two at a time, to be gentle with Yahoo. */
let extrasRunning = false;
async function loadExtras() {
  if (extrasRunning) return;
  extrasRunning = true;
  const due = ASSET_IDS.filter((id) => hasHistory(id) && !(Date.now() - extras.get(id)?.at < EXTRAS_FOR));
  const work = async () => {
    for (let id = due.shift(); id; id = due.shift()) {
      try {
        const extra = { at: Date.now(), sparkline: (await getChart(id, '1M')).points.map((p) => p.price) };
        if (ESTIMATED_52_WEEK.has(id)) {
          const { low, high } = rangeOf((await getChart(id, '1Y')).points);
          Object.assign(extra, { week52Low: low, week52High: high, week52Estimated: true });
        }
        extras.set(id, extra);
      } catch { /* the card simply has no small chart until the next try */ }
    }
  };
  await Promise.all([work(), work()]);
  extrasRunning = false;
}

/** Runs a group of jobs. Everyone who asks at the same time shares one run. */
function createUpdater(label, jobs, freshFor) {
  let finishedAt = 0;
  let hadFailure = false;
  const updater = {
    running: null,
    startIfDue(force) {
      const wait = force ? REFRESH_COOLDOWN : hadFailure ? RETRY_AFTER : freshFor;
      if (updater.running || Date.now() - finishedAt < wait) return;
      const started = Date.now();
      updater.running = Promise.all(jobs.map((job) => job.load().then(() => true, (err) => {
        console.error(`❌ ${job.name}: ${err.message}`);
        return false;
      }))).then((results) => {
        hadFailure = results.includes(false);
        finishedAt = Date.now();
        updater.running = null;
        console.log(`✅ ${label}: ${results.filter(Boolean).length}/${jobs.length} sources in ${finishedAt - started}ms`);
        if (!quotes.running && !pages.running) loadExtras();
      });
    },
  };
  return updater;
}

const quotes = createUpdater('Yahoo prices', [{ name: 'Yahoo Finance', load: loadQuotes }], QUOTES_FOR);
const pages = createUpdater('Web pages', PAGE_SOURCES.map((s) => ({
  name: s.name,
  load: async () => { for (const [id, data] of Object.entries(await s.load())) save(id, data); },
})), PAGES_FOR);

function describe(id) {
  const now = Date.now();
  const usable = (d) => d && now - d.fetchedAt < DROP_AFTER;
  const fresh = (d) => d && now - d.fetchedAt < OLD_AFTER;

  const future = usable(futures.get(id)) ? futures.get(id) : null;
  let data = usable(prices.get(id)) ? prices.get(id) : null;
  // If the web page is down, the same contract on Yahoo is a real price too.
  if (future && !fresh(data) && (fresh(future) || !data)) data = { ...future, source: 'Yahoo Finance (futures)' };
  if (!data) return null;

  const { history, ...asset } = { ...extras.get(id), ...data };
  delete asset.at;
  if (future) {
    // The page price and the futures price differ slightly, so make sure the range includes our price.
    const low = (v) => (v === null ? null : Math.min(v, asset.price));
    const high = (v) => (v === null ? null : Math.max(v, asset.price));
    asset.low24h = low(future.low24h);
    asset.high24h = high(future.high24h);
    asset.week52Low = low(future.week52Low);
    asset.week52High = high(future.week52High);
  }
  asset.stale = !fresh(data);
  return asset;
}

/**
 * The daily prices that came with a web page. On Vercel this can be the first question to a new server,
 * so it starts the update itself, and waits a moment when there is no price yet.
 */
export async function getPriceHistory(id) {
  pages.startIfDue();
  for (const end = Date.now() + 8000; !prices.has(id) && pages.running && Date.now() < end;) {
    await new Promise((resolve) => setTimeout(resolve, 50)); // only for this price, not for the slowest website
  }
  const data = prices.get(id);
  if (!data) return [];
  return data.history ?? [{ time: data.fetchedAt, price: data.price }];
}

/**
 * Answers straight away with what we have and updates in the background.
 * Only the very first request waits, and never more than 4 seconds.
 */
export async function getMarketData({ force = false } = {}) {
  quotes.startIfDue(force);
  pages.startIfDue(force);
  const running = [quotes.running, pages.running].filter(Boolean);
  if (running.length && (force || prices.size === 0)) {
    await Promise.race([Promise.all(running), new Promise((resolve) => setTimeout(resolve, 4000))]);
  }
  const assets = {};
  for (const id of ASSET_IDS) {
    const asset = describe(id);
    if (asset) assets[id] = asset;
  }
  const newest = Math.max(0, ...Object.values(assets).map((a) => a.fetchedAt));
  return { updatedAt: newest || null, refreshing: Boolean(quotes.running || pages.running), assets };
}
