// Pure helpers: no network and no shared state, so they are easy to test.

export const TROY_OZ_TO_GRAMS = 31.1035;
const DAY = 24 * 60 * 60 * 1000;

/** "1,234.5%" -> 1234.5. Anything that is not a number -> null. */
export function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : parseFloat(String(value).replace(/[,%₹$\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export const round = (n, digits = 2) => (n === null ? null : Number(n.toFixed(digits)));

/** Change between two prices. Null (not 0) when we do not know the older price. */
export function changeFrom(price, previous) {
  if (price === null || !previous) return { change: null, changePercent: null };
  return { change: round(price - previous, 4), changePercent: round(((price - previous) / previous) * 100, 4) };
}

// ── Page parsers ────────────────────────────────────────────

/** Visible text of a piece of HTML. */
const textOf = (html) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#8377;|&#x20b9;/gi, '₹')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function readRemixData(html) {
  const match = html.match(/window\.__remixContext\s*=\s*({.*?});<\/script>/s);
  if (!match) throw new Error('page layout changed (no data block)');
  return JSON.parse(match[1]);
}

/**
 * Every list in the page data that looks like [{ date, prices: { [key]: number } }], longest first.
 * The page has a 2-day list for each city, and one long list for the page's own place. We want the long one.
 */
const priceLists = (data, key) => findPriceLists(data, key).sort((a, b) => b.length - a.length);

function findPriceLists(node, key, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (Array.isArray(node) && node[0]?.prices?.[key]) found.push(node);
  else for (const child of Object.values(node)) findPriceLists(child, key, found);
  return found;
}

const toPoints = (list, pick) =>
  list
    .map((entry) => ({ time: new Date(entry.date).getTime(), price: toNumber(pick(entry)) }))
    .filter((p) => Number.isFinite(p.time) && p.price > 0)
    .sort((a, b) => a.time - b.time);

const lastTwo = (points) => ({
  price: points.at(-1).price,
  ...changeFrom(points.at(-1).price, points.at(-2)?.price),
});

export function parseGold(html) {
  const [list] = priceLists(readRemixData(html), '22K_1G');
  if (!(list?.length >= 2)) throw new Error('gold prices not found on page');
  const asset = (key) => {
    const history = toPoints(list, (e) => e.prices[key]);
    if (!history.length) throw new Error(`${key} price not found`);
    return { ...lastTwo(history), history };
  };
  const xau22k = asset('22K_1G');
  // The page's own 24K price is only "22K plus 5%". By purity, 24K gold is 24/22 of the 22K price.
  const history = xau22k.history.map((p) => ({ time: p.time, price: round((p.price * 24) / 22) }));
  return { xau: { ...lastTwo(history), history }, xau22k };
}

export function parseSilver(html) {
  const headline = [...textOf(html).matchAll(/₹\s*([0-9,]+(?:\.[0-9]+)?)/g)]
    .map((m) => toNumber(m[1]))
    .find((p) => p >= 50 && p <= 1000);
  if (!headline) throw new Error('silver price not found on page');

  // Only trust a list whose newest price is the headline price.
  let points = [];
  try {
    points = priceLists(readRemixData(html), '1G')
      .map((l) => toPoints(l, (e) => e.prices['1G']))
      .find((p) => p.length >= 2 && p.at(-1).price === headline) ?? [];
  } catch { /* the headline price alone is still correct */ }
  return {
    price: headline,
    ...changeFrom(headline, points.at(-2)?.price),
    ...(points.length ? { history: points } : {}),
  };
}

/** ParkPlus city page: current price plus about 180 days of real daily prices. */
export function parseFuel(html, city = 'Chennai') {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const graph = match && JSON.parse(match[1]).props?.pageProps?.fuelGraph;
  if (!graph?.points?.length) throw new Error('fuel prices not found on page');
  if (graph.city !== city) throw new Error(`expected ${city} but page shows ${graph.city}`);
  const history = toPoints(graph.points, (e) => e.price);
  if (!history.length) throw new Error('fuel history is empty');
  return { ...lastTwo(history), history };
}

export function parseDiamond(html) {
  const prices = [...html.matchAll(/Rs\.\s*([0-9,]+)/g)].map((m) => toNumber(m[1]));
  if (prices.length < 8) throw new Error('diamond prices not found on page');
  // Items 4 and 5 are the low and high retail price per carat for a common small diamond.
  return { price: Math.round((prices[4] + prices[5]) / 2), change: null, changePercent: null };
}

export function parseTradingEconomics(html, name) {
  const byId = (...ids) => {
    for (const id of ids) {
      const value = toNumber(html.match(new RegExp(`\\bid=["']?${id}["']?[^>]*>([^<]*)<`))?.[1]?.trim());
      if (value !== null) return value;
    }
    return null;
  };
  let price = byId('data-value', 'market-data-value');
  let change = byId('data-change', 'market-data-change');
  let changePercent = byId('data-percent', 'market-data-percent');

  if (price === null) {
    // Otherwise use the table row that starts with the commodity name.
    for (const [row] of html.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)) {
      const text = textOf(row);
      if (!text.toLowerCase().startsWith(name.toLowerCase())) continue;
      const parts = text.split(' ');
      const i = parts.findIndex((p) => /^[0-9,]+\.[0-9]+$/.test(p));
      if (i < 0) continue;
      price = toNumber(parts[i]);
      change = toNumber(parts[i + 1]);
      changePercent = parts[i + 2]?.includes('%') ? toNumber(parts[i + 2]) : null;
      break;
    }
  }
  if (!(price > 0)) throw new Error('price not found on page');
  return { price, change, changePercent };
}

// ── Chart maths ─────────────────────────────────────────────

/** Keep only the latest trading day, using the exchange's own time zone. */
export function lastSession(points, gmtOffsetSeconds = 0) {
  if (!points.length) return [];
  const day = (t) => Math.floor((t + gmtOffsetSeconds * 1000) / DAY);
  const last = points.at(-1).time;
  const session = points.filter((p) => day(p.time) === day(last));
  // Just after midnight a 24-hour market has very few points, so show the last 24 hours instead.
  return session.length >= 6 ? session : points.filter((p) => p.time > last - DAY);
}

/** Combine two series by date: each point of `a` with the latest point of `b` at or before it. */
export function combine(a, b, fn) {
  if (!b.length) return [];
  let i = 0;
  return a.map((p) => {
    while (i + 1 < b.length && b[i + 1].time <= p.time) i++;
    return { time: p.time, price: fn(p.price, b[i].price) };
  });
}

/** Keep points at least `gap` apart, always keeping the newest one. */
export function thin(points, gap) {
  const kept = [];
  for (const p of [...points].reverse()) {
    if (!kept.length || kept.at(-1).time - p.time >= gap) kept.push(p);
  }
  return kept.reverse();
}

/**
 * Real local prices first. For older dates, use the world price scaled so that
 * both lines meet at the oldest local price. The scaled part is an estimate.
 */
export function extendBack(local, world) {
  const joinAt = local[0];
  const older = world.filter((p) => p.time < joinAt.time);
  if (!older.length) return local;
  const scale = joinAt.price / older.at(-1).price;
  return [...older.map((p) => ({ time: p.time, price: p.price * scale })), ...local];
}

/** The same day some months earlier: 31 March minus 1 month is 28 (or 29) February. */
export function monthsBefore(time, months) {
  const d = new Date(time);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

/** Points from the last price at or before `start`, so growth is counted from the right day even after a holiday. */
export function pointsFrom(points, start) {
  let i = 0;
  while (i + 1 < points.length && points[i + 1].time <= start) i++;
  return points.slice(i);
}

/** Growth in % from the first point to the last. */
export const growthOf = (points) => (points.length < 2 ? null : round((points.at(-1).price / points[0].price - 1) * 100));

/** Like thin, but the first point stays too, because growth is counted from it. */
export function thinInside(points, gap) {
  const kept = gap ? thin(points, gap) : points;
  return kept.length && kept[0] !== points[0] ? [points[0], ...kept] : kept;
}

export function rangeOf(points) {
  const prices = points.map((p) => p.price);
  return { low: Math.min(...prices), high: Math.max(...prices) };
}

export function roundPoints(points) {
  return points.map((p) => ({ time: p.time, price: round(p.price, p.price < 10 ? 4 : 2) }));
}

/** Allows a number of calls per minute, for all visitors together, so nobody can use us to flood another website. */
export function createBudget(perMinute) {
  let calls = [];
  return () => {
    const now = Date.now();
    calls = calls.filter((time) => now - time < 60_000);
    if (calls.length >= perMinute) {
      throw Object.assign(new Error('Too many requests right now. Please try again in a minute.'), { status: 429 });
    }
    calls.push(now);
  };
}

// ── Company search ──────────────────────────────────────────

/** "The Karnataka Bank Limited" -> "Karnataka Bank" */
export const cleanCompanyName = (name) =>
  name.replace(/&amp;/g, '&').replace(/^The\s+/i, '').replace(/[\s,]+(Limited|Ltd\.?|Inc\.?)$/i, '').trim();

/** Keeps Indian shares only, and shows a company once when it is on both NSE and BSE. */
export function pickIndianStocks(quotes) {
  const found = new Map();
  for (const q of quotes) {
    const match = /^([A-Z0-9&-]{1,20})\.(NS|BO)$/.exec(q.symbol ?? '');
    if (!match || !['EQUITY', 'ETF'].includes(q.quoteType)) continue;
    const [id, symbol, market] = match;
    if (found.has(symbol) && market === 'BO') continue;
    found.set(symbol, { id, symbol, name: cleanCompanyName(q.longname ?? q.shortname ?? symbol), exchange: market === 'NS' ? 'NSE' : 'BSE' });
  }
  return [...found.values()].slice(0, 8);
}

const US_EXCHANGES = { NMS: 'NASDAQ', NGM: 'NASDAQ', NCM: 'NASDAQ', NYQ: 'NYSE', ASE: 'NYSE American', PCX: 'NYSE Arca', BTS: 'Cboe' };

/** Keeps shares and funds from the big US exchanges only. Leaves out unofficial "OTC" markets, where scams are common. */
export const pickUsStocks = (quotes) =>
  quotes
    .filter((q) => /^[A-Z]{1,5}(-[A-Z])?$/.test(q.symbol ?? '') && ['EQUITY', 'ETF'].includes(q.quoteType) && Object.hasOwn(US_EXCHANGES, q.exchange))
    .map((q) => ({ id: `${q.symbol}.US`, symbol: q.symbol, name: cleanCompanyName(q.longname ?? q.shortname ?? q.symbol), exchange: US_EXCHANGES[q.exchange] }))
    .slice(0, 8);

/** What to search, in order. The later ones forgive spelling mistakes: "kartnatka bacnk" -> "kar bac" -> "kar". */
export function searchAttempts(text) {
  const words = text.split(' ');
  const starts = words.map((word) => word.slice(0, 3));
  const attempts = [{ text }];
  if (words.length > 1) {
    attempts.push({ text: starts.join(' ') });
    if (words.length > 2) attempts.push({ text: starts.slice(0, 2).join(' ') });
    if (words[0].length > 3) attempts.push({ text: words[0].slice(0, 4) });
    attempts.push({ text: starts[0] });
  } else if (text.length > 3) {
    attempts.push({ text, fuzzy: true });
  }
  return attempts;
}

// ── Mutual funds ────────────────────────────────────────────

const KEEP_CAPITALS = new Set(['SBI', 'HDFC', 'UTI', 'ICICI', 'DSP', 'HSBC', 'LIC', 'PSU', 'MNC', 'ESG', 'ELSS', 'ETF', 'FOF', 'IDBI', 'PGIM', 'NYSE', 'FANG', 'BSE', 'CRISIL', 'IBX', 'SDL', 'IDFC', 'CASE', 'REIT', 'NASDAQ', 'USD', 'NBFC', 'AAA', 'ONE', 'BNP', 'ITI', 'JM', 'NJ', 'US', 'MF', 'II', 'III', 'IV']);

/** "SBI SMALL CAP FUND" -> "SBI Small Cap Fund", and without notes such as "(erstwhile ...)" */
export function cleanFundName(name) {
  const text = name
    .replace(/\((erstwhile|formerly|existing|previously)[^)]*\)?/gi, ' ')
    .replace(/^([A-Z]+) - /, '$1 ')
    .replace(/\s+/g, ' ')
    .replace(/[\s.-]+$/, '')
    .trim();
  const isShouting = !/[a-z]/.test(text);
  return text.replace(/[A-Z]{2,}/g, (word) => (KEEP_CAPITALS.has(word) || (word.length <= 3 && !isShouting) ? word : word[0] + word.slice(1).toLowerCase()));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * AMFI's daily price file. Keeps only funds that people can buy now, and only the "growth" option:
 * the other option (IDCW) pays money out, so its price drops and would look like a loss.
 * The file does not say the plan of some funds. For those, `growthPlans` gives it: { code: 'Direct' or 'Regular' }.
 */
export function parseNavs(text, growthPlans = {}) {
  const funds = [];
  let category = null; // null inside closed funds and ETFs
  let house = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const section = /^(Open|Close|Interval)[^(;]*\((.*)\)$/.exec(line);
    if (section) {
      const [kind, ...rest] = section[2].split(' - ');
      category = section[1] === 'Open' && !/ETF|Exchange Traded/i.test(section[2]) ? (rest.join(' - ') || kind).trim() : null;
      continue;
    }
    const parts = line.split(';');
    if (parts.length === 1 && line) { house = line.replace(/\s+Mutual Fund$/i, ''); continue; }
    if (parts.length !== 8 || !category || !/^\d+$/.test(parts[0])) continue;
    const [code, , , name, givenPlan, givenOption, nav, date] = parts.map((p) => p.trim());
    const isUnclear = (!givenPlan || !givenOption) && Object.hasOwn(growthPlans, code);
    const plan = isUnclear ? `${growthPlans[code]} Plan` : givenPlan;
    const option = isUnclear ? 'Growth' : givenOption;
    const isGrowth = /growth|cumulative/i.test(option) && !/idcw|dividend|bonus|unclaimed|institutional|retail|investor education/i.test(option);
    const isUsual = /^(Direct|Regular) Plan$/i.test(plan) && !/unclaimed|segregated portfolio \d/i.test(name);
    const [, day, month, year] = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(date) ?? [];
    const time = Date.UTC(Number(year), MONTHS.indexOf(month), Number(day));
    const price = toNumber(nav);
    if (!isGrowth || !isUsual || !(price > 0) || !Number.isFinite(time)) continue;
    funds.push({ code: Number(code), name: cleanFundName(name), oldName: /\((?:erstwhile|formerly)[^)]*/i.exec(name)?.[0], plan: /^direct/i.test(plan) ? 'Direct' : 'Regular', house, category, nav: price, time });
  }
  // Closed and merged funds stay in the file with a very old price.
  const newest = funds.reduce((max, f) => Math.max(max, f.time), 0);
  return funds.filter((f) => newest - f.time <= 15 * DAY);
}

/** AMFI's file with old prices (its columns are in another order) -> fund code -> prices, oldest first. Only for the asked funds. */
export function parseOldNavs(text, codes) {
  const found = new Map();
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split(';');
    const code = Number(parts[0]);
    if (parts.length !== 8 || !codes.has(code)) continue;
    const [, day, month, year] = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(parts[7].trim()) ?? [];
    const time = Date.UTC(Number(year), MONTHS.indexOf(month), Number(day));
    const price = toNumber(parts[6]);
    if (!(price > 0) || !Number.isFinite(time)) continue;
    if (!found.has(code)) found.set(code, []);
    found.get(code).push({ time, price });
  }
  for (const points of found.values()) points.sort((a, b) => a.time - b.time);
  return found;
}

const wordsOf = (text) => text.toLowerCase().split(/[^\p{L}\p{N}&]+/u).filter(Boolean);

/** How many letters to change, add or remove. Stops at `max`. */
export function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

const FILLER = new Set(['fund', 'funds', 'mutual', 'plan', 'growth', 'option', 'the', 'scheme']);

/** Prepares funds for searching. Big funds should come first in the list. */
export function fundIndex(funds) {
  const rows = funds.map((fund) => {
    const words = wordsOf(`${fund.name} ${fund.house} ${fund.plan} ${fund.oldName ?? ''}`);
    return { fund, words, joined: words.join('') };
  });
  return { rows, vocabulary: [...new Set(rows.flatMap((r) => r.words))] };
}

/** Many people still use the old name "Bluechip" for large cap funds. */
const RENAMED = [/\bblue\s?chip\b/g, 'large cap'];

/** Finds funds that have every word. Forgives small spelling mistakes: "parag parik flexi", "midcap". */
export function searchFunds(index, text, limit = 12) {
  const { rows, vocabulary } = index;
  const all = wordsOf(text).slice(0, 8);
  const useful = all.filter((w) => !FILLER.has(w));
  let words = useful.length ? useful : all;
  if (!words.length) return { items: [], similar: false };

  let similar = false;
  words = words.map((word) => {
    if (word.length < 4 || rows.some((r) => r.joined.includes(word))) return word;
    const max = word.length < 7 ? 1 : 2;
    let best = null;
    for (const known of vocabulary) {
      const d = distance(word, known, max);
      if (d <= max && (!best || d < best.d)) best = { d, known };
    }
    if (best) similar = true;
    return best?.known ?? word;
  });

  const found = [];
  for (const row of rows) {
    let score = 0;
    for (const word of words) {
      const points = row.words.includes(word) ? 3 : row.words.some((w) => w.startsWith(word)) ? 2 : word.length >= 3 && row.joined.includes(word) ? 1 : 0;
      if (!points) { score = 0; break; }
      score += points;
    }
    // A big, listed fund is more likely the one people look for.
    if (score) found.push({ fund: row.fund, score: score + (row.fund.size ? 2 : 0) });
  }
  if (!found.length) {
    const newer = words.join(' ').replace(...RENAMED);
    if (newer !== words.join(' ')) return { ...searchFunds(index, newer, limit), similar: true };
  }
  // Sorting keeps the order of equal scores, so big funds stay first.
  return { items: found.sort((a, b) => b.score - a.score).slice(0, limit).map((f) => f.fund), similar };
}

/**
 * Puts funds on one chart. Every line starts at 0% on the same day, so the comparison is fair.
 * lists: price points of each fund, oldest first. Gives rows of { time, values } in %.
 */
export function compareGrowth(lists, wantedStart, gap = 0) {
  const start = Math.max(wantedStart, ...lists.map((points) => points[0].time));
  const cut = lists.map((points) => pointsFrom(points, start));
  const times = [...new Set([start, ...cut.flatMap((points) => points.map((p) => p.time))])].filter((t) => t >= start).sort((a, b) => a - b);
  const at = cut.map(() => 0);
  const rows = times.map((time) => ({
    time,
    values: cut.map((points, i) => {
      while (at[i] + 1 < points.length && points[at[i] + 1].time <= time) at[i]++;
      return round((points[at[i]].price / points[0].price - 1) * 100);
    }),
  }));
  return { start, rows: thinInside(rows, gap) };
}

/** One fund of the Capital Friends collection -> only what we show. The same share twice (such as a second line) is added up. */
export function parseHoldings(file) {
  if (!Array.isArray(file?.holdings) || !/^20\d\d-\d\d$/.test(file.month) || !(Math.abs(file.total - 100) <= 5)) throw new Error('strange list of holdings');
  const shares = new Map();
  for (const { name, isin, industry, asset, weight } of file.holdings) {
    if (!/^(Foreign )?Equity$/.test(asset) || !name || !Number.isFinite(weight)) continue;
    const id = isin || name;
    const sum = (shares.get(id)?.weight ?? 0) + weight;
    shares.set(id, { id, name: String(name), industry: String(industry ?? ''), isForeign: asset !== 'Equity', weight: sum });
  }
  return {
    month: file.month,
    source: /^https:\/\//.test(file.source) ? file.source : null,
    hedged: file.assets?.arbitrage ?? 0,
    shares: [...shares.values()].map((s) => ({ ...s, weight: round(s.weight) })).filter((s) => s.weight > 0).sort((a, b) => b.weight - a.weight),
  };
}

// ── Economy ─────────────────────────────────────────────────

/** Loads something once for all visitors, keeps the last good answer, and tries again sooner after a problem. */
export function keepFresh(name, load, every, retryAfter = 2 * 60_000) {
  let value = null;
  let checkedAt = null;
  let next = 0;
  let running = null;
  const refresh = () => {
    if (running || Date.now() < next) return;
    running = Promise.resolve().then(load).then((answer) => {
      value = answer;
      checkedAt = Date.now();
      next = checkedAt + every;
    }).catch((err) => {
      console.error(`❌ ${name}: ${err.message}`);
      next = Date.now() + retryAfter;
    }).finally(() => { running = null; });
  };
  return {
    last: () => value,
    async get(wait) {
      refresh();
      if (value === null && running) {
        let timer;
        await Promise.race([running, new Promise((resolve) => { timer = setTimeout(resolve, wait); })]);
        clearTimeout(timer);
      }
      return { value, checkedAt, isWaiting: value === null && running !== null };
    },
  };
}

const isRate = (value) => value !== null && value > 0 && value < 25;

/** The "Current Rates" box on the RBI home page. */
export function parseRbi(html) {
  const text = textOf(html);
  const rate = (label) => {
    const value = toNumber(text.match(new RegExp(`${label}\\s*:\\s*([\\d.]+)\\s*%`, 'i'))?.[1]);
    return isRate(value) ? value : null;
  };
  const repo = rate('Policy Repo Rate');
  if (repo === null) throw new Error('repo rate not found on page');

  const market = text.match(/Government Securities Market([\s\S]{0,900}?)Capital Market/i)?.[1] ?? '';
  const bonds = [...market.matchAll(/([\d.]+)% GS (20\d\d)\s*:\s*([\d.]+)\s*%/g)]
    .map(([, coupon, year, now]) => ({ year: Number(year), coupon: toNumber(coupon), yield: toNumber(now) }))
    .filter((bond) => isRate(bond.yield) && isRate(bond.coupon));
  const date = Date.parse(`${market.match(/# as on ([A-Z][a-z]+ \d{1,2}, 20\d\d)/)?.[1]} UTC`);
  const deposit = text.match(/Term Deposit Rate[^:]{0,20}:\s*([\d.]+)%\s*-\s*([\d.]+)%/i);
  return {
    repo, sdf: rate('Standing Deposit Facility Rate'), msf: rate('Marginal Standing Facility Rate'),
    crr: rate('CRR'), slr: rate('SLR'), tbill91: rate('91 day T-bills'),
    deposit: deposit ? [toNumber(deposit[1]), toNumber(deposit[2])] : null,
    bonds, bondsDate: Number.isFinite(date) ? date : null,
  };
}

/** Second source for the repo rate. */
export function parseRepoRate(html) {
  const value = toNumber(html.match(/benchmark interest rate in India was last recorded at ([\d.]+) percent/i)?.[1]?.replace(/\.$/, ''));
  if (!isRate(value)) throw new Error('repo rate not found on page');
  return value;
}

/** IMF answer -> [{ key: { COUNTRY: "IND", ... }, values: { "2026": 1.5 } }] */
export function parseSdmx({ data }) {
  const { series, observation } = data.structures[0].dimensions;
  const periods = observation[0].values.map((v) => v.value ?? v.id);
  return Object.entries(data.dataSets[0].series ?? {}).map(([position, { observations = {} }]) => ({
    key: Object.fromEntries(position.split(':').map((at, i) => [series[i].id, series[i].values[at].id])),
    values: Object.fromEntries(Object.entries(observations)
      .filter(([, row]) => row[0] !== null && row[0] !== '' && Number.isFinite(Number(row[0])))
      .map(([at, row]) => [periods[at], Number(row[0])])),
  }));
}

const OUNCES_IN_TONNE = 1e6 / TROY_OZ_TO_GRAMS;
const monthNumber = (period) => Number(period.slice(0, 4)) * 12 + Number(period.slice(6)) - 1;

/** Gold in tonnes for each country, and how much more it is than one month and one year before. */
export function goldOf(series) {
  const list = series.map(({ key, values }) => {
    const months = new Map(Object.entries(values).map(([period, ounces]) => [monthNumber(period), ounces / OUNCES_IN_TONNE]));
    return { code: key.COUNTRY, months, last: Math.max(...months.keys()) };
  }).filter((c) => c.months.size > 0);
  const newest = Math.max(...list.filter((c) => c.code.length === 3).map((c) => c.last));
  return Object.fromEntries(list.map(({ code, months, last }) => {
    const now = months.get(last);
    const since = (count) => (months.has(last - count) ? round(now - months.get(last - count)) + 0 : null);
    return [code, {
      gold: round(now),
      goldMonth: `${Math.floor(last / 12)}-${String((last % 12) + 1).padStart(2, '0')}`,
      goldYear: since(12),
      goldLast: newest - last <= 3 ? since(1) : null, // an old report says nothing about recent buying
    }];
  }));
}
