// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  changeFrom, cleanCompanyName, pickIndianStocks, searchAttempts, combine, extendBack, lastSession, parseDiamond, parseFuel, parseGold, parseSilver,
  parseTradingEconomics, thin, toNumber, cleanFundName, compareGrowth, fundIndex, growthOf, monthsBefore, parseNavs, parseOldNavs, pointsFrom, searchFunds, thinInside,
  goldOf, keepFresh, parseHoldings, parseRbi, parseRepoRate, parseSdmx,
} from './lib.js';
import { parseFeed } from './news.js';
import { yearToShow } from './economy.js';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const remix = (data, body = '') => `<body>${body}<script>window.__remixContext = ${JSON.stringify(data)};</script></body>`;
const fuelPage = (graph) =>
  `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { fuelGraph: graph } } })}</script>`;

describe('numbers', () => {
  it('reads formatted numbers and rejects text', () => {
    expect(toNumber('₹1,234.50')).toBe(1234.5);
    expect(toNumber('-0.44%')).toBe(-0.44);
    expect(toNumber('n/a')).toBeNull();
    expect(toNumber(undefined)).toBeNull();
  });
  it('says null, not 0, when the old price is unknown', () => {
    expect(changeFrom(100, undefined)).toEqual({ change: null, changePercent: null });
    expect(changeFrom(100, 100)).toEqual({ change: 0, changePercent: 0 });
  });
});

describe('page parsers', () => {
  it('reads both gold prices, whatever the date order', () => {
    const html = remix({ a: [
      { date: '2026-12-27', prices: { '22K_1G': 110, '24K_1G': 121 } },
      { date: '2026-12-26', prices: { '22K_1G': 100, '24K_1G': 110 } },
    ] });
    const gold = parseGold(html);
    expect(gold.xau22k).toMatchObject({ price: 110, change: 10, changePercent: 10 });
    expect(gold.xau.history.map((p) => p.price)).toEqual([109.09, 120]); // 24/22 of the 22K price
  });
  it('uses the long history of the page, not the short list of another city', () => {
    const day = (date, price) => ({ date, prices: { '22K_1G': price, '24K_1G': price } });
    const html = remix({
      cityPrices: { 2: [day('2026-12-27', 999), day('2026-12-26', 999)] },
      pricesHistory: [day('2026-12-27', 100), day('2026-12-26', 100), day('2026-12-25', 100)],
    });
    expect(parseGold(html).xau22k.price).toBe(100);
  });
  it('reads silver with its change', () => {
    const list = [{ date: '2026-12-27', prices: { '1G': 165 } }, { date: '2026-12-26', prices: { '1G': 150 } }];
    expect(parseSilver(remix({ list }, 'Silver ₹ 165 today'))).toMatchObject({ price: 165, change: 15 });
  });
  it('refuses fuel prices from another city', () => {
    const points = [{ date: '2026-12-26', price: 107 }, { date: '2026-12-27', price: 107.74 }];
    expect(parseFuel(fuelPage({ city: 'Chennai', points }))).toMatchObject({ price: 107.74 });
    expect(() => parseFuel(fuelPage({ city: 'Delhi', points }))).toThrow(/Delhi/);
  });
  it('reads TradingEconomics and fails loudly on an empty page', () => {
    expect(parseTradingEconomics('<b id="data-value">1,378.4</b><b id="data-percent">-2.61%</b>', 'Platinum'))
      .toEqual({ price: 1378.4, change: null, changePercent: -2.61 });
    expect(parseTradingEconomics('<tr><td><a>Coal</a></td><td>157.25</td><td>0.20</td><td>0.13%</td></tr>', 'Coal'))
      .toEqual({ price: 157.25, change: 0.2, changePercent: 0.13 });
    expect(() => parseTradingEconomics('<p>blocked</p>', 'Platinum')).toThrow();
    expect(() => parseDiamond('<p>blocked</p>')).toThrow();
  });
});

