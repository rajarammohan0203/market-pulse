// Indian mutual funds: today's prices from AMFI, older prices from AMFI (returns) and mfapi.in (charts), search and comparison.
import { getFundHistory, getNavFile, getOldNavFile } from './sources.js';
import { compareGrowth, createBudget, fundIndex, growthOf, monthsBefore, parseNavs, parseOldNavs, pointsFrom, searchFunds } from './lib.js';
import { GROWTH_PLANS, TOP_FUNDS } from './topfunds.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const NAVS_FOR = 60 * MINUTE;       // fund prices change once a day, in the evening
const RETRY_AFTER = 5 * MINUTE;
const HISTORY_FOR = 12 * 60 * MINUTE;
const VISITOR_RETRY = 30_000;      // a person who tries again should not wait 5 minutes
const MAX_WAIT = 8000;
const MAX_HISTORIES = 400;          // so strange requests cannot fill the memory
export const MAX_COMPARE = 3;

const MONTHS = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12, '3Y': 36, '5Y': 60 };
const GAP = { '3Y': 7, '5Y': 7 };   // days between two points, so long charts stay light

const takeCall = createBudget(60);

export class FundError extends Error {
  constructor(message, status = 404) {
    super(message);
    this.status = status;
  }
}

// ── Today's prices ──────────────────────────────────────────

const TOP = new Map(TOP_FUNDS.map(([code, name, group, size, house, category]) => [code, { code, name, plan: 'Direct', group, size, house, category }]));

// If AMFI does not answer, the listed funds still work with the prices from their history.
let funds = TOP;
let index = fundIndex([...TOP.values()]);
let navs = { running: null, checkedAt: 0, isLoaded: false };

function loadNavs() {
  const wait = navs.isLoaded ? NAVS_FOR : RETRY_AFTER;
  if (navs.running || Date.now() - navs.checkedAt < wait) return navs.running;
  navs.running = getNavFile().then((text) => {
    const list = parseNavs(text, GROWTH_PLANS);
    if (list.length < TOP.size) throw new Error(`only ${list.length} funds in the file`);
    // Big funds first, so the search shows them first. Direct before Regular, because it costs less.
    const size = (f) => TOP.get(f.code)?.size ?? 0;
    list.sort((a, b) => size(b) - size(a) || a.plan.localeCompare(b.plan) || a.name.length - b.name.length);
    funds = new Map([...TOP, ...list.map((f) => [f.code, { ...TOP.get(f.code), ...f }])]);
    index = fundIndex(list.map((f) => funds.get(f.code)));
    navs.isLoaded = true;
    console.log(`✅ Mutual funds: ${list.length} prices`);
  }).catch((err) => {
    navs.isLoaded = false; // the last good prices stay; only the next try comes sooner
    console.error(`❌ AMFI prices: ${err.message}`);
  }).finally(() => {
    navs.checkedAt = Date.now();
    navs.running = null;
  });
  return navs.running;
}

// ── Older prices ────────────────────────────────────────────

const histories = new Map(); // code -> { promise, points, until }

function loadHistory(code, isVisitor) {
  const saved = histories.get(code);
  const canRetry = isVisitor && saved?.failedAt && Date.now() - saved.failedAt > VISITOR_RETRY;
  if (saved && saved.until > Date.now() && !canRetry) return saved.promise;
  if (isVisitor) takeCall();
  const entry = { points: saved?.points, until: Date.now() + HISTORY_FOR };
  entry.promise = getFundHistory(code, monthsBefore(Date.now(), 60) - 20 * DAY).then((points) => {
    if (points.length < 2) throw new Error('too few prices');
    entry.points = points;
    return points;
  }).catch((err) => {
    console.error(`❌ fund ${code}: ${err.message}`);
    entry.until = Date.now() + RETRY_AFTER;
    if (entry.points) return entry.points; // yesterday's history is still correct
    entry.failedAt = Date.now();
    throw err;
  });
  histories.delete(code);
  histories.set(code, entry);
  if (histories.size > MAX_HISTORIES) histories.delete(histories.keys().next().value);
  return entry.promise;
}

