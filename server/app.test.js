// @vitest-environment node
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const at = (daysAgo) => Date.now() - daysAgo * 24 * 3600_000;
const calls = vi.hoisted(() => ({ quotes: 0, searches: 0, histories: 0, oldFiles: [], holdings: [], oldRunning: 0 }));

// Fake sources, so the tests never touch the real websites.
const navLine = (code, name, plan, option, nav = 110) => `${code};-;-;${name};${plan};${option};${nav};24-Dec-2026`;
vi.mock('./sources.js', () => ({
  getNavFile: async () => {
    const { TOP_FUNDS } = await import('./topfunds.js');
    return ['Open Ended Schemes(Equity Scheme - Flexi Cap Fund)', 'Test Mutual Fund',
      ...TOP_FUNDS.map(([code, name]) => navLine(code, name, 'Direct Plan', 'Growth')),
      navLine(9001, 'New Star Fund', 'Regular Plan', 'Growth'), navLine(9002, 'No History Fund', 'Direct Plan', 'Growth'), navLine(9003, 'Slow Website Fund', 'Direct Plan', 'Growth')].join('\n');
  },
  getFundHistory: async (code) => {
    calls.histories++;
    if (code === 9002 || code === 118955) throw new Error('offline');
    if (code === 9003) return new Promise(() => {});
    const day = 24 * 3600_000, end = Date.UTC(2026, 11, 23), days = code === 9001 ? 100 : 2000;
    return Array.from({ length: days + 1 }, (_, i) => ({ time: end - (days - i) * day, price: 100 }));
  },
  // The slow website has nothing for 118955 here, so its returns must come from this file.
  getOldNavFile: async (from, to) => {
    calls.oldFiles.push(++calls.oldRunning);
    await new Promise((resolve) => setTimeout(resolve, 5));
    calls.oldRunning--;
    if (calls.oldFiles.length === 1) throw new Error('offline'); // the first file fails once
    const { TOP_FUNDS } = await import('./topfunds.js');
    const d = new Date(to - 24 * 3600_000).toUTCString().split(' ');
    return TOP_FUNDS.map(([code, name]) => `${code};${name};Direct Plan;Growth;-;-;55;${d[1]}-${d[2]}-${d[3]}`).join('\n');
  },
  getHoldingsFile: async (path) => {
    calls.holdings.push(path);
    if (path.startsWith('latest/funds/')) {
      const code = path.match(/\d+/)[0];
      if (code === '9002') throw new Error('HTTP 404');
      if (code === '9003') throw new Error('offline');
      return { scheme: { path: code === '9001' ? '../../etc/passwd' : `latest/test/fund-${code}.json` } };
    }
    return { month: '2026-11', total: 100, source: 'https://example.com/a.xlsx', assets: { arbitrage: 1 }, holdings: [{ name: 'HDFC Bank', isin: 'INE040A01034', industry: 'Banks', asset: 'Equity', weight: 8 }] };
  },
  searchYahoo: async (text, fuzzy, market) => {
    if (text === 'KTKBANK.NS') return [{ symbol: 'KTKBANK.NS', sector: 'Financial Services', industry: 'Banks—Regional' }]; // the sector of an added company
    calls.searches++;
    if (market === 'US') return [
      { symbol: 'SHOP', quoteType: 'EQUITY', exchange: 'NMS', longname: 'Shopify Inc.' },
      { symbol: 'SHOPQ', quoteType: 'EQUITY', exchange: 'PNK', longname: 'Not on a big exchange' },
      { symbol: 'SHOP.TO', quoteType: 'EQUITY', exchange: 'TOR', longname: 'Shopify Inc.' },
      { symbol: 'XSHOP=F', quoteType: 'FUTURE', exchange: 'CME' },
    ];
    return text === 'kar bac' ? [{ symbol: 'KTKBANK.NS', quoteType: 'EQUITY', longname: 'The Karnataka Bank Limited' }] : [];
  },
  getPage: async () => { throw new Error('offline'); },
  PAGE_SOURCES: [
    { name: 'gold', load: async () => ({ xau: { price: 200, change: 0, changePercent: 0, history: [{ time: at(1), price: 200 }, { time: at(0), price: 200 }] } }) },
    { name: 'broken page', load: async () => { throw new Error('layout changed'); } },
  ],
  getQuotes: async (symbols) => {
    if (symbols.includes('KTKBANK.NS')) return [{ symbol: 'KTKBANK.NS', regularMarketPrice: 270, currency: 'INR', longName: 'The Karnataka Bank Limited' }];
    if (symbols.includes('SHOP')) return [
      { symbol: 'SHOP', regularMarketPrice: 160, currency: 'USD', quoteType: 'EQUITY', longName: 'Shopify Inc.', netAssets: 1, netExpenseRatio: 1 },
      { symbol: 'QQA', regularMarketPrice: 50, currency: 'USD', quoteType: 'ETF', trailingPE: 3687, netAssets: 4e8, netExpenseRatio: 0.29 },
      { symbol: 'BTC-USD', regularMarketPrice: 90000, currency: 'USD', quoteType: 'CRYPTOCURRENCY' },
    ];
    // The first answer skips USD/INR, like Yahoo sometimes does.
    const first = symbols.includes('^NSEI');
    if (first) calls.quotes++;
    await new Promise((resolve) => setTimeout(resolve, 20));
    const q = (symbol, regularMarketPrice, more) => ({ symbol, regularMarketPrice, regularMarketPreviousClose: regularMarketPrice, ...more });
    if (!first) return [q('USDINR=X', 90)];
    return [q('RUB=X', 80), q('KRW=X', 1500), q('005930.KS', 180000, { currency: 'KRW', quoteType: 'EQUITY', marketCap: 1.5e15 }), q('^NSEI', 25000), q('PL=F', 1378, { fiftyTwoWeekLow: 1241, fiftyTwoWeekHigh: 2852 })];
  },
  getHistory: async (symbol) => ({
    gmtOffset: 0,
    points: [2, 1, 0].map((d) => ({ time: at(d), price: { 'USDINR=X': 90, 'RUB=X': 80 }[symbol] ?? 1000 })),
  }),
}));

