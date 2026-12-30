// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { chooseHeadlines, fallIn, fallsIn, kindOf, repoAlert } from './alerts.js';
import { FEEDS, clearTitle, mergeNews, parseFeed, summaryOf, timeOf } from './news.js';

const NOW = Date.UTC(2026, 11, 29, 6);
const HOUR = 3600_000;
const story = (title, source = 'Mint', hoursAgo = 1, link = `https://x/${title}`) => ({ title, source, time: NOW - hoursAgo * HOUR, link });

describe('headlines', () => {
  const xml = (title, link, date = 'Tue, 29 Dec 2026 05:00:00 GMT') => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate></item>`;
  const mint = { source: 'Mint', sites: ['livemint.com'] };
  it('cleans titles and links', () => {
    const [item] = parseFeed(xml('A  <script>x</script>\n &amp; b', 'https://www.livemint.com/a?utm_source=rss&amp;id=5&amp;at_medium=RSS'), mint, NOW);
    expect(item).toMatchObject({ title: 'A x & b', link: 'https://www.livemint.com/a?id=5' });
  });
  it('refuses links to other places, and times in the future', () => {
    for (const bad of ['http://www.livemint.com/a', 'https://livemint.com.evil.example/a', 'javascript:alert(1)', 'https://evil.example/livemint.com', '']) expect(parseFeed(xml('T', bad), mint, NOW)).toEqual([]);
    expect(parseFeed(xml('T', 'https://www.livemint.com/a', 'Tue, 29 Dec 2099 05:00:00 GMT'), mint, NOW)[0].time).toBe(NOW);
    expect(parseFeed(xml('T', 'https://www.livemint.com/a', 'nonsense'), mint, NOW)[0].time).toBeNull();
    expect(parseFeed('<html>blocked</html>', mint, NOW)).toEqual([]);
  });
  it('shows each story once, with all its topics', () => {
    const merged = mergeNews([
      { feed: { topic: 'markets' }, items: [story('Rupee falls 5 paise to 93.63 against US dollar in early trade', 'Mint', 2), story('Old', 'Mint', 24 * 9)] },
      { feed: { topic: 'economy' }, items: [story('Rupee falls 5 paise to 93.63 against dollar in early trade', 'BusinessLine', 1), { ...story('No date'), time: null }] },
      { feed: { topic: 'ai' }, items: [story('Nvidia shows a new GPU', 'CNBC', 3)] },
    ], NOW);
    expect(merged.map((m) => [m.source, m.topics])).toEqual([['BusinessLine', ['economy', 'markets']], ['CNBC', ['ai', 'chips']]]);
  });
  it('joins the same story of two publishers, also with other words, and names both', () => {
    const merge = (...titles) => mergeNews(titles.map(([title, source, hours = 1]) => ({ feed: { topic: 'banks' }, items: [story(title, source, hours)] })), NOW);
    const [upi, ...rest] = merge(['UPI merchant payments surge 25.6% to ₹9.6 lakh crore in November', 'BusinessLine'], ['UPI merchant payments grow 25.6% to Rs 9.6 trillion in November, 77% market share: Report', 'Economic Times', 2]);
    expect(rest).toEqual([]);
    expect(upi.also).toEqual([{ source: 'Economic Times', link: expect.stringContaining('UPI') }]);
    expect(merge(['TCS profit rises 5.2% to record', 'Mint'], ['Infosys revenue falls 5.2% in quarter', 'CNBC'])).toHaveLength(2); // the same number is not enough
    expect(merge(['Sensex rises 500 points as banks gain', 'Mint'], ['Nifty falls 200 points as IT stocks drop', 'CNBC'])).toHaveLength(2);
    expect(merge(['UPI payments surge 25.6% in November', 'Mint'], ['UPI payments surge 25.6% in November', 'Mint', 2])[0].also).toEqual([]); // the same publisher twice
    expect(merge(['Rupee falls 5.5 paise against dollar at close', 'Mint'], ['Rupee gains 5.5 paise against dollar at open', 'CNBC', 80])).toHaveLength(2); // days apart
  });
  it('reads the dates of all sources, in the right time zone', () => {
    const iso = (text, zone) => new Date(timeOf(text, zone)).toISOString().slice(0, 16);
    expect(iso('29 Dec, 2026 +0530')).toBe('2026-12-28T18:30'); // SEBI
    expect(iso('Wed, 30 Dec 2026 10:20:00', '+0530')).toBe('2026-12-30T04:50'); // RBI
    expect(iso('2026-12-18T00:00:00Z')).toBe('2026-12-18T00:00'); // BIS
    expect(iso('Tue, 29 Dec 2026 09:52:26 Z')).toBe('2026-12-29T09:52');
    expect(iso('Wed, 23 Dec 2026 08:30:00 EST')).toBe('2026-12-23T13:30');
    expect(iso('Wed, 30 Dec 2026 11:13:01 +0530')).toBe('2026-12-30T05:43');
    for (const bad of ['', 'x', '99 Foo 2026', '<b>', 'nonsense 2026 text']) expect(timeOf(bad, '+0530'), bad).toBeNull();
  });
  it('takes the bait off a headline, and nothing else', () => {
    for (const [title, clear] of [
      ['Ambuja Cement shares jump 4% today after 40% fall in 2026 | Experts remain bullish; check target, returns', 'Ambuja Cement shares jump 4% today after 40% fall in 2026'],
      ['Rs 7,650 cr gone! Cupid shares crash 15% after F&O entry; is the 200% rally in 2026 over?', '₹7,650 crore gone! Cupid shares crash 15% after F&O entry'],
      ['Sensex today | Stock Market Live: Sensex rises nearly 700 pts, Nifty up', 'Sensex rises nearly 700 pts, Nifty up'],
      ["China's stock market is headed for its worst year since 2022. Here’s what to expect in 2027", "China's stock market is headed for its worst year since 2022"],
    ]) expect(clearTitle(title)).toBe(clear);
    for (const title of ['Is it over?', 'Oil: what to know', 'Rupee falls 2 paise – reports', 'India-EU trade pact signed; exports to gain', 'Will the Fed raise rates in January? Markets wait', 'Watch: x', '|', '; ; ;', '', 'Bank Rate maintained at 4% - December 2026 Monetary Policy Summary'])
      expect(clearTitle(title), title).toBe(title);
    const start = Date.now();
    clearTitle(' - '.repeat(70)); clearTitle('| '.repeat(100));
    expect(Date.now() - start).toBeLessThan(100);
  });
  it('makes a short, clean text without code', () => {
    const long = 'The central bank raised the notice period for all branches in the country today. '.repeat(6);
    expect(summaryOf(long, 'RBI')).toMatch(/today\.$/);
    expect(summaryOf(long, 'RBI').length).toBeLessThanOrEqual(220);
    const text = summaryOf('&lt;p&gt;Banks &amp;ndash; <b>big</b> ones<script>alert(1)</script> – must keep more capital from January next year&lt;/p&gt;<img src=x onerror=alert(1)>', 'New rule');
    expect(text).toBe('Banks – big ones – must keep more capital from January next year');
    expect(summaryOf('RBI raises repo rate by fifty points today again', 'RBI raises repo rate by fifty points today again')).toBe(''); // says nothing new
    expect(summaryOf('', 'x')).toBe('');
    const usa = summaryOf('Real gross domestic product increased at an annual rate of 4.3 percent in the third quarter of 2026 (July, August, and September), according to the third estimate released today by the U.S. Bureau of Economic Analysis and other offices of the government.', 'GDP');
    expect(usa).toMatch(/U\.S\. Bureau.*…$/);
    const start = Date.now();
    summaryOf('<'.repeat(500_000), 'x'); summaryOf('<script'.repeat(50_000), 'x'); summaryOf('The post '.repeat(50_000), 'x');
    expect(Date.now() - start).toBeLessThan(1000);
  });
  it('keeps the decisions of official offices, and leaves their formalities out', () => {
    const feedOf = (source) => FEEDS.find((f) => f.source === source);
    const read = (source, title, link) => parseFeed(xml(title, link), feedOf(source), NOW).length;
    const rbi = 'https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=1';
    for (const title of ['Money Market Operations as on December 29, 2026', 'RBI imposes monetary penalty on Aroodh Jyoti Pattana Sahakara Bank Niyamitha', 'State Government Securities - Full Auction Result', 'RBI cancels Certificate of Registration of 12 NBFCs']) expect(read('RBI', title, rbi), title).toBe(0);
    for (const title of ['RBI imposes monetary penalty on HDFC Bank Limited', 'Monetary Policy Statement, 2026-27', 'RBI invites public comments on branch rules']) expect(read('RBI', title, rbi), title).toBe(1);
    expect(read('SEBI', 'Framework for funds', 'https://www.sebi.gov.in/legal/circulars/dec-2026/a.html')).toBe(1);
    expect(read('SEBI', 'Recovery Certificate against a person', 'https://www.sebi.gov.in/enforcement/recovery-proceedings/dec-2026/a.html')).toBe(0);
    expect(read('RBI', 'Monetary Policy Statement', 'https://rbi.org.in.evil.example/a')).toBe(0);
    const [item] = parseFeed(xml('Monetary Policy Statement', rbi, 'Tue, 29 Dec 2026 10:00:00'), feedOf('RBI'), NOW);
    expect(item).toMatchObject({ official: true, time: Date.UTC(2026, 11, 29, 4, 30) });
    expect(FEEDS.filter((f) => f.official).every((f) => f.sites.every((site) => /(\.gov|\.gov\.in|\.org\.in|\.europa\.eu|\.co\.uk|\.org)$/.test(site)))).toBe(true);
  });
  it('leaves sport and opinions out', () => {
    const jazeera = { source: 'Al Jazeera', sites: ['aljazeera.com'] };
    expect(parseFeed(xml('Wizards trade', 'https://www.aljazeera.com/sports/2026/12/30/a'), jazeera, NOW)).toEqual([]);
    expect(parseFeed(xml('Oil up', 'https://www.aljazeera.com/economy/2026/12/30/a'), jazeera, NOW)).toHaveLength(1);
  });
  it('has only https feeds', () => expect(FEEDS.every((f) => f.url.startsWith('https://') && f.sites.length)).toBe(true));
});

describe('what is important', () => {
  it('finds big news', () => {
    for (const [title, kind] of [
      ['RBI raises repo rate by 50 bps to 6%', 'rates'], ['Fed cuts rates by 25 basis points', 'rates'], ['Federal Reserve issues FOMC statement', 'rates'],
      ['Russia invades neighbour, missiles hit capital', 'war'], ['US announces 50% tariffs on chips', 'trade'], ['RBI supersedes board of large private bank', 'trouble'],
      ['Cyient DLM shares crash 42% in 3 days', 'fall'],
    ]) expect(kindOf(title)?.kind, title).toBe(kind);
  });
  it('leaves small, unsure and old news out', () => {
    for (const title of [
      'RBI may cut repo rate in February', 'Will the Fed raise rates?', 'How RBI keeps rates low', 'SBI cuts deposit rates', 'Cyber attack hits hospital', 'Man dies of heart attack',
      'Chip curbs put trade truce to test', 'Company shares fall 4%', 'Shares fall 30% from peak', 'Stock falls 60% in 2026', 'RBI cancels licence of co-operative bank', 'Rupee falls 5 paise',
      'Shares rise as profit falls 40%', '', '<b>', 'RBI cancels the licence of Shivaji Sahakari Bank',
    ]) expect(kindOf(title), title).toBeNull();
    expect(fallIn('Stock tanks 12.5 per cent after results')).toBe(12.5);
  });
  it('wants two publishers for war, and does not repeat a story', () => {
    const one = story('Missiles hit port city of Odesa', 'BBC', 5);
    expect(chooseHeadlines([one], NOW)).toEqual([]);
    const two = story('Odesa port hit by missiles overnight', 'CNBC', 4);
    const later = story('More missiles hit Odesa port', 'The Hindu', 0.5);
    const chosen = chooseHeadlines([later, two, one], NOW);
    expect(chosen.map((c) => c.title)).toEqual([one.title]);
    expect(chosen[0]).not.toHaveProperty('words');
    expect(chooseHeadlines([one, two], NOW + 72 * HOUR)).toEqual([]); // too old
  });
  it('uses real prices for crashes and big falls', () => {
    const price = (changePercent, more) => ({ changePercent, asOf: NOW - HOUR, stale: false, ...more });
    const alerts = fallsIn({
      nifty50: price(-3.4), sp500: price(-2.9), tcs: price(-10), infy: price(-9.99), 'us-aapl': price(-50), wipro: price(-20, { stale: true }), itc: price(null), 'us-qqq': price(-15), sbin: price(-12, { asOf: NOW - 72 * HOUR }),
    }, NOW);
    expect(alerts.map((a) => a.title)).toEqual(['Nifty 50 fell 3.4% in one day', 'Apple fell 50.0% in one day', 'TCS fell 10.0% in one day']);
    expect(alerts[1].note).toMatch(/split/);
    expect(alerts[0].id).toBe('crash:nifty50:2026-12-29');
    expect(fallsIn({}, NOW)).toEqual([]);
  });
  it('tells about a new repo rate, and only about a real one', () => {
    expect(repoAlert(6, NOW)).toEqual([]);
    expect(repoAlert(undefined, NOW)).toEqual([]);
    expect(repoAlert(5.75, NOW)[0]).toMatchObject({ id: 'repo:5.75', title: 'RBI cut the repo rate by 0.25 to 5.75%', page: 'bonds' });
    expect(repoAlert(5.75, NOW + 72 * HOUR)).toEqual([]);
  });
});