// ── Returns from AMFI ───────────────────────────────────────
// mfapi.in needs one slow request per fund. AMFI gives all funds on one old day in one file, so seven files are enough.

const OLD_WINDOW = 8 * DAY;         // long enough for weekends and holidays
const OLD_RETRY = MINUTE;
const OLD_RANGES = ['1Y', '3Y', '5Y', 'now', '6M', '3M', '1M']; // the ones on the cards first
const oldNavs = new Map(); // range -> { newest, prices: Map(code -> points) }
let old = { running: null, retryAt: 0 };

const newestDay = () => {
  let newest = 0;
  for (const code of TOP.keys()) newest = Math.max(newest, funds.get(code).time ?? 0);
  return newest || Math.floor(Date.now() / DAY) * DAY; // AMFI's daily file did not come
};

function loadOldNavs() {
  const newest = newestDay();
  const due = OLD_RANGES.filter((range) => oldNavs.get(range)?.newest !== newest);
  if (old.running || !due.length || Date.now() < old.retryAt) return;
  old.running = (async () => {
    for (const range of due) {
      const to = range === 'now' ? newest : monthsBefore(newest, MONTHS[range]);
      try {
        const prices = parseOldNavs(await getOldNavFile(to - OLD_WINDOW, to), TOP);
        if (prices.size < TOP.size / 3) throw new Error(`only ${prices.size} funds in the file`);
        oldNavs.set(range, { newest, prices });
      } catch (err) {
        old.retryAt = Date.now() + OLD_RETRY;
        console.error(`❌ AMFI old prices ${range}: ${err.message}`);
      }
    }
  })().finally(() => { old.running = null; });
}

/** The last old price on or before this time. */
function oldPrice(code, range, time) {
  const point = oldNavs.get(range)?.prices.get(code)?.filter((p) => p.time <= time).at(-1);
  return point && time - point.time <= OLD_WINDOW + 2 * DAY ? point : null;
}

const growthSince = (point, last) => (point ? growthOf([point, last]) : null);

/** The history plus today's AMFI price, which is often some hours newer. */
function pointsOf(code) {
  const points = histories.get(code)?.points;
  const fund = funds.get(code);
  if (!points || !(fund?.time > points.at(-1).time)) return points;
  return [...points, { time: fund.time, price: fund.nav }];
}

/** The main numbers of one fund. Null always means "we do not know". */
function describe(code) {
  const fund = funds.get(code);
  const points = pointsOf(code);
  const last = points?.at(-1) ?? (fund.nav ? { time: fund.time, price: fund.nav } : null);
  if (!last) return null;
  const returns = Object.fromEntries(Object.entries(MONTHS).map(([range, months]) => {
    const start = monthsBefore(last.time, months);
    return [range, points ? (points[0].time <= start ? growthOf(pointsFrom(points, start)) : null) : growthSince(oldPrice(code, range, start), last)];
  }));
  return {
    code, name: fund.name, plan: fund.plan, house: fund.house, category: fund.category, size: fund.size ?? null,
    nav: last.price, navTime: last.time, returns,
    dayChange: points ? growthOf(points.slice(-2)) : growthSince(oldPrice(code, 'now', last.time - 1), last),
    isComplete: Boolean(points) || OLD_RANGES.every((range) => oldNavs.has(range)), // then an empty return means: the fund is too new
  };
}

// Two at a time, to be gentle with the source.
let filling = false;
async function fillTop() {
  if (filling) return;
  const due = [...TOP.keys()].filter((code) => !(histories.get(code)?.until > Date.now()));
  if (!due.length) return; // nothing to do, so do not tell the page that we are still loading
  filling = true;
  const slow = [];
  const work = async (list, onFail) => {
    for (let code = list.shift(); code; code = list.shift()) await loadHistory(code).catch(() => onFail(code));
  };
  await Promise.all([work(due, (code) => slow.push(code)), work(due, (code) => slow.push(code))]);
  // One more try for the few that did not answer, but not when the whole website is down.
  if (slow.length <= 20) {
    for (const code of slow) histories.delete(code);
    await work(slow, () => {});
  }
  filling = false;
}

