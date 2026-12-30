// News, results and coming dates for the companies that somebody owns or follows.
// Company messages, board meetings and dividends come from the official feeds of NSE (nseindia.com/static/rss-feed).
// Profits come from Yahoo, and headlines from publishers. Only ids arrive here: never how many shares somebody has.
import { getCompanyFacts, getCompanyStories, getPage } from './sources.js';
import { keepFresh, createBudget } from './lib.js';
import { clearTitle, getStories, isTip, decode, mergeNews, parseFeed } from './news.js';
import { fullNameOf } from './market.js';
import { NIFTY100 } from './nifty100.js';
import { US_LIST, usId } from './us.js';
import { getStocks, isStockId } from './stocks.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WAIT = 2500;               // only while a source has never answered; the page asks again by itself
const MAX_IDS = 100;
const PER_COMPANY = 12;
const KEEP_MESSAGES = 14 * DAY;  // NSE shows only today, so older ones are remembered here while the server runs
const MAX_MESSAGES = 6000;
const FACTS_FOR = 12 * HOUR;
const FACTS_RETRY = 15 * MINUTE;
const MAX_FACTS = 1000;          // so strange requests cannot fill the memory
const HALF_YEAR = 183 * DAY;

// ── Which words mean which company ──────────────────────────

/** Names that headlines use, when they are very different from the official name. */
const SHORT_NAMES = {
  SBIN: ['SBI'], LT: ['L&T'], RELIANCE: ['RIL'], HINDUNILVR: ['HUL'], NH: ['Narayana Health'], ETERNAL: ['Zomato'], INDIGO: ['IndiGo'], MARUTI: ['Maruti'],
  ONGC: ['ONGC'], 'M&M': ['M&M'], BAJFINANCE: ['Bajaj Finance'], TMPV: ['Tata Motors'], TMCV: ['Tata Motors'], GOOGL: ['Google'], META: ['Facebook'],
};
/** Share names that are also normal words in a headline. */
const WORDS = new Set(['OIL', 'IDEA', 'GOLD', 'BANK', 'INDIA', 'CEO', 'IPO', 'GDP', 'NSE', 'BSE', 'ALL', 'NOW', 'NEW', 'USA', 'ETF', 'RBI', 'ITD', 'EPL', 'GST']);
/** "ITC Hotels" is another company than "ITC". */
const OTHER_COMPANY = /^\s+(Hotels?|AMC|Life|Power|Securities|Housing|Infotech|Ergo|Elxsi|Steel|Capital|Communications|Consumer|Aluminium|Oil|Iron)\b/;
/** "Vedanta Aluminium Metal" is "Vedanta Aluminium" in headlines, but "Oil and Natural Gas" is not "Oil and". */
const TOO_GENERAL = /^(life|oil|state|bank|general|indian?|new|power|national|central|housing|rural|steel|coal|union|united|first|great|american|international|south|north|west|east|the)$/i;
const NO_SECOND = /^(and|of|&|the|indian?|bank)$/i;

export const plainName = (name) =>
  name.toLowerCase().replace(/&amp;|&/g, ' and ').replace(/\([^)]*\)/g, ' ').replace(/\b(the|limited|ltd|inc|corporation|corp|company|co|plc)\b\.?/g, ' ').replace(/[^a-z0-9]/g, '');

const forText = (text) => text.replace(/\bDr\.\s?/g, 'Dr ').replace(/[’‘]/g, "'");
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The names of one company as tests for a headline. One-word names must have the same capital letters: "Titan", not "titan". */
export function namesOf({ symbol, names, isUs }) {
  const all = new Set(SHORT_NAMES[symbol] ?? []);
  for (const name of names) {
    let short = forText(name).replace(/\([^)]*\)/g, ' ').replace(/[\s,]+(Limited|Ltd\.?|Inc\.?|Corporation|Corp\.?|Company|Co\.?|plc|Platforms|Holdings?)$/i, '').replace(/\s+/g, ' ').trim();
    if (/\s\S+\s+India$/.test(short)) short = short.replace(/\s+India$/, ''); // "Maruti Suzuki India", but not "Coal India"
    if (short.length < 3) continue;
    all.add(short);
    if (/ Technologies$/.test(short)) all.add(short.replace(/nologies$/, ''));
    const words = short.split(' ');
    if (words.length >= 3 && !TOO_GENERAL.test(words[0]) && !NO_SECOND.test(words[1])) all.add(words.slice(0, 2).join(' '));
  }
  if (!isUs && symbol.length >= 3 && !WORDS.has(symbol)) all.add(symbol);
  return [...all].filter((name) => !WORDS.has(name.toUpperCase())).map((name) => ({ name, isLong: name.includes(' '), test: new RegExp(`(?<![\\p{L}\\p{N}&])${escape(name)}(?:'s)?(?![\\p{L}\\p{N}&])`, name.includes(' ') ? 'iu' : 'u') }));
}

