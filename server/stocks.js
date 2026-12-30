// Any company on the Indian or US share markets: search by name, and prices for the ones people add.
import { getQuotes, searchYahoo } from './sources.js';
import { BOND_FUNDS } from './bonds.js';
import { fromQuote } from './market.js';
import { getChart } from './charts.js';
import { getFundPrices, isLoadingPrices } from './funds.js';
import { NSE_SECTORS } from './nse-sectors.js';
import { cleanCompanyName, createBudget, pickIndianStocks, pickUsStocks, searchAttempts } from './lib.js';

const MINUTE = 60_000;
const QUOTE_FOR = 55_000;
const SEARCH_FOR = 60 * MINUTE;
const OLD_AFTER = 15 * MINUTE;
const DROP_AFTER = 24 * 60 * MINUTE;
const SPARKLINE_FOR = 6 * 60 * MINUTE;
const MAX_SAVED = 1000;       // so strange requests cannot fill the memory
const MAX_PER_REQUEST = 100;
const CALLS_PER_MINUTE = 60;  // for all visitors together, so nobody can use us to flood Yahoo

/** .NS is NSE and .BO is BSE, as on Yahoo. ".US" is our own ending: Yahoo uses the plain name for US shares. */
export const isStockId = (id) => /^[A-Z0-9&-]{1,20}\.(NS|BO|US)$/.test(id);
/** A mutual fund that somebody owns: the AMFI number and our own ending. */
const isFundId = (id) => /^\d{1,7}\.MF$/.test(id);
export const yahooName = (id) => id.replace(/\.US$/, '');
const isRightKind = (id, q) => (id.endsWith('.US') ? q.currency === 'USD' && ['EQUITY', 'ETF'].includes(q.quoteType) : q.currency === 'INR');

export const takeCall = createBudget(CALLS_PER_MINUTE);

function remember(map, key, value) {
  map.delete(key);
  map.set(key, value);
  if (map.size > MAX_SAVED) map.delete(map.keys().next().value);
}

// ── Search ──────────────────────────────────────────────────

const searches = new Map(); // market and text -> { promise, until }

async function runSearch(text, market) {
  for (const [i, attempt] of searchAttempts(text).entries()) {
    takeCall();
    const items = (market === 'US' ? pickUsStocks : pickIndianStocks)(await searchYahoo(attempt.text, attempt.fuzzy, market));
    if (items.length) return { items, similar: i > 0 };
  }
  return { items: [], similar: false };
}

/** market: 'IN' or 'US' */
export async function searchStocks(input, market = 'IN') {
  // Only letters, numbers, & . and - can be part of a company name.
  const text = String(input).slice(0, 200).toLowerCase().replace(/[^\p{L}\p{M}\p{N}&.-]+/gu, ' ').trim().slice(0, 40).trim();
  if (text.length < 2) return { items: [], similar: false };
  const key = `${market} ${text}`;
  const saved = searches.get(key);
  if (saved && saved.until > Date.now()) return saved.promise;

  const entry = { promise: runSearch(text, market), until: Date.now() + SEARCH_FOR };
  remember(searches, key, entry);
  try {
    return await entry.promise;
  } catch (err) {
    entry.until = 0; // ask again next time
    if (err.status) throw err;
    console.error(`❌ stock search: ${err.message}`);
    throw Object.assign(new Error('Search did not answer. Please try again soon.'), { status: 502 });
  }
}

// ── Prices ──────────────────────────────────────────────────

const quotes = new Map(); // id -> { data, checkedAt }
const running = new Map(); // id -> promise
const BOND_NAMES = new Map(BOND_FUNDS.map(([id, name]) => [id, name])); // Yahoo's names for these are very long
const sparklines = new Map(); // id -> { points, until }
const industries = new Map(); // id -> { value, until } from Yahoo: "Financial Services|Banks—Regional", or "" when Yahoo does not know it

