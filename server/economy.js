// Interest rates, bond yields, the size of economies, and the gold of central banks.
// Everything comes from official places: RBI, IMF and (for US yields) Yahoo.
import { getPage, getQuotes } from './sources.js';
import { CURRENCIES, CURRENCY_OF } from './currencies.js';
import { goldOf, keepFresh, parseRbi, parseRepoRate, parseSdmx, round } from './lib.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const WAIT = 9000; // only the first visitor after a restart waits, and never longer than this

const IMF = 'https://api.imf.org/external/sdmx/3.0/data/dataflow';
const getJson = async (url) => JSON.parse(await getPage(url, 'application/json'));

// ── Interest rates and bonds ────────────────────────────────

/** The RBI home page. If it does not answer, at least the repo rate comes from a second website. */
const rbi = keepFresh('RBI rates', async () => {
  try {
    return { ...parseRbi(await getPage('https://www.rbi.org.in/')), source: 'RBI' };
  } catch (err) {
    console.error(`❌ RBI page: ${err.message}`);
    const last = rbi.last();
    const repo = parseRepoRate(await getPage('https://tradingeconomics.com/india/interest-rate'));
    // Only the repo rate is new. The bond yields keep their own date.
    return { ...(last ?? { bonds: [], bondsDate: null, tbill91: null }), repo, source: 'TradingEconomics' };
  }
}, 15 * MINUTE);

const US_YIELDS = [['^IRX', '3 months'], ['^FVX', '5 years'], ['^TNX', '10 years'], ['^TYX', '30 years']];
const usYields = keepFresh('US yields', async () => {
  const quotes = new Map((await getQuotes(US_YIELDS.map(([symbol]) => symbol))).map((q) => [q.symbol, q]));
  const list = US_YIELDS
    .map(([symbol, time]) => ({ time, yield: quotes.get(symbol)?.regularMarketPrice }))
    .filter((row) => row.yield > -2 && row.yield < 30);
  if (!list.length) throw new Error('no yields');
  return list.map((row) => ({ ...row, yield: round(row.yield) }));
}, 15 * MINUTE);

export async function getEconomy() {
  const [india, us] = await Promise.all([rbi.get(WAIT), usYields.get(WAIT)]);
  return { refreshing: india.isWaiting || us.isWaiting, india: india.value, checkedAt: india.checkedAt, us: us.value };
}

// ── The world ───────────────────────────────────────────────

const GDP = { NGDPD: 'gdp', NGDP_RPCH: 'growth', NGDPDPC: 'perPerson', PCPIPCH: 'inflation' };

// PPPEX: how much local money buys the same as 1 US dollar buys in the US. PPPPC: GDP per person, counted that way.
const POWER = { PPPEX: 'ppp', PPPPC: 'fairPerPerson' };

/** Until April the IMF number for the new year is only a guess, so the last year is shown. */
export const yearToShow = (now) => new Date(now - 90 * 24 * HOUR).getUTCFullYear();

const economies = keepFresh('IMF economies', async () => {
  const series = parseSdmx(await getJson(`${IMF}/IMF.RES/WEO/+/*.${Object.keys({ ...GDP, ...POWER }).join('+')}.A?lastNObservations=8`));
  const year = yearToShow(Date.now());
  const countries = {};
  const power = {};
  for (const { key, values } of series) {
    const value = values[year];
    if (value > 0 && POWER[key.INDICATOR]) (power[key.COUNTRY] ??= {})[POWER[key.INDICATOR]] = value;
    const name = GDP[key.INDICATOR];
    if (value === undefined || !name) continue;
    (countries[key.COUNTRY] ??= {})[name] = round(value);
  }
  if (Object.values(countries).filter((c) => c.gdp > 0).length < 150) throw new Error('too few countries');
  return { year, countries, power };
}, 12 * HOUR);

const gold = keepFresh('IMF gold', async () => {
  const from = new Date();
  from.setUTCMonth(from.getUTCMonth() - 26, 1); // some countries report a year late
  const month = `${from.getUTCFullYear()}-M${String(from.getUTCMonth() + 1).padStart(2, '0')}`;
  const countries = goldOf(parseSdmx(await getJson(`${IMF}/IMF.STA/IL/+/*.RGV_REVS.FTO.M?c%5BTIME_PERIOD%5D=ge:${month}`)));
  if (Object.keys(countries).length < 80) throw new Error('too few countries');
  return countries;
}, 6 * HOUR);

const ALIASES = { WBG: 'PSE' }; // the IMF has its own code for Palestine
const isCountry = (code) => /^[A-Z]{3}$/.test(code) && !['IMF', 'BIS', 'EZB', 'BEA', 'CWX'].includes(code);

export async function getWorld() {
  const [money, metal] = await Promise.all([economies.get(WAIT), gold.get(WAIT)]);
  const countries = {};
  for (const part of [money.value?.countries, metal.value]) {
    for (const [code, data] of Object.entries(part ?? {})) {
      if (isCountry(code)) countries[ALIASES[code] ?? code] = { ...countries[ALIASES[code] ?? code], ...data };
    }
  }
  return {
    refreshing: money.isWaiting || metal.isWaiting,
    year: money.value?.year ?? null,
    hasGold: metal.value !== null,
    world: { gdp: money.value?.countries.G001?.gdp ?? null, gold: metal.value?.G001?.gold ?? null },
    countries,
  };
}

// ── Salaries: what money can buy, and exchange rates ────────

const rates = keepFresh('exchange rates', async () => {
  const quotes = await getQuotes(CURRENCIES.filter((c) => c !== 'USD').map((c) => `${c}=X`));
  const list = quotes.filter((q) => q.regularMarketPrice > 0 && CURRENCIES.includes(q.currency));
  if (list.length < 60) throw new Error('too few currencies');
  return { USD: 1, ...Object.fromEntries(list.map((q) => [q.currency, q.regularMarketPrice])) };
}, 5 * MINUTE);

/**
 * The IMF numbers also tell which exchange rate they were made with. When the live rate is very different, the country
 * has new money or two exchange rates, and nobody could trust the result. Then there is no live rate.
 */
export function salaryBase(power, perPerson, live) {
  const list = Object.entries(CURRENCY_OF).flatMap(([code, currency]) => {
    const { ppp, fairPerPerson } = power[code] ?? {};
    if (!ppp) return [];
    const used = fairPerPerson && perPerson[code]?.perPerson > 0 ? (ppp * fairPerPerson) / perPerson[code].perPerson : null;
    const rate = live?.[currency];
    const isSafe = rate > 0 && used > 0 && rate / used > 0.7 && rate / used < 1.4;
    return [[code, { currency, ppp: Number(ppp.toPrecision(5)), rate: isSafe ? Number(rate.toPrecision(6)) : null }]];
  });
  return Object.fromEntries(list);
}

export async function getSalaryBase() {
  const [money, live] = await Promise.all([economies.get(WAIT), rates.get(WAIT)]);
  return {
    refreshing: money.isWaiting || live.isWaiting,
    year: money.value?.year ?? null,
    ratesAt: live.checkedAt,
    countries: money.value ? salaryBase(money.value.power, money.value.countries, live.value) : {},
  };
}
