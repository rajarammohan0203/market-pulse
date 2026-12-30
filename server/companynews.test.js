// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const calls = vi.hoisted(() => ({ facts: [] }));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
/** A time as NSE writes it. */
const nse = (time, isDay = false) => { const d = new Date(time + 5.5 * HOUR); const day = `${pad(d.getUTCDate())}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`; return isDay ? day : `${day} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`; };
const item = (title, link, description, time) => `<item><title>${title}</title><link>${link}</link><description><![CDATA[${description}]]></description><pubDate>${time}</pubDate></item>`;
const rss = (...items) => `<rss><channel>${items.join('')}</channel></rss>`;
const file = (symbol, n) => `https://nsearchives.nseindia.in/corporate/${symbol}_29122026192545_${n}.pdf`;

vi.mock('./sources.js', () => ({
  PAGE_SOURCES: [],
  getQuotes: async (symbols) => symbols.map((symbol) => ({ symbol, currency: 'INR', quoteType: 'EQUITY', regularMarketPrice: 100, longName: { 'KTKBANK.NS': 'The Karnataka Bank Limited', 'CUPID.NS': 'Cupid Limited', 'GOLDBEES.NS': 'Nippon India ETF Gold BeES' }[symbol] })),
  searchYahoo: async () => [],
  getHistory: async () => { throw new Error('offline'); },
  getPage: async (url) => {
    const now = Date.now();
    if (url.includes('Online_announcements')) return rss(
      item('Karnataka Bank Limited', file('KTKBANK', 1), "Karnataka Bank Limited has informed the Exchange about receipt of a penalty of Rs 5 lakh |SUBJECT: Action(s) taken or orders passed", nse(now - HOUR)),
      item('Karnataka Bank Limited', file('KTKBANK', 2), 'Karnataka Bank Limited has informed the Exchange regarding the Trading Window closure |SUBJECT: Trading Window', nse(now - HOUR)),
      item('Karnataka Bank Limited', 'javascript:alert(1)', 'x has informed the Exchange about a dividend |SUBJECT: Dividend', nse(now - HOUR)),
      item('Infosys Limited', file('INFY', 1), 'Infosys Limited has informed the Exchange about a new order from a bank |SUBJECT: Bagging/Receiving of orders/contracts', nse(now - 72 * HOUR)));
    if (url.includes('Board_Meetings')) return rss(
      item('Karnataka Bank Limited', file('KTKBANK', 9), `Financial Results |Meeting Date: ${nse(now + 3 * DAY, true)}`, nse(now)),
      item('Infosys Limited', file('INFY', 9), `Financial Results |Meeting Date: ${nse(now - 3 * DAY, true)}`, nse(now)));
    if (url.includes('Corporate_action')) return rss(item(`Infosys Limited - Ex-Date: ${nse(now + DAY, true)}`, 'https://www.nseindia.com/companies-listing/corporate-filings-actions', 'SERIES:EQ |PURPOSE:INTERIM DIVIDEND - RS 6/- PER SHARE |FACE VALUE:5', nse(now)));
    if (url.includes('livemint.com/rss/companies')) return rss(
      item('Cupid shares crash 8% in one day', 'https://www.livemint.com/a', '', new Date(now - 2 * HOUR).toUTCString()),
      item('Karnataka Bank and Infosys sign a software contract', 'https://www.livemint.com/b', '', new Date(now - 5 * HOUR).toUTCString()),
      item('Why cupid is the god of love', 'https://www.livemint.com/c', '', new Date(now - 5 * HOUR).toUTCString()),
      item('Should you buy Cupid? Target price', 'https://www.livemint.com/d', '', new Date(now - 5 * HOUR).toUTCString()));
    throw new Error('offline');
  },
  getCompanyFacts: async (symbol) => {
    calls.facts.push(symbol);
    if (symbol === 'CUPID.NS') throw new Error('offline');
    const end = Date.now() - 40 * DAY;
    return { rows: [{ date: end, netIncome: 120e7 }, { date: end - 91 * DAY, netIncome: -10e7 }, { date: end - 365 * DAY, netIncome: 100e7 }, { date: 1743379, netIncome: 5 }], currency: 'INR', nextResults: Date.now() + 20 * DAY, isEstimate: true, exDividend: Date.now() - 50 * DAY };
  },
  getCompanyStories: async (name) => {
    if (/Cupid/.test(name)) throw new Error('offline');
    return [
      { title: 'Karnataka Bank Q2 earnings call', link: 'https://finance.yahoo.com/x', source: 'GuruFocus', time: Date.now() - 60 * DAY, tickers: ['KTKBANK.NS'] },
      { title: 'Karnataka Bank old story', link: 'https://finance.yahoo.com/y', source: 'X', time: Date.now() - 300 * DAY, tickers: ['KTKBANK.NS'] },
      { title: 'Karnataka Bank on a strange site', link: 'https://evil.example/y', source: 'X', time: Date.now(), tickers: ['KTKBANK.NS'] },
    ];
  },
}));