/** "sector|industry". For Indian companies the official NSE sector is used when there is one. */
function industryOf(id) {
  const fromYahoo = industries.get(id)?.value ?? null;
  const official = id.endsWith('.US') ? undefined : NSE_SECTORS.get(id.replace(/\.(NS|BO)$/, ''));
  return official ? `${official}|${fromYahoo?.split('|')[1] ?? ''}` : fromYahoo;
}

async function loadQuotes(ids) {
  await null; // let getStocks note that this is running, before anything can fail
  try {
    takeCall();
    const bySymbol = new Map((await getQuotes(ids.map(yahooName))).map((q) => [q.symbol, q]));
    for (const id of ids) {
      const q = bySymbol.get(yahooName(id));
      const isReal = q?.regularMarketPrice > 0 && isRightKind(id, q);
      const data = isReal
        ? { ...fromQuote(q), name: BOND_NAMES.get(id) ?? cleanCompanyName(q.longName ?? q.shortName ?? id), fetchedAt: Date.now() }
        : quotes.get(id)?.data ?? null; // keep the last good price
      remember(quotes, id, { data, checkedAt: Date.now() });
    }
  } catch (err) {
    console.error(`❌ added stocks: ${err.message}`);
  } finally {
    for (const id of ids) running.delete(id);
  }
}

async function loadIndustry(id) {
  if (industries.get(id)?.until > Date.now()) return;
  try {
    takeCall();
    const hit = (await searchYahoo(yahooName(id), false, id.endsWith('.US') ? 'US' : 'IN')).find((q) => q.symbol === yahooName(id));
    remember(industries, id, { value: [hit?.sector, hit?.industry].filter(Boolean).join('|'), until: Date.now() + 7 * DROP_AFTER });
  } catch {
    remember(industries, id, { value: industries.get(id)?.value ?? null, until: Date.now() + 5 * MINUTE });
  }
}

const waiting = new Set();
let drawing = false;
async function loadSparklines() {
  if (drawing) return;
  drawing = true;
  for (const id of waiting) {
    if (!(sparklines.get(id)?.until > Date.now())) try {
      remember(sparklines, id, { points: (await getChart(id, '1M')).points.map((p) => p.price), until: Date.now() + SPARKLINE_FOR });
    } catch {
      remember(sparklines, id, { points: [], until: Date.now() + 5 * MINUTE });
    }
    await loadIndustry(id);
    waiting.delete(id);
  }
  drawing = false;
}

/** Prices for the asked companies. Unknown companies are simply left out. */
export async function getStocks(input) {
  const asked = [...new Set(input)].slice(0, MAX_PER_REQUEST);
  const ids = asked.filter(isStockId);
  const fundCodes = asked.filter(isFundId).map((id) => parseInt(id, 10));
  const fundPrices = fundCodes.length ? getFundPrices(fundCodes) : {};
  const due = ids.filter((id) => !running.has(id) && !(Date.now() - quotes.get(id)?.checkedAt < QUOTE_FOR));
  if (due.length) {
    const job = loadQuotes(due);
    for (const id of due) running.set(id, job);
  }
  await Promise.all(ids.map((id) => running.get(id)));

  const now = Date.now();
  const assets = {};
  for (const id of ids) {
    const data = quotes.get(id)?.data;
    if (!data || now - data.fetchedAt > DROP_AFTER) continue;
    const line = sparklines.get(id);
    if (!(line?.until > now && industries.get(id)?.until > now) && waiting.size < MAX_PER_REQUEST) waiting.add(id);
    assets[id] = { ...data, sparkline: line?.points ?? [], industry: industryOf(id), stale: now - data.fetchedAt > OLD_AFTER };
  }
  loadSparklines();
  for (const [code, fund] of Object.entries(await fundPrices)) assets[`${code}.MF`] = fund;
  return { refreshing: ids.some((id) => waiting.has(id)) || (fundCodes.length > 0 && isLoadingPrices()), assets };
}