describe('news', () => {
  it('keeps only safe links to the publisher', () => {
    const item = (title, link) => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>Sun, 27 Dec 2026 10:00:00 +0530</pubDate></item>`;
    const xml = item('Gold &amp; silver <b>up</b>', 'https://www.livemint.com/a')
      + item('Bad 1', 'javascript:alert(1)') + item('Bad 2', 'https://livemint.com.evil.example/a') + item('Bad 3', 'http://www.livemint.com/a');
    expect(parseFeed(xml, { source: 'Mint', sites: ['livemint.com'] })).toEqual([
      { title: 'Gold & silver up', link: 'https://www.livemint.com/a', source: 'Mint', time: Date.parse('2026-12-27T04:30:00Z') },
    ]);
  });
});

describe('charts', () => {
  const at = (time, price = 1) => ({ time, price });
  it('shows only the last trading day', () => {
    const friday = Array.from({ length: 8 }, (_, i) => at(10 * DAY + i * HOUR));
    expect(lastSession([at(9 * DAY), ...friday])).toEqual(friday);
  });
  it('matches two series by date', () => {
    expect(combine([at(10, 90), at(20, 92)], [at(5, 2), at(15, 4)], (a, b) => a / b)).toEqual([at(10, 45), at(20, 23)]);
  });
  it('joins estimated history to real prices without a jump', () => {
    const joined = extendBack([at(3 * DAY, 200), at(4 * DAY, 210)], [at(DAY, 50), at(2 * DAY, 100), at(3 * DAY, 101)]);
    expect(joined.map((p) => p.price)).toEqual([100, 200, 200, 210]);
  });
  it('thins points but keeps the newest', () => {
    expect(thin([0, 1, 2, 3, 4].map((d) => at(d * DAY)), 2 * DAY).map((p) => p.time / DAY)).toEqual([0, 2, 4]);
  });
});

describe('company search', () => {
  it('makes names short', () => {
    expect(cleanCompanyName('The Karnataka Bank Limited')).toBe('Karnataka Bank');
    expect(cleanCompanyName('Mahindra &amp; Mahindra Limited')).toBe('Mahindra & Mahindra');
  });
  it('keeps Indian shares only, once each, and prefers NSE', () => {
    const q = (symbol, quoteType = 'EQUITY') => ({ symbol, quoteType, longname: symbol });
    const found = pickIndianStocks([q('AAPL'), q('ABC.BO'), q('ABC.NS'), q('ABCNAV.NS', 'INDEX'), q('ONLYBSE.BO')]);
    expect(found.map((s) => [s.id, s.exchange])).toEqual([['ABC.NS', 'NSE'], ['ONLYBSE.BO', 'BSE']]);
  });
  it('tries shorter words after a spelling mistake', () => {
    expect(searchAttempts('kartnatka bacnk').map((a) => a.text)).toEqual(['kartnatka bacnk', 'kar bac', 'kart', 'kar']);
  });
});

describe('growth', () => {
  const p = (time, price) => ({ time, price });
  it('goes back by calendar months, also from the end of a long month', () => {
    const back = (day, months) => new Date(monthsBefore(Date.parse(day), months)).toISOString().slice(0, 10);
    expect(back('2026-12-24', 60)).toBe('2021-12-24');
    expect(back('2026-03-31', 1)).toBe('2026-02-28');
    expect(back('2028-02-29', 12)).toBe('2027-02-28');
    expect(back('2026-01-15', 1)).toBe('2025-12-15');
  });
  it('counts from the last price at or before the start', () => {
    const points = [p(1, 90), p(3, 100), p(6, 150)];
    expect(pointsFrom(points, 5)).toEqual([p(3, 100), p(6, 150)]);
    expect(pointsFrom(points, 0)).toEqual(points);
    expect(growthOf(pointsFrom(points, 5))).toBe(50);
    expect(growthOf([p(1, 5)])).toBeNull();
    expect(thinInside([1, 2, 3, 4].map((t) => p(t, t)), 2).map((x) => x.time)).toEqual([1, 2, 4]);
  });
  it('starts every fund at 0% on the same day', () => {
    const { start, rows } = compareGrowth([[p(1, 50), p(3, 100), p(5, 110)], [p(4, 10), p(5, 9)]], 0);
    expect(start).toBe(4);
    expect(rows).toEqual([{ time: 4, values: [0, 0] }, { time: 5, values: [10, -10] }]);
  });
});

describe('mutual funds', () => {
  const file = [
    'Scheme Code;ISIN;ISIN;Scheme Name;Plan;Option;Net Asset Value;Date', '',
    'Open Ended Schemes(Equity Scheme - Small Cap Fund)', ' ', 'SBI Mutual Fund', '',
    '1;x;-;SBI SMALL CAP FUND;Direct Plan;Growth;200.5;24-Dec-2026',
    '2;x;-;SBI SMALL CAP FUND;Regular Plan;GROWTH OPTION;180;24-Dec-2026',
    '3;x;-;SBI SMALL CAP FUND;Direct Plan;IDCW Option;50;24-Dec-2026',
    '4;x;-;Old Fund;Direct Plan;Growth;10;02-Jul-2018',
    '5;x;-;Broken Fund;Direct Plan;Growth;N.A.;24-Dec-2026',
    '6;x;-;Zero Fund;Direct Plan;Growth;0;24-Dec-2026',
    '7;x;-;Nasdaq Fund;;;59;24-Dec-2026', '8;x;-;Unclear Fund;;;59;24-Dec-2026',
    '9;x;-;ICICI Prudential Value Fund (erstwhile Value Discovery Fund);Direct Plan;Growth;500;23-Dec-2026',
    'Open Ended Schemes(Other Scheme - Gold ETF)', '10;x;-;Gold ETF;Direct Plan;Growth;100;24-Dec-2026',
    'Close Ended Schemes(Growth)', '11;x;-;Closed Fund;Direct Plan;Growth;100;24-Dec-2026',
  ].join('\r\n');
  const funds = parseNavs(file, { 7: 'Direct' });
  it('keeps only open growth plans with a real, new price', () => {
    expect(funds.map((f) => f.code)).toEqual([1, 2, 7, 9]);
    expect(funds[0]).toMatchObject({ name: 'SBI Small Cap Fund', plan: 'Direct', house: 'SBI', category: 'Small Cap Fund', nav: 200.5, time: Date.UTC(2026, 11, 24) });
    expect(parseNavs('<html>Error</html>')).toEqual([]);
    const old = parseOldNavs('Scheme Code;Scheme Name;Plan;Option;A;B;Net Asset Value;Date\n7;F;Direct Plan;Growth;-;;12.5;27-Dec-2021\n7;F;Direct Plan;Growth;-;;12;24-Dec-2021\n7;F;Direct Plan;Growth;-;;N.A.;23-Dec-2021\n8;Not asked;P;O;-;;9;24-Dec-2021', new Set([7, 9]));
    expect([...old]).toEqual([[7, [{ time: Date.UTC(2021, 11, 24), price: 12 }, { time: Date.UTC(2021, 11, 27), price: 12.5 }]]]);
    expect(parseOldNavs('<html>Error</html>', new Set([7])).size).toBe(0);
  });
  it('cleans fund names', () => {
    expect(cleanFundName('UTI - Flexi Cap Fund.')).toBe('UTI Flexi Cap Fund');
    expect(cleanFundName('BANDHAN Small Cap Fund')).toBe('Bandhan Small Cap Fund');
    expect(cleanFundName('ICICI Prudential Large Cap Fund (erstwhile Bluechip Fund)')).toBe('ICICI Prudential Large Cap Fund');
  });
  it('finds funds with spelling mistakes, joined words and old names', () => {
    const find = (text) => searchFunds(fundIndex(funds), text);
    expect(find('sbi smal cap').items[0].code).toBe(1);
    expect(find('smallcap sbi regular').items.map((f) => f.code)).toEqual([2]);
    expect(find('prudentail')).toMatchObject({ similar: true, items: [{ code: 9 }] });
    expect(find('value discovery').items[0].code).toBe(9);
    expect(find('nothing here').items).toEqual([]);
    expect(find('fund').items).toHaveLength(4);
    expect(find('((( ***').items).toEqual([]);
  });
});

describe('economy', () => {
  const page = (repo = '6.00%') => `<script>var x = "Policy Repo Rate : 9.99%"</script><b>Policy Repo Rate</b> : ${repo} <i>CRR</i> : 3.00% SLR : 18.00%
    Term Deposit Rate &gt; 1 Year : 6.00% - 7.15% Government Securities Market 6.20% GS 2029 : 6.9334% # 6.94% GS 2036 : 7.2689% # 7.06% GS 2041 : -% #
    91 day T-bills : 6.1077%* 182 day T-bills : -%* * cut-off at the last auction # as on December 24, 2026 Capital Market 9.99% GS 2099 : 9.99%`;
  it('reads the RBI rates, and leaves out what is not there', () => {
    expect(parseRbi(page())).toEqual({
      repo: 6, sdf: null, msf: null, crr: 3, slr: 18, tbill91: 6.1077, deposit: [6, 7.15], bondsDate: Date.UTC(2026, 11, 24),
      bonds: [{ year: 2029, coupon: 6.2, yield: 6.9334 }, { year: 2036, coupon: 6.94, yield: 7.2689 }],
    });
  });
  it('never invents a repo rate', () => {
    for (const bad of ['-%', '0.00%', '600%', '']) expect(() => parseRbi(page(bad))).toThrow(/repo/);
    expect(() => parseRbi('<html>Access denied</html>')).toThrow(/repo/);
    expect(parseRepoRate('The benchmark interest rate in India was last recorded at 5.75 percent.')).toBe(5.75);
    expect(parseRepoRate('The benchmark interest rate in India was last recorded at 6 percent.')).toBe(6);
    expect(() => parseRepoRate('blocked')).toThrow();
  });
  const sdmx = (series, periods) => ({ data: {
    dataSets: [{ series }],
    structures: [{ dimensions: { series: [{ id: 'COUNTRY', values: [{ id: 'IND' }, { id: 'USA' }, { id: 'OLD' }] }], observation: [{ values: periods.map((value) => ({ value })) }] } }],
  } });
  it('reads IMF answers with holes in them', () => {
    const answer = sdmx({ 0: { observations: { 0: ['1.5', null], 1: [null] } }, 1: {} }, ['2025', '2026']);
    expect(parseSdmx(answer)).toEqual([{ key: { COUNTRY: 'IND' }, values: { 2025: 1.5 } }, { key: { COUNTRY: 'USA' }, values: {} }]);
    expect(parseSdmx(sdmx(undefined, []))).toEqual([]);
  });
  it('counts gold in tonnes and compares the right months', () => {
    const tonne = 1e6 / 31.1035;
    const series = [
      { key: { COUNTRY: 'IND' }, values: { '2025-M11': 100 * tonne, '2026-M10': 105 * tonne, '2026-M11': 110 * tonne } },
      { key: { COUNTRY: 'OLD' }, values: { '2025-M12': 50 * tonne, '2026-M01': 40 * tonne } },
      { key: { COUNTRY: 'USA' }, values: {} },
    ];
    expect(goldOf(series)).toEqual({
      IND: { gold: 110, goldMonth: '2026-11', goldYear: 10, goldLast: 5 },
      OLD: { gold: 40, goldMonth: '2026-01', goldYear: null, goldLast: null }, // too old to call it recent
    });
  });
  it('shows the last year until the new estimates are out', () => {
    expect(yearToShow(Date.UTC(2026, 11, 28))).toBe(2026);
    expect(yearToShow(Date.UTC(2027, 1, 15))).toBe(2026);
    expect(yearToShow(Date.UTC(2027, 4, 1))).toBe(2027);
  });
  it('loads once for many visitors, and keeps the last good answer', async () => {
    let calls = 0;
    const slow = keepFresh('x', async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return 7; }, HOUR);
    const answers = await Promise.all(Array.from({ length: 50 }, () => slow.get(1000)));
    expect(answers.every((a) => a.value === 7 && !a.isWaiting)).toBe(true);
    expect(calls).toBe(1);

    let isBroken = false;
    const shaky = keepFresh('y', async () => { if (isBroken) throw new Error('offline'); return 1; }, 0, 0);
    await shaky.get(100);
    isBroken = true;
    await shaky.get(100);
    await new Promise((r) => setTimeout(r, 10));
    expect((await shaky.get(100)).value).toBe(1);
  });
  it('does not let a visitor wait for ever', async () => {
    const never = keepFresh('z', () => new Promise(() => {}), HOUR);
    expect(await never.get(10)).toEqual({ value: null, checkedAt: null, isWaiting: true });
  });
});

describe('what a fund owns', () => {
  const file = (holdings, more = {}) => ({ month: '2026-11', total: 100, source: 'https://a.in/x.xlsx', holdings, ...more });
  const row = (name, isin, weight, asset = 'Equity') => ({ name, isin, industry: 'Banks', asset, weight });
  it('keeps only company shares, adds up double lines and sorts them', () => {
    const { shares, hedged } = parseHoldings(file([row('A', 'INE1', 2), row('B', 'INE2', 5), row('A', 'INE1', 1.111), row('Cash', '', 9, 'Cash'), row('Future', '', -1, 'Derivative'), row('C', '', 1), row('D', 'INE4', 0), row('E', 'US1', 3, 'Foreign Equity'), row('F', 'INE5', 'x')]));
    expect(shares.map((s) => [s.id, s.weight, s.isForeign])).toEqual([['INE2', 5, false], ['INE1', 3.11, false], ['US1', 3, true], ['C', 1, false]]);
    expect(hedged).toBe(0);
  });
  it('refuses strange lists and unsafe links', () => {
    for (const bad of [null, {}, file('x'), file([], { month: 'soon' }), file([], { total: 60 }), file([], { total: undefined })]) expect(() => parseHoldings(bad)).toThrow();
    expect(parseHoldings(file([], { source: 'javascript:alert(1)' })).source).toBeNull();
  });
});