const { createApp } = await import('./app.js');
const { fromQuote } = await import('./market.js');
let server;
let base;
const get = async (path) => {
  const res = await fetch(base + path);
  return { status: res.status, headers: res.headers, body: await res.json() };
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});
afterAll(() => server.close());

describe('API', () => {
  it('gives prices of owned mutual funds, and leaves out strange ones', async () => {
    const { body } = await get('/api/stocks?symbols=122639.MF,0.MF,99999999.MF,KTKBANK.NS,__proto__.MF');
    expect(Object.keys(body.assets).sort()).toEqual(['122639.MF', 'KTKBANK.NS']);
    expect(body.assets['122639.MF']).toMatchObject({ price: 110, source: 'AMFI', industry: 'Fund|Flexi Cap Fund' });
  });
  it('finds the sector of an added company', async () => {
    await get('/api/stocks?symbols=KTKBANK.NS');
    await vi.waitFor(async () => expect((await get('/api/stocks?symbols=KTKBANK.NS')).body.assets['KTKBANK.NS'].industry).toBe('Financial Services|Banks—Regional'));
  });
  it('answers for salaries when the sources are down', async () => {
    expect(await get('/api/salary')).toMatchObject({ status: 200, body: { countries: {} } });
  });
  it('uses a live exchange rate only when it fits the IMF numbers', async () => {
    const { salaryBase } = await import('./economy.js');
    const power = { IND: { ppp: 20, fairPerPerson: 12000 }, VEN: { ppp: 1, fairPerPerson: 8000 }, USA: { ppp: 1, fairPerPerson: 90000 }, FRA: { ppp: 0.7 } };
    const perPerson = { IND: { perPerson: 2600 }, VEN: { perPerson: 4000 }, USA: { perPerson: 90000 } };
    expect(salaryBase(power, perPerson, { INR: 93.76, VES: 900, USD: 1, EUR: 0.93 })).toEqual({
      USA: { currency: 'USD', ppp: 1, rate: 1 }, IND: { currency: 'INR', ppp: 20, rate: 93.76 }, FRA: { currency: 'EUR', ppp: 0.7, rate: null },
    });
    expect(salaryBase(power, perPerson, null).IND.rate).toBeNull();
  });
  it('sends large answers packed, and plain ones to old programs', async () => {
    const ask = (encoding) => fetch(`http://localhost:${server.address().port}/api/market-data`, { headers: { 'Accept-Encoding': encoding } });
    const [packed, plain] = [await ask('gzip'), await ask('identity')];
    expect(packed.headers.get('content-encoding')).toBe('gzip');
    expect(plain.headers.get('content-encoding')).toBeNull();
    expect(packed.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(Object.keys((await packed.json()).assets)).toEqual(Object.keys((await plain.json()).assets));
  });
  it('answers "nothing changed" when the browser already has the answer, and lets Vercel share only finished ones', async () => {
    let first;
    await vi.waitFor(async () => { first = await get('/api/market-data'); expect(first.body.refreshing).toBe(false); });
    expect(first.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(first.headers.get('vercel-cdn-cache-control')).toMatch(/^max-age=20,/);
    // Not with fetch: it switches this off when a program writes the header itself.
    const status = await new Promise((resolve) => http.get(`${base}/api/market-data`, { headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': first.headers.get('etag') } }, (res) => { res.resume(); resolve(res.statusCode); }));
    expect(status).toBe(304);
    for (const path of ['/api/market-data/refresh', '/api/health', '/api/stocks?symbols=KTKBANK.NS', '/api/chart-data/nothing', '/api/funds/chart?codes=x']) {
      const { headers } = await get(path);
      expect([path, headers.get('cache-control'), headers.get('vercel-cdn-cache-control')]).toEqual([path, 'no-store', null]);
    }
  });
  it('shares one update between many visitors', async () => {
    const answers = await Promise.all(Array.from({ length: 10 }, () => get('/api/market-data/refresh')));
    expect(answers.every((a) => a.status === 200)).toBe(true);
    await Promise.all(Array.from({ length: 10 }, () => get('/api/market-data/refresh')));
    expect(calls.quotes).toBe(1);
  });
  it('leaves out prices it does not have, and keeps a real 0 change', async () => {
    const { assets } = (await get('/api/market-data')).body;
    expect(assets.steel).toBeUndefined();
    expect(assets['usd-inr'].price).toBe(90); // asked again after it was skipped
    expect(assets['rub-inr'].price).toBe(1.125);
    expect(assets['krw-inr'].price).toBe(0.06);
    expect(assets.samsung).toMatchObject({ price: 180000, marketCap: 1e12 }); // price in won, size in dollars
    expect(assets.xau).toMatchObject({ price: 200, changePercent: 0, stale: false });
    expect(assets.xau.history).toBeUndefined();
    expect(fromQuote({ regularMarketPrice: 14810, regularMarketChange: 0, regularMarketDayHigh: 0, regularMarketDayLow: 0, regularMarketOpen: 0, fiftyTwoWeekLow: 0, fiftyTwoWeekHigh: 15144 })).toMatchObject({ price: 14810, change: 0, high24h: null, low24h: null, open: null, week52Low: null, week52High: 15144 });
    expect(assets.platinum).toMatchObject({ price: 1378, week52Low: 1241, week52High: 2852 });
  });
  it('charts the ruble in rupees', async () => {
    const chart = (await get('/api/chart-data/rub-inr?range=1M')).body;
    expect(chart.points.at(-1).price).toBeCloseTo(1.125);
  });
  it('explains missing charts and bad requests', async () => {
    expect((await get('/api/chart-data/steel?range=1M')).status).toBe(404);
    expect((await get('/api/chart-data/xau?range=1D')).body.error).toMatch(/once a day/);
    expect((await get('/api/chart-data/xau?range=constructor')).status).toBe(400);
    expect((await get('/api/chart-data/constructor')).status).toBe(404);
    expect((await get('/api/nothing')).status).toBe(404);
  });
  it('finds a company despite spelling mistakes, and remembers the answer', async () => {
    const answers = [await get('/api/stocks/search?q=kartnatka%20bacnk'), await get('/api/stocks/search?q=Kartnatka%20%20bacnk')];
    for (const { body } of answers) expect(body).toEqual({ similar: true, items: [{ id: 'KTKBANK.NS', symbol: 'KTKBANK', name: 'Karnataka Bank', exchange: 'NSE' }] });
    expect(calls.searches).toBe(2);
    expect((await get('/api/stocks/search?q=a')).body.items).toEqual([]);
    expect((await get('/api/stocks/search?q=%3C%3E%22%22')).body.items).toEqual([]);
  });
  it('gives prices and charts only for real Indian companies', async () => {
    const { assets } = (await get('/api/stocks?symbols=KTKBANK.NS,NOPE.NS,AAPL,<b>')).body;
    expect(Object.keys(assets)).toEqual(['KTKBANK.NS']);
    expect(assets['KTKBANK.NS']).toMatchObject({ price: 270, name: 'Karnataka Bank', stale: false });
    expect((await get('/api/chart-data/KTKBANK.NS?range=1M')).body.points.length).toBe(3);
    expect((await get('/api/chart-data/NOPE.NS?range=1M')).status).toBe(404);
  });
  it('finds US companies on the big exchanges only', async () => {
    const { items } = (await get('/api/stocks/search?q=shopify&market=US')).body;
    expect(items).toEqual([{ id: 'SHOP.US', symbol: 'SHOP', name: 'Shopify', exchange: 'NASDAQ' }]);
    expect((await get('/api/stocks/search?q=shopify')).body.items).toEqual([]); // the Indian answer is kept apart
  });
  it('gives prices for US shares and funds, and nothing else in dollars', async () => {
    const { assets } = (await get('/api/stocks?symbols=SHOP.US,QQA.US,BTC-USD.US')).body;
    expect(Object.keys(assets)).toEqual(['SHOP.US', 'QQA.US']);
    expect(assets['SHOP.US']).toMatchObject({ price: 160, name: 'Shopify', fee: null, marketCap: null });
    expect(assets['QQA.US']).toMatchObject({ pe: null, marketCap: 4e8, fee: 0.29 }); // 3687 is a wrong P/E from Yahoo
    expect((await get('/api/chart-data/SHOP.US?range=1M')).body.points.length).toBe(3);
  });
  it('gives the growth of each range, and null when the history is too short', async () => {
    const chart = (await get('/api/chart-data/nifty50?range=1M')).body;
    expect(chart).toMatchObject({ growth: 0, isFull: false, low: 1000, high: 1000 });
    const { returns } = (await get('/api/returns/nifty50')).body;
    expect(returns).toEqual({ '1W': null, '1M': null, '3M': null, '1Y': null, '2Y': null, '3Y': null, '5Y': null });
    expect((await get('/api/returns/nothing')).status).toBe(404);
    expect((await get('/api/returns/steel')).status).toBe(404);
  });
  it('lists funds with the newest official price', async () => {
    let answer;
    for (let i = 0; i < 200 && (answer?.refreshing ?? true); i++) answer = (await get('/api/funds')).body;
    expect(answer.refreshing).toBe(false); // so the page stops asking every few seconds
    expect(Object.keys(answer.funds)).toHaveLength(answer.expected);
    expect(answer.funds[122639]).toMatchObject({ nav: 110, dayChange: 10, returns: { '1M': 10, '5Y': 10 } }); // history says 100, AMFI is a day newer
    expect(answer.funds[118955]).toMatchObject({ nav: 110, dayChange: 100, isComplete: false, returns: { '1Y': null, '3Y': 100, '5Y': 100, '1M': 100 } });
    expect(Math.max(...calls.oldFiles)).toBe(1); // AMFI hangs when we ask for two files at once
    vi.setSystemTime(Date.now() + 61_000); // a minute later it asks again, only for the missing file
    await get('/api/funds');
    await vi.waitFor(async () => expect((await get('/api/funds')).body.funds[118955]).toMatchObject({ isComplete: true, returns: { '1Y': 100 } }));
    expect(calls.oldFiles).toHaveLength(8);
    vi.useRealTimers();
  });
  it('compares one to three funds and refuses anything else', async () => {
    const { status, body } = await get('/api/funds/chart?codes=122639,9001&range=5Y');
    expect(status).toBe(200);
    expect(body).toMatchObject({ isFull: false, youngest: 9001 }); // starts when the younger fund starts
    expect(body.rows[0].values).toEqual([0, 0]);
    expect(body.rows.at(-1).values).toEqual([10, 10]);
    expect(body.funds[1].returns['5Y']).toBeNull();
    const before = calls.histories;
    for (const codes of ['', 'abc', '1,2,3,4', '122639,<b>', '-1', '122639%00']) expect((await get(`/api/funds/chart?codes=${codes}`)).status).toBe(400);
    expect((await get('/api/funds/chart?codes=7777777')).status).toBe(404);
    expect((await get('/api/funds/chart?codes=122639&range=toString')).status).toBe(400);
    expect(calls.histories).toBe(before); // strange requests never reach the source
    expect((await get('/api/funds/chart?codes=122639,122639')).body.funds).toHaveLength(1);
    expect((await get('/api/funds/chart?codes=9002')).status).toBe(502);
  });
  it('does not keep a visitor waiting for a slow website', async () => {
    const { status, body } = await get('/api/funds/chart?codes=9003');
    expect(status).toBe(503);
    expect(body.error).toMatch(/need more time/);
  }, 12_000);
  it('shows what funds own, and asks the source only once', async () => {
    const { status, body } = await get('/api/funds/holdings?codes=122639,118955');
    expect(status).toBe(200);
    expect(body.funds.map((f) => f.code)).toEqual([122639, 118955]);
    expect(body.funds[0].holdings).toMatchObject({ month: '2026-11', shares: [{ id: 'INE040A01034', weight: 8 }] });
    await get('/api/funds/holdings?codes=122639');
    expect(calls.holdings.filter((p) => p.includes('122639'))).toHaveLength(2);
    expect((await get('/api/funds/holdings?codes=9002')).body.funds[0].holdings).toBeNull(); // not in the collection
    expect((await get('/api/funds/holdings?codes=9003')).status).toBe(502);
    expect((await get('/api/funds/holdings?codes=9001')).status).toBe(502); // a strange address is never opened
    expect(calls.holdings.some((p) => p.includes('..'))).toBe(false);
    for (const codes of ['', 'abc', '1,2,3,4', '../x', '122639&codes=1']) expect((await get(`/api/funds/holdings?codes=${codes}`)).status).toBe(400);
    expect((await get('/api/funds/holdings?codes=7777777')).status).toBe(404);
  });

  it('searches mutual funds', async () => {
    expect((await get('/api/funds/search?q=new%20star')).body.items).toEqual([{ code: 9001, name: 'New Star Fund', plan: 'Regular', house: 'Test', category: 'Flexi Cap Fund', nav: 110 }]);
    expect((await get('/api/funds/search?q=parag%20parik')).body.items[0].code).toBe(122639);
    for (const q of ['', 'a', '%3Cb%3E', '%F0%9F%98%80%F0%9F%98%80', '((((', 'q=1&q=2']) expect((await get(`/api/funds/search?q=${q}`)).status).toBe(200);
  });
  it('answers honestly when RBI and IMF are down', async () => {
    expect(await get('/api/economy')).toMatchObject({ status: 200, body: { refreshing: false, india: null, checkedAt: null, us: null } });
    expect(await get('/api/world')).toMatchObject({ status: 200, body: { refreshing: false, year: null, hasGold: false, countries: {} } });
  });
  it('answers with an empty list when all news sites are down', async () => {
    expect(await get('/api/news')).toMatchObject({ status: 200, body: { items: [] } });
    expect(await get('/api/alerts')).toMatchObject({ status: 200, body: { alerts: [] } });
  });
  it('is not open to other websites and sends security headers', async () => {
    const { headers } = await get('/api/health');
    expect(headers.get('access-control-allow-origin')).toBeNull();
    expect(headers.get('x-powered-by')).toBeNull();
    expect(headers.get('content-security-policy')).toContain("default-src 'self'");
  });
});

it('stops passing requests to Yahoo when there are too many', async () => {
  const codes = [];
  for (let i = 0; i < 70; i++) codes.push((await get(`/api/stocks/search?q=zz${i}`)).status);
  expect(codes.filter((c) => c === 429).length).toBeGreaterThan(5);
  expect(calls.searches).toBeLessThanOrEqual(62);
  expect((await get('/api/market-data')).status).toBe(200);
});