const { isAbout, messageOf, namesOf, nseTime, parseNse, quartersOf, tagOf } = await import('./companynews.js');
const { isTip } = await import('./news.js');
const { createApp } = await import('./app.js');

describe('finding news about a company', () => {
  const about = (symbol, names, title, isUs = false) => isAbout(title, namesOf({ symbol, names, isUs }));
  it('knows the names that headlines use', () => {
    expect(about('HCLTECH', ['HCL Technologies'], 'HCL Tech wins a big order')).toBe(true);
    expect(about('SBIN', ['State Bank of India'], "SBI's profit rises")).toBe(true);
    expect(about('DRREDDY', ["Dr. Reddy's"], 'Dr Reddy’s gets approval')).toBe(true);
    expect(about('KALYANKJIL', ['Kalyan Jewellers India Limited'], 'Kalyan Jewellers opens 10 shops')).toBe(true);
    expect(about('AWHCL', ['Antony Waste Handling Cell Limited'], 'Antony Waste wins contract')).toBe(true);
    expect(about('CDSL', ['Central Depository Services (India) Limited'], 'CDSL falls 4%')).toBe(true);
    expect(about('TMCV', ['Tata Motors (trucks)'], 'Tata Motors sales up')).toBe(true);
  });
  it('does not mix up companies and normal words', () => {
    expect(about('TITAN', ['Titan'], 'A titan of industry')).toBe(false);
    expect(about('ITC', ['ITC'], 'ITC Hotels opens in Goa')).toBe(false);
    expect(about('ITC', ['ITC'], 'ITC opens a factory')).toBe(true);
    expect(about('COALINDIA', ['Coal India'], 'Coal prices rise in India')).toBe(false);
    expect(about('OIL', ['Oil India'], 'OIL prices jump')).toBe(false);
    expect(about('NOW', ['ServiceNow'], 'NOW is the time', true)).toBe(false);
    expect(about('INFY', ['Infosys'], 'Infosyscorp')).toBe(false);
    expect(about('ONGC', ['Oil and Natural Gas Corporation Limited'], 'CFOs of Vedanta Oil and Gas resign')).toBe(false);
    expect(about('LICI', ['Life Insurance Corporation of India'], 'Life insurance premiums rise')).toBe(false);
    expect(about('VEDL', ['Vedanta'], 'Vedanta Aluminium shares fall 2%')).toBe(false);
    expect(about('VAML', ['Vedanta Aluminium Metal Limited'], 'Vedanta Aluminium shares fall 2%')).toBe(true);
    expect(about('SOUTHBANK', ['South Indian Bank'], 'South Indian film star')).toBe(false);
    expect(about('X', ['A+B (C) [x'], 'anything')).toBe(false); // strange letters must not break the search
  });
  it('sorts headlines by kind', () => {
    const kinds = { 'Cupid shares crash 8%': 'fall', 'Infosys Q2 net profit rises 5%': 'results', 'Bank fined by RBI': 'trouble', 'TCS declares interim dividend': 'payout', 'L&T bags order': 'deal', 'CEO speaks in Davos': 'news', 'CEO to Step Down in March': 'trouble', 'HDFC Bank falls, annual streak at risk': 'fall' };
    for (const [title, tag] of Object.entries(kinds)) expect([title, tagOf(title)]).toEqual([title, tag]);
    expect(isTip('Broker’s Call: Apollo Tyres (Buy)')).toBe(true);
    expect(isTip('Trent, BEL top gainers and losers on Nifty')).toBe(true);
    expect(isTip('Apollo Tyres opens a factory')).toBe(false);
  });
});

