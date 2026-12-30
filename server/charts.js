// Price history for the big chart and the small card charts.
import { getHistory } from './sources.js';
import { getPriceHistory } from './market.js';
import { getStocks, isStockId, takeCall, yahooName } from './stocks.js';
import { TROY_OZ_TO_GRAMS, combine, extendBack, growthOf, lastSession, monthsBefore, pointsFrom, rangeOf, roundPoints, thinInside } from './lib.js';
import { QUOTE_SYMBOLS, FUTURES, WORLD_METALS, DAILY_HISTORY, HIDE_52_WEEK, CROSS_RATES, ASSET_IDS } from './assets.js';

const DAY = 24 * 60 * 60 * 1000;

// What we ask Yahoo for. A few extra days, so there is a price at the start even after a long holiday.
const FETCHES = {
  day: { days: 6, interval: '5m', keepFor: 5 }, // 6 days back, so weekends and holidays still show the last session
  week: { days: 14, interval: '15m', keepFor: 15 },
  month: { days: 41, interval: '1d', keepFor: 30 },
  years: { days: 1840, interval: '1d', keepFor: 60 }, // one answer for every range from 3M to 5Y
};
// gap: days between two points, so long charts stay light.
const RANGES = {
  '1D': { fetch: 'day' },
  '1W': { fetch: 'week', days: 7 },
  '1M': { fetch: 'month', months: 1 },
  '3M': { fetch: 'years', months: 3 },
  '1Y': { fetch: 'years', months: 12 },
  '2Y': { fetch: 'years', months: 24, gap: 4 },
  '3Y': { fetch: 'years', months: 36, gap: 7 },
  '5Y': { fetch: 'years', months: 60, gap: 7 },
};
const startOf = ({ days, months }) => (months ? monthsBefore(Date.now(), months) : Date.now() - days * DAY);

export class ChartError extends Error {
  constructor(message, status = 404) {
    super(message);
    this.status = status;
  }
}

// One entry per symbol and range. It stores the promise, so users asking at the same time share one request.
const cache = new Map();

function series(symbol, range, isAdded = false) {
  const key = `${symbol} ${RANGES[range].fetch}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.promise;

  if (isAdded) takeCall();
  const { days, interval, keepFor } = FETCHES[RANGES[range].fetch];
  const to = new Date();
  const promise = getHistory(symbol, { from: new Date(to - days * DAY), to, interval });
  const entry = { promise, until: Date.now() + keepFor * 60_000 };
  cache.set(key, entry);
  if (cache.size > 800) cache.delete(cache.keys().next().value);
  promise.catch((err) => {
    console.error(`❌ chart ${key}: ${err.message}`);
    entry.until = Date.now() + 30_000; // do not hammer a failing source
  });
  return promise;
}

async function yahooChart(symbol, range, isAdded) {
  const { points, gmtOffset } = await series(symbol, range, isAdded);
  return { points: range === '1D' ? lastSession(points, gmtOffset) : points };
}

async function crossChart(id, range) {
  const [inr, other] = await Promise.all([series('USDINR=X', range), series(CROSS_RATES[id], range)]);
  const points = combine(inr.points, other.points, (inrPerUsd, otherPerUsd) => inrPerUsd / otherPerUsd);
  return { points: range === '1D' ? lastSession(points, inr.gmtOffset) : points };
}

async function metalChart(id, range) {
  const local = await getPriceHistory(id);
  if (!local.length) throw new ChartError('Price not loaded yet. Please try again in a moment.', 503);

  if (local[0].time <= startOf(RANGES[range])) return { points: local };

  const [usdPerOz, inrPerUsd] = await Promise.all([series(WORLD_METALS[id], range), series('USDINR=X', range)]);
  const world = combine(usdPerOz.points, inrPerUsd.points, (usd, inr) => (usd / TROY_OZ_TO_GRAMS) * inr);
  return {
    points: extendBack(local, world),
    note: local.length > 1
      ? 'Older part is an estimate, based on world prices and the dollar rate.'
      : 'Estimate, based on world prices and the dollar rate.',
  };
}

async function fuelChart(id, range) {
  const all = await getPriceHistory(id);
  if (all.length < 2) throw new ChartError('Price not loaded yet. Please try again in a moment.', 503);
  const short = all[0].time > startOf(RANGES[range]) + 7 * DAY;
  return {
    points: all,
    note: short ? `Only the last ${Math.round((Date.now() - all[0].time) / DAY)} days are available.` : undefined,
  };
}

const yahooSymbol = (id) => (HIDE_52_WEEK.has(id) ? undefined : (QUOTE_SYMBOLS[id] ?? FUTURES[id]));

export const hasHistory = (id) =>
  Boolean(yahooSymbol(id)) || id in WORLD_METALS || DAILY_HISTORY.has(id) || id in CROSS_RATES;

/**
 * points, plus the growth over the whole range. "isFull" is false when the price history is shorter
 * than the range, for example for a company that joined the market this year.
 */
export async function getChart(id, range) {
  if (!Object.hasOwn(RANGES, range)) throw new ChartError(`Unknown range. Use ${Object.keys(RANGES).join(', ')}.`, 400);
  const isAdded = isStockId(id);
  const isKnown = isAdded ? id in (await getStocks([id])).assets : ASSET_IDS.includes(id);
  if (!isKnown) throw new ChartError('Unknown asset.');
  if (!isAdded && !hasHistory(id)) throw new ChartError('No reliable price history is available for this item.');

  const daily = id in WORLD_METALS || DAILY_HISTORY.has(id);
  if (daily && range === '1D') throw new ChartError('This price changes once a day. Choose 1W or longer.');

  let chart;
  try {
    if (id in WORLD_METALS) chart = await metalChart(id, range);
    else if (DAILY_HISTORY.has(id)) chart = await fuelChart(id, range);
    else if (id in CROSS_RATES) chart = await crossChart(id, range);
    else chart = await yahooChart(isAdded ? yahooName(id) : yahooSymbol(id), range, isAdded);
  } catch (err) {
    if (err instanceof ChartError) throw err;
    if (err.status === 429) throw new ChartError(err.message, 429);
    throw new ChartError('The chart source did not answer. Please try again soon.', 502);
  }
  let { points } = chart;
  let isFull = true;
  if (range !== '1D') {
    const start = startOf(RANGES[range]);
    isFull = points.length > 0 && points[0].time <= start;
    points = pointsFrom(points, start);
  }
  if (points.length < 2) throw new ChartError('No chart data for this range.');
  return {
    assetId: id,
    range,
    points: roundPoints(thinInside(points, isFull ? (RANGES[range].gap ?? 0) * DAY : 0)),
    ...rangeOf(points), // from every day, also the ones left out of the drawing
    growth: range === '1D' ? null : growthOf(points), // for one day, the app shows the change from the last close
    isFull,
    note: chart.note,
  };
}

/** Growth in % for each range, or null when there is no price that old. */
export async function getReturns(id) {
  const ranges = Object.keys(RANGES).filter((range) => range !== '1D');
  const charts = await Promise.allSettled(ranges.map((range) => getChart(id, range)));
  const reason = charts.every((c) => c.status === 'rejected') && charts[0].reason;
  if (reason) throw reason;
  return { returns: Object.fromEntries(ranges.map((range, i) => [range, charts[i].value?.isFull ? charts[i].value.growth : null])) };
}