export function isAbout(title, names, onlyLong = false) {
  const text = forText(title);
  return names.some(({ test, isLong }) => {
    if (onlyLong && !isLong) return false;
    const hit = test.exec(text);
    return Boolean(hit) && (isLong || !OTHER_COMPANY.test(text.slice(hit.index + hit[0].length)));
  });
}

// ── What kind of news ───────────────────────────────────────

const TAGS = [
  ['trouble', /\b(fraud|probes?|raid(s|ed)?|penalt(y|ies)|fined?|default(s|ed)?|cyber|ransomware|resign(s|ed|ation)?|step(s|ped)? down|quits?|class action|downgrad\w*|show[- ]cause|litigation|insolvency|bankruptcy|lawsuit|sues?|recall(s|ed)?|bans?|banned|disruption|orders? passed|actions? (taken|initiated)|layoffs?|job cuts)\b/i],
  ['results', /\b(Q[1-4]|quarter(ly)?|net profit|financial results?|earnings|(profit|revenue|loss) (rises?|falls?|jumps?|drops?|up|down|widens|narrows|surges?|declines?))\b/i],
  ['payout', /\b(dividend|bonus (issue|shares?)|bonus|stock split|sub-division|buy-?back|rights issue)\b/i],
  ['deal', /\b(orders?|contracts?|bags|wins|acqui(re|res|red|sition)|merg(er|es|ed)|amalgamation|stake|approval|launch(es|ed)?|partnership|agreement|capacity|commissions?|commercial production|expansion)\b/i],
];
const FALLS = /\b(shares?|stocks?)\b.{0,40}\b(crash\w*|plunge\w*|falls?|fell|slump\w*|tumble\w*|tank\w*|sink\w*|drops?|slides?|slips?|52-week low)\b|\b(crash\w*|plunge\w*|slump\w*|tumble\w*) .{0,20}\d+(\.\d+)?%/i;
export const tagOf = (title) => (FALLS.test(title) ? 'fall' : TAGS.find(([, words]) => words.test(title))?.[0] ?? (/\b(falls|slips|slides|drops|tanks|sinks|tumbles|52-week lows?)\b/i.test(title) ? 'fall' : 'news'));
/** Tax orders are normal for a large company. They are listed, but not worth a notification. */
const ROUTINE = /\b(GST|goods and services tax|customs|income tax|tax demand)\b|^actions?\(?s?\)? (taken|initiated)[^.]{0,40}$/i;

// ── Official messages of NSE ────────────────────────────────

const NSE = 'https://nsearchives.nseindia.com/content/RSS/';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const INDIA = 5.5 * HOUR;
/** "29-Dec-2026 19:26:07" is Indian time. */
export function nseTime(text) {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})(?: (\d\d):(\d\d)(?::(\d\d))?)?/.exec(text ?? '');
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  return month < 0 ? null : Date.UTC(m[3], month, m[1], m[4] ?? 0, m[5] ?? 0, m[6] ?? 0) - INDIA;
}
const nseLink = (link) => (/^https:\/\/(nsearchives|www)\.nseindia\.(com|in)\/[\w./&%-]*$/.test(link) ? link : null);
const clean = (text) => text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function parseNse(xml, now = Date.now()) {
  return [...xml.slice(0, 8_000_000).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const field = (tag) => decode((item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '').replace(/<!\[CDATA\[|\]\]>/g, '')).trim();
    const link = nseLink(field('link'));
    const time = nseTime(field('pubDate'));
    const [text = '', ...more] = field('description').split('|').map(clean);
    const facts = Object.fromEntries(more.map((part) => [part.split(':')[0].trim().toUpperCase(), part.slice(part.indexOf(':') + 1).trim()]));
    if (!link || !time) return [];
    return [{ company: clean(field('title')), symbol: /\/corporate\/([A-Z0-9&-]{1,20})_\d{8}/.exec(link)?.[1] ?? null, text, facts, link, time: Math.min(time, now) }];
  });
}