describe('official messages of NSE', () => {
  it('reads Indian time', () => {
    expect(new Date(nseTime('29-Dec-2026 19:26:07')).toISOString()).toBe('2026-12-29T13:56:07.000Z');
    expect(nseTime('29-Foo-2026')).toBeNull();
    expect(nseTime(undefined)).toBeNull();
  });
  it('keeps only important messages with a safe link', () => {
    const [good, ...rest] = parseNse(rss(
      item('ABC Limited', file('ABC', 1), "ABC Limited has informed the Exchange regarding 'Resignation of the CFO'. |SUBJECT: Resignation", '29-Dec-2026 10:00:00'),
      item('ABC Limited', 'https://nsearchives.nseindia.com.evil.example/x.pdf', 'a |SUBJECT: Dividend', '29-Dec-2026 10:00:00'),
      item('ABC Limited', file('ABC', 2), 'a |SUBJECT: Dividend', 'no date')), Date.UTC(2027, 0, 1));
    expect(rest).toEqual([]);
    expect(good.symbol).toBe('ABC');
    expect(messageOf(good)).toMatchObject({ title: 'Resignation of the CFO', tag: 'trouble', source: 'NSE' });
    expect(messageOf({ ...good, facts: { SUBJECT: 'Trading Window' } })).toBeNull();
    expect(messageOf({ ...good, facts: {} })).toBeNull();
    expect(parseNse('<html>blocked</html>')).toEqual([]);
  });
  it('compares a quarter with the same one a year before, and never guesses', () => {
    const now = Date.UTC(2026, 11, 29);
    const q = (y, m, d, netIncome) => ({ date: Date.UTC(y, m, d), netIncome });
    expect(quartersOf([q(2025, 8, 30, 10), q(2026, 5, 30, 7), q(2026, 8, 30, 12), q(2026, 2, 31, 5), { date: 1, netIncome: 3 }, q(2026, 8, 29, undefined)], now)).toEqual([
      { end: Date.UTC(2026, 8, 30), profit: 12, before: 10 }, { end: Date.UTC(2026, 5, 30), profit: 7, before: null }]);
    expect(quartersOf([q(2025, 2, 31, 5)], now)).toEqual([]); // too old
    expect(quartersOf([], now)).toEqual([]);
  });
});

describe('GET /api/stocks/news', () => {
  let server;
  let base;
  const get = async (symbols) => { const res = await fetch(`${base}/api/stocks/news${symbols}`); return { status: res.status, headers: res.headers, body: await res.json() }; };
  beforeAll(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    server = createApp({ hasPages: false }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://localhost:${server.address().port}`;
  });
  afterAll(() => server.close());

  it('does not take the built-in words of JavaScript for companies', async () => {
    const { status, body } = await get('?symbols=constructor,__proto__,toString,hasOwnProperty');
    expect(status).toBe(200);
    expect(body).toEqual({ refreshing: false, items: [], dates: [], results: {} });
  });

  it('gives news, results and dates only for the asked companies', async () => {
    let body;
    await vi.waitFor(async () => { ({ body } = await get('?symbols=KTKBANK.NS,CUPID.NS,infy,GOLDBEES.NS,122639.MF,__proto__')); expect(body.refreshing).toBe(false); }, 5000);
    const titles = body.items.map((n) => n.title);
    expect(titles).toContain('Receipt of a penalty of ₹5 lakh');
    expect(titles).toContain('Karnataka Bank Q2 earnings call');
    expect(titles.join()).not.toMatch(/Trading Window|god of love|Target price|old story|strange site/);
    expect(body.items.every((n) => n.link.startsWith('https://'))).toBe(true);
    expect(body.items.find((n) => n.title.includes('penalty'))).toMatchObject({ isBig: true, tag: 'trouble', ids: ['KTKBANK.NS'] });
    expect(body.items.find((n) => n.link.endsWith('/b')).ids).toEqual(['KTKBANK.NS', 'infy']); // one story, two companies
    expect(body.items.find((n) => n.title === 'A new order from a bank').isBig).toBe(false); // three days old
    expect(body.results['KTKBANK.NS'].quarters).toMatchObject([{ profit: 120e7, before: 100e7 }, { profit: -10e7, before: null }]);
    expect(Object.keys(body.results).sort()).toEqual(['KTKBANK.NS', 'infy']); // nothing for Cupid: its source is down
    expect(body.dates).toMatchObject([
      { id: 'infy', kind: 'payout', title: 'Interim dividend - ₹6 per share', isEstimate: false },
      { id: 'KTKBANK.NS', kind: 'results', source: 'NSE', isEstimate: false }, // the official day wins over the estimate
      { id: 'infy', kind: 'results', source: 'Yahoo Finance', isEstimate: true }]);
    expect(calls.facts.filter((s) => s === 'KTKBANK.NS')).toHaveLength(1); // remembered for the next visitor
    expect(calls.facts).not.toContain('GOLDBEES.NS');
  });
  it('answers strange questions safely, and keeps the answer private', async () => {
    for (const q of ['', '?symbols=', '?symbols=../../x,<script>', '?symbols[]=infy', `?symbols=${'x,'.repeat(3000)}`]) {
      const { status, headers, body } = await get(q);
      expect([q.slice(0, 20), status, body.items]).toEqual([q.slice(0, 20), 200, []]);
      expect(headers.get('cache-control')).toBe('no-store');
      expect(headers.get('vercel-cdn-cache-control')).toBeNull();
    }
  });
});