const upTo = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

/** The listed funds. Answers straight away with what we have. Only the first visitor waits a little. */
export async function getFunds() {
  const running = loadNavs();
  if (running && funds === TOP) await upTo(running, 4000);
  if (!navs.running) loadOldNavs(); // it needs the newest day
  fillTop();
  const list = [...TOP.keys()].map(describe).filter(Boolean);
  const isMissing = list.length < TOP.size || list.some((f) => !f.isComplete);
  return { refreshing: Boolean(navs.running || old.running) || (filling && isMissing), expected: TOP.size, funds: Object.fromEntries(list.map((f) => [f.code, f])) };
}

export const isLoadingPrices = () => navs.running !== null && funds === TOP;

/** Prices for the funds that people own. Unknown or closed funds are left out. */
export async function getFundPrices(codes) {
  const running = loadNavs();
  if (running && funds === TOP) await upTo(running, 2500); // share prices wait for this answer too
  return Object.fromEntries(codes.flatMap((code) => {
    const fund = funds.has(code) ? describe(code) : null;
    if (!fund) return [];
    const change = fund.dayChange === null ? null : fund.nav - fund.nav / (1 + fund.dayChange / 100);
    return [[code, {
      name: fund.name, price: fund.nav, change, changePercent: fund.dayChange, asOf: fund.navTime, source: 'AMFI', industry: `Fund|${fund.category}`,
      fetchedAt: Date.now(), stale: Date.now() - fund.navTime > 10 * DAY,
    }]];
  }));
}

export async function findFunds(input) {
  const running = loadNavs();
  if (running && funds === TOP) await upTo(running, 8000);
  const text = String(input).slice(0, 80).trim();
  if (text.length < 2) return { items: [], similar: false };
  const { items, similar } = searchFunds(index, text);
  return { similar, items: items.map(({ code, name, plan, house, category, nav }) => ({ code, name, plan, house, category, nav: nav ?? null })) };
}

/** One to three fund codes from a visitor -> the funds. */
export async function askedFunds(input) {
  const codes = [...new Set(input)];
  if (!codes.length || codes.length > MAX_COMPARE || !codes.every((c) => /^\d{1,7}$/.test(c))) {
    throw new FundError(`Choose 1 to ${MAX_COMPARE} funds.`, 400);
  }
  const running = loadNavs();
  if (running && funds === TOP) await upTo(running, 8000);
  const ids = codes.map(Number);
  if (!ids.every((code) => funds.has(code))) throw new FundError('Unknown fund, or it is closed now.');
  return ids.map((code) => funds.get(code));
}

/** Growth of one to three funds on one chart. */
export async function getFundChart(input, range) {
  if (!Object.hasOwn(MONTHS, range)) throw new FundError(`Unknown range. Use ${Object.keys(MONTHS).join(', ')}.`, 400);
  const ids = (await askedFunds(input)).map((fund) => fund.code);
  try {
    // The loading goes on after this limit, so the next try is often successful.
    await upTo(Promise.all(ids.map(async (code) => loadHistory(code, true))), MAX_WAIT);
  } catch (err) {
    if (err.status) throw err;
    throw new FundError('Older fund prices are not available right now. Please try again soon.', 502);
  }
  const lists = ids.map(pointsOf);
  if (!lists.every(Boolean)) throw new FundError('Older fund prices need more time.', 503);
  const wanted = monthsBefore(Math.max(...lists.map((points) => points.at(-1).time)), MONTHS[range]);
  const { start, rows } = compareGrowth(lists, wanted, (GAP[range] ?? 0) * DAY);
  if (rows.length < 2) throw new FundError('This fund is too new for a chart.');
  const youngest = start > wanted ? ids[lists.findIndex((points) => points[0].time === start)] : null;
  return { range, start, isFull: youngest === null, youngest, rows, funds: ids.map(describe) };
}