/** Most messages are formalities. Only these kinds matter to somebody who owns the share. */
const MATTERS = /financial results|outcome of board|orders?\/contracts|acquisition|resignation|change in (management|directors)|credit rating|dividend|bonus|buy ?-?back|split|rights issue|amalgamation|merger|scheme of|default|fraud|litigation|actions?\(?s?\)? (initiated|taken)|cyber|press release|capacity|commercial (production|operations)|regulatory approvals|agreements|insolvency|disruption|spurt|news verification|clarification|disposal|business updates/i;
const FORMAL = /xbrl|trading window|newspaper|loss of share|investor meet|con\. call/i;

export function messageOf({ text, facts, link, time, company, symbol }) {
  const subject = facts.SUBJECT ?? '';
  if (!MATTERS.test(subject) || FORMAL.test(subject)) return null;
  const about = subject.replace(/\s*\((Sub-para|including)[^)]*\)?/gi, '').replace(/\s+/g, ' ').trim();
  const said = text.replace(/^.{0,120}? has (informed|submitted to) the exchange,?\s*(about|regarding|that)?\s*(the\s+)?/i, '').replace(/^['"]|['"]\.?$/g, '').trim();
  const title = (said.length > 12 ? said : about).slice(0, 180);
  const tag = tagOf(`${about} ${title}`);
  return { company, symbol, title: title[0].toUpperCase() + title.slice(1), source: 'NSE', link, time, tag: tag === 'news' && /change in|resignation/i.test(about) ? 'trouble' : tag, subject: about };
}

const readNse = async (file, isEmptyFine = false) => {
  const xml = await getPage(`${NSE}${file}.xml`, 'application/rss+xml, application/xml, text/xml, */*');
  const list = parseNse(xml);
  if (!list.length && !(isEmptyFine && /<channel>/.test(xml))) throw new Error('empty list');
  return list;
};

const messages = new Map();   // link -> message
const symbols = new Map();    // plain name -> NSE symbol, learned from the addresses of the messages
const announcements = keepFresh('NSE messages', async () => {
  const now = Date.now();
  for (const item of await readNse('Online_announcements', true)) {
    if (item.symbol) symbols.set(plainName(item.company), item.symbol);
    const message = messageOf(item);
    if (message) messages.set(message.link, message);
  }
  for (const [link, { time }] of messages) if (now - time > KEEP_MESSAGES || messages.size > MAX_MESSAGES) messages.delete(link);
  return true;
}, 5 * MINUTE);
const meetings = keepFresh('NSE board meetings', () => readNse('Board_Meetings', true), 30 * MINUTE);
const actions = keepFresh('NSE dividends', () => readNse('Corporate_action', true), 60 * MINUTE);

// ── Headlines ───────────────────────────────────────────────

const FEEDS = [
  { source: 'Economic Times', topic: 'companies', sites: ['indiatimes.com'], url: 'https://economictimes.indiatimes.com/markets/stocks/news/rssfeeds/2146843.cms' },
  { source: 'Mint', topic: 'companies', sites: ['livemint.com'], url: 'https://www.livemint.com/rss/companies' },
  { source: 'BusinessLine', topic: 'companies', sites: ['thehindubusinessline.com'], url: 'https://www.thehindubusinessline.com/companies/feeder/default.rss' },
  { source: 'BusinessLine', topic: 'companies', sites: ['thehindubusinessline.com'], url: 'https://www.thehindubusinessline.com/markets/stock-markets/feeder/default.rss' },
  { source: 'Business Standard', topic: 'companies', sites: ['business-standard.com'], url: 'https://www.business-standard.com/rss/companies-101.rss' },
  { source: 'Business Standard', topic: 'companies', sites: ['business-standard.com'], url: 'https://www.business-standard.com/rss/markets/news-10601.rss' },
].map((feed) => ({
  feed,
  data: keepFresh(`Company news ${feed.source}`, async () => {
    const items = parseFeed(await getPage(feed.url, 'application/rss+xml, application/xml, text/xml, */*'), feed);
    if (!items.length) throw new Error('no headlines found');
    return items;
  }, 10 * MINUTE),
}));

let merged = { key: '', stories: [] };
async function getHeadlines() {
  const [general, ...lists] = await Promise.all([getStories(), ...FEEDS.map(({ data }) => data.get(WAIT))]);
  const key = lists.map((l) => l.checkedAt).join() + general.stories.length + (general.stories[0]?.time ?? '');
  if (merged.key !== key) { // comparing all headlines is work, so only when something is new
    const business = general.stories.filter((s) => s.topics.some((t) => t !== 'world' && t !== 'food')).map(({ title, link, time, source }) => ({ title, link, time, source }));
    const stories = mergeNews([{ feed: { topic: 'general' }, items: business }, ...FEEDS.map(({ feed }, i) => ({ feed, items: lists[i].value ?? [] }))]);
    merged = { key, stories: stories.filter((s) => !isTip(s.title)).map(({ title, link, time, source }) => ({ title, link, time, source, tag: tagOf(title) })) };
  }
  return { isWaiting: general.refreshing || lists.some((l) => l.isWaiting), stories: merged.stories };
}

// ── Results and older news of one company ───────────────────

const facts = new Map(); // id -> { value, until }
const waiting = new Map(); // id -> company
const takeCall = createBudget(90);
let isWorking = false;

/** The profit of the last quarters, and of the same quarter one year before. Never a guess: null when it is not known. */
export function quartersOf(rows, now = Date.now()) {
  const list = rows.map((r) => ({ end: new Date(r.date).getTime(), profit: r.netIncome })).filter((r) => r.end > Date.UTC(2015, 0) && r.end < now && Number.isFinite(r.profit)).sort((a, b) => b.end - a.end);
  return list.filter((r) => now - r.end < HALF_YEAR + 45 * DAY).slice(0, 2).map((r) => ({ ...r, before: list.find((o) => Math.abs(r.end - o.end - 365 * DAY) < 20 * DAY)?.profit ?? null }));
}

async function loadFacts(company) {
  takeCall();
  const now = Date.now();
  const [money, stories] = await Promise.allSettled([getCompanyFacts(company.yahoo), getCompanyStories(company.names.at(-1))]);
  if (money.status === 'rejected' && stories.status === 'rejected') throw money.reason;
  const m = money.value;
  const isOurs = (tickers) => (tickers ?? []).some((t) => (company.isUs ? t === company.yahoo : t === `${company.symbol}.NS` || t === `${company.symbol}.BO`));
  return {
    quarters: quartersOf(m?.rows ?? [], now), currency: m?.currency ?? null,
    nextResults: m?.nextResults ?? null, isEstimate: m?.isEstimate ?? true, exDividend: m?.exDividend ?? null,
    stories: (stories.value ?? []).filter((s) => now - s.time < HALF_YEAR && s.time <= now && !isTip(s.title) && /^https:\/\/([a-z]+\.)*yahoo\.com\//.test(s.link) && isAbout(s.title, company.tests, !isOurs(s.tickers)))
      .map(({ title, link, time, source }) => ({ title: title.slice(0, 200), link, time, source: `${source} on Yahoo`, tag: tagOf(title) })),
  };
}

async function work() {
  if (isWorking) return;
  isWorking = true;
  const one = async () => {
    for (const [id, company] of waiting) {
      waiting.delete(id);
      try {
        const value = await loadFacts(company);
        facts.delete(id);
        facts.set(id, { value, until: Date.now() + FACTS_FOR });
      } catch (err) {
        if (err.status === 429) return; // enough for this minute: the page asks again
        console.error(`❌ company facts ${id}: ${err.message}`);
        facts.set(id, { value: facts.get(id)?.value ?? null, until: Date.now() + FACTS_RETRY });
      }
      if (facts.size > MAX_FACTS) facts.delete(facts.keys().next().value);
    }
  };
  await Promise.all([one(), one(), one()]);
  isWorking = false;
}

// ── Answer ──────────────────────────────────────────────────

const KNOWN = new Map([
  ...NIFTY100.map(([symbol, name]) => [symbol.toLowerCase(), { symbol, name, isUs: false, yahoo: `${symbol}.NS` }]),
  ...US_LIST.filter(([, , sector]) => !sector.startsWith('etf-')).map(([symbol, name]) => [usId(symbol), { symbol, name, isUs: true, yahoo: symbol }]),
]);

async function companiesOf(input) {
  const ids = [...new Set(input)].slice(0, MAX_IDS);
  const added = ids.filter(isStockId);
  const { assets } = added.length ? await getStocks(added) : { assets: {} };
  return ids.flatMap((id) => {
    const known = KNOWN.get(id);
    const name = known?.name ?? (isStockId(id) ? assets[id]?.name : null); // "constructor" is not a company
    if (!name || /\bETF\b|BeES\b|Exchange Traded/i.test(name)) return [];
    const base = known ?? { symbol: id.replace(/\.(NS|BO|US)$/, ''), isUs: id.endsWith('.US'), yahoo: id.replace(/\.US$/, '') };
    const names = [...new Set([name, fullNameOf(id)].filter(Boolean))];
    const company = { ...base, id, names, plain: new Set(names.map(plainName)) };
    return [{ ...company, tests: namesOf(company) }];
  });
}

const sentence = (text) => { const t = text.toLowerCase().replace(/\b(rs|re)\b\.?\s?/g, '₹').replace(/\/-/g, '').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const NOTABLE_AGE = 48 * HOUR;

export async function getCompanyNews(input) {
  const companies = await companiesOf(input);
  if (!companies.length) return { refreshing: false, items: [], dates: [], results: {} };
  const [said, meet, act, headlines] = await Promise.all([announcements.get(WAIT), meetings.get(WAIT), actions.get(WAIT), getHeadlines()]);
  const now = Date.now();
  const today = Math.floor((now + INDIA) / DAY) * DAY - INDIA;
  const isNse = (company, item) => !company.isUs && (item.symbol === company.symbol || symbols.get(plainName(item.company)) === company.symbol || company.plain.has(plainName(item.company)));

  const items = new Map(); // link -> item, so news about two of my companies comes once
  const dates = [];
  const results = {};
  const add = (company, list) => {
    for (const { title, link, time, source, tag } of list) {
      const old = items.get(link);
      if (old) old.ids.push(company.id);
      else items.set(link, { title: clearTitle(title), link, time, source, tag, isBig: tag !== 'news' && !ROUTINE.test(title) && now - time < NOTABLE_AGE, ids: [company.id] });
    }
  };
  const official = [...messages.values()];
  for (const company of companies) {
    const saved = facts.get(company.id);
    if (!(saved?.until > now)) waiting.set(company.id, company);
    const info = saved?.value;
    const mine = [...official.filter((m) => isNse(company, m)), ...headlines.stories.filter((s) => isAbout(s.title, company.tests)), ...(info?.stories ?? [])];
    const seen = new Set();
    add(company, mine.sort((a, b) => b.time - a.time).filter((n) => { const key = n.title.toLowerCase().replace(/[^a-z0-9]/g, ''); return !seen.has(key) && seen.add(key); }).slice(0, PER_COMPANY));

    if (info?.quarters.length) results[company.id] = { currency: info.currency, quarters: info.quarters };
    let hasResultsDay = false;
    const days = new Set();
    for (const item of company.isUs ? [] : [...meet.value ?? [], ...act.value ?? []]) {
      const ex = /-\s*Ex-Date:\s*(\S+)/i.exec(item.company)?.[1];
      const named = ex ? { ...item, company: item.company.replace(/\s*-\s*Ex-Date:.*$/i, '') } : item;
      const date = nseTime(ex ?? item.facts['MEETING DATE']);
      if (!date || date < today || !isNse(company, named)) continue;
      const isResults = !ex && /financial result/i.test(item.text);
      const title = ex ? sentence(item.facts.PURPOSE ?? 'Dividend or other payment') : isResults ? 'Quarterly results' : 'Board meeting';
      if (days.has(`${date}${title}`)) continue;
      days.add(`${date}${title}`);
      hasResultsDay ||= isResults;
      dates.push({ id: company.id, date, kind: ex ? 'payout' : isResults ? 'results' : 'meeting', title, source: 'NSE', link: item.link, isEstimate: false });
    }
    if (!hasResultsDay && info?.nextResults >= today) dates.push({ id: company.id, date: info.nextResults, kind: 'results', title: 'Quarterly results', source: 'Yahoo Finance', link: null, isEstimate: info.isEstimate });
    if (!days.size && info?.exDividend >= today) dates.push({ id: company.id, date: info.exDividend, kind: 'payout', title: 'Dividend', source: 'Yahoo Finance', link: null, isEstimate: false });
  }
  if (waiting.size) work();
  return {
    refreshing: [said, meet, act, headlines].some((part) => part.isWaiting) || companies.some((c) => waiting.has(c.id) || !facts.has(c.id)),
    items: [...items.values()].sort((a, b) => b.time - a.time),
    dates: dates.sort((a, b) => a.date - b.date),
    results,
  };
}
