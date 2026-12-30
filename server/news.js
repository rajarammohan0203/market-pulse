// News headlines by topic, from publishers and from official offices such as RBI and SEBI.
// We show the title, one or two lines that the source itself sends, and the link. The article opens on its own website.
import { getPage } from './sources.js';

const MINUTE = 60_000;
const FRESH_FOR = 10 * MINUTE;
const RETRY_AFTER = 2 * MINUTE;
const FIRST_WAIT = 2500;          // only the first visitor after a restart waits, and never longer
const MAX_AGE = 7 * 24 * 60 * MINUTE;
const MAX_AGE_OFFICIAL = 21 * 24 * 60 * MINUTE; // offices write less often, and it stays true for longer
const PER_FEED = 12;
const MAX_SIZE = 2_000_000;       // letters in one feed
const MAX_SUMMARY = 220;

/** Small local banks and daily money market numbers. Correct, but nobody needs them in the news. */
const RBI_ROUTINE = /auction|money market operations|treasury bills|state government securities|reserve money|statistical supplement|premature redemption|lending and deposit rates|certificates? of registration|sectoral deployment|(penalty|licen[cs]e|directions under).*(co-?operative|sahakar|nagari|mahila)/i;

/**
 * topic: what the feed is about. only: keep just the headlines about chips.
 * official: written by the office itself. keep and skip: tests for "title link", because most notices of an office are formalities.
 * zone: for a feed that does not say its time zone. isDay: the feed knows only the day, not the hour.
 */
export const FEEDS = [
  { source: 'Economic Times', topic: 'markets', sites: ['indiatimes.com'], url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms' },
  { source: 'Mint', topic: 'markets', sites: ['livemint.com'], url: 'https://www.livemint.com/rss/markets' },
  { source: 'BusinessLine', topic: 'markets', sites: ['thehindubusinessline.com'], url: 'https://www.thehindubusinessline.com/markets/feeder/default.rss' },
  { source: 'BusinessLine', topic: 'economy', sites: ['thehindubusinessline.com'], url: 'https://www.thehindubusinessline.com/economy/feeder/default.rss' },
  { source: 'Mint', topic: 'economy', sites: ['livemint.com'], url: 'https://www.livemint.com/rss/economy' },
  { source: 'CNBC', topic: 'economy', sites: ['cnbc.com'], url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258' },
  { source: 'Business Standard', topic: 'economy', sites: ['business-standard.com'], url: 'https://www.business-standard.com/rss/economy-102.rss' },
  { source: 'Business Standard', topic: 'banks', sites: ['business-standard.com'], url: 'https://www.business-standard.com/rss/finance-103.rss' },
  { source: 'RBI', official: true, topic: 'banks', sites: ['rbi.org.in'], url: 'https://www.rbi.org.in/pressreleases_rss.xml', zone: '+0530', skip: RBI_ROUTINE },
  { source: 'SEBI', official: true, topic: 'markets', sites: ['sebi.gov.in'], url: 'https://www.sebi.gov.in/sebirss.xml', zone: '+0530', isDay: true, keep: /\/(circulars|master-circulars|regulations|press-releases)\//, skip: /tender|recruitment|auction/i },
  { source: 'US Federal Reserve', official: true, topic: 'economy', sites: ['federalreserve.gov'], url: 'https://www.federalreserve.gov/feeds/press_all.xml', skip: /\/(enforcement|orders)\d|minutes of the board|dollar thresholds/i },
  { source: 'European Central Bank', official: true, topic: 'economy', sites: ['ecb.europa.eu'], url: 'https://www.ecb.europa.eu/rss/press.html', keep: /\/press\/(pr|press_conference)\// },
  { source: 'Bank of England', official: true, topic: 'economy', sites: ['bankofengland.co.uk'], url: 'https://www.bankofengland.co.uk/rss/news', keep: /\/(news|monetary-policy-summary-and-minutes|financial-policy-committee-record)\//, skip: /appointed|transcript|publication of|bank of england statement|treasury stock/i },
  { source: 'US Bureau of Economic Analysis', official: true, topic: 'economy', sites: ['bea.gov'], url: 'https://www.bea.gov/rss/rss.xml' },
  { source: 'BIS (bank of the central banks)', official: true, topic: 'banks', sites: ['bis.org'], url: 'https://www.bis.org/doclist/all_pressrels.rss', isDay: true },
  { source: 'WTO', official: true, topic: 'world', sites: ['wto.org'], url: 'https://www.wto.org/library/rss/latest_news_e.xml', isDay: true, skip: /\b(gives|commits|contributes|fisheries|trust fund)\b/i },
  { source: 'FAO (United Nations)', official: true, topic: 'food', sites: ['fao.org'], url: 'https://www.fao.org/feeds/fao-newsroom-rss', isDay: true },
  { source: 'NIST (US government)', official: true, topic: 'ai', sites: ['nist.gov'], url: 'https://www.nist.gov/news-events/news/rss.xml', isDay: true, keep: /\b(AI|artificial intelligence|super intelligence|chips?|semiconductors?|cyber\w*|quantum|deepfakes?)\b/ },
  { source: 'BusinessLine', topic: 'banks', sites: ['thehindubusinessline.com'], url: 'https://www.thehindubusinessline.com/money-and-banking/feeder/default.rss' },
  { source: 'Economic Times', topic: 'banks', sites: ['indiatimes.com'], url: 'https://economictimes.indiatimes.com/industry/banking/finance/rssfeeds/13358259.cms' },
  { source: 'BBC', topic: 'world', sites: ['bbc.com', 'bbc.co.uk'], url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { source: 'CNBC', topic: 'world', sites: ['cnbc.com'], url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362' },
  { source: 'Al Jazeera', topic: 'world', sites: ['aljazeera.com'], url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { source: 'The Hindu', topic: 'world', sites: ['thehindu.com'], url: 'https://www.thehindu.com/news/international/feeder/default.rss' },
  { source: 'TechCrunch', topic: 'ai', sites: ['techcrunch.com'], url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { source: 'Mint', topic: 'ai', sites: ['livemint.com'], url: 'https://www.livemint.com/rss/AI' },
  { source: 'CNBC', topic: 'ai', sites: ['cnbc.com'], url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=19854910' },
  { source: 'BBC', topic: 'ai', sites: ['bbc.com', 'bbc.co.uk'], url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { source: 'EE Times', topic: 'chips', sites: ['eetimes.com'], url: 'https://www.eetimes.com/feed/' },
  { source: "Tom's Hardware", topic: 'chips', sites: ['tomshardware.com'], url: 'https://www.tomshardware.com/feeds/all', only: true },
  { source: 'BusinessLine', topic: 'food', sites: ['thehindubusinessline.com'], url: 'https://www.thehindubusinessline.com/economy/agri-business/feeder/default.rss' },
  { source: 'FoodNavigator', topic: 'food', sites: ['foodnavigator.com'], url: 'https://www.foodnavigator.com/arc/outboundfeeds/rss/' },
];

const CHIPS = /\b(semiconductors?|chip(s|maker|makers|making)?|gpus?|foundry|wafers?|tsmc|asml|nvidia|qualcomm|micron|sk hynix|dram|nand|hbm)\b/i;
/** Share tips and quizzes. They are not news, and tips are risky for beginners. */
const NOT_NEWS = /\b(multibaggers?|stocks? to (buy|watch)|buy or sell|(buy|sell|hold)\?|top picks?|target price|horoscope|quiz|wordle|best deals?|gift guide|do you own|stocks? showing|technical levels|stocks? in focus)\b|^buy /i;

export const isTip = (title) => NOT_NEWS.test(title) || /\bbroker[’']?s call\b|\b(price|share) targets?\b|\bupside\b|\b(should|time) (you )?(to )?(buy|sell)\b|\bstocks? recommend|\btechnical (view|outlook|picks?)\b|\b(gainers|losers)\b|\btech query\b|\bgolden cross\b|\bzacks\b|\bbull case\b|\bhow i'd\b|\b(share)?holders (saw|bought|got|need)\b|\bdo you buy\b|\bprediction (for )?today\b|\b200-dma|\bmoving averages?\b|\bfresh breakout\b/i.test(title);

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', euro: '€', pound: '£' };
export const decode = (text) =>
  text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });

/** Only https links to the publisher's own site are allowed, so a bad feed cannot send users elsewhere. */
function safeLink(link, sites) {
  try {
    const url = new URL(link);
    if (url.protocol !== 'https:' || !sites.some((site) => url.hostname === site || url.hostname.endsWith(`.${site}`))) return null;
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|at_)/.test(name)) url.searchParams.delete(name); // follows readers around
    return url.href;
  } catch {
    return null;
  }
}

/** SEBI writes "29 Dec, 2026 +0530" and RBI leaves the time zone out. Null when it is not a date. */
export function timeOf(text, zone = 'GMT') {
  if (!/\b20\d\d\b/.test(text)) return null;
  let date = text.trim().replace(/(\d [A-Za-z]{3}),/, '$1');
  if (/^\d{4}-/.test(date)) return Date.parse(date) || null;
  if (!/\d:\d\d/.test(date)) date = date.replace(/(\d{4})(?!.*\b\d{4}\b(?<![+-]\d{4}))/, '$1 00:00:00');
  if (!/([A-Z]{1,4}|[+-]\d{4})$/.test(date)) date += ` ${zone}`;
  return Date.parse(date) || null;
}

const plain = (html) => decode(decode(html.slice(0, 6000).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' '))).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** The first sentences of the source's own text. Empty when it says nothing more than the title. */
export function summaryOf(html, title) {
  const text = plain(html).replace(/\s*(The post .{0,300}appeared first on .*|Read (more|on|full story)\b.*|Continue reading.*|\[(…|\.\.\.|&hellip;)\].*)$/i, '').trim();
  const words = keyWords(text);
  if (text.length < 40 || [...words].filter((w) => !keyWords(title).has(w)).length < 4) return '';
  if (text.length <= MAX_SUMMARY) return text;
  const part = text.slice(0, MAX_SUMMARY);
  const end = [...part.matchAll(/(?<!\b(?:[A-Z]|Rs|Mr|Ms|Mrs|Dr|No|St|vs|Inc|Ltd|Co))[.!?] /g)].at(-1)?.index ?? 0; // not after "U.S."
  return end > 80 ? part.slice(0, end + 1) : `${part.slice(0, part.lastIndexOf(' ')).replace(/[\s,;:–-]+$/, '')}…`;
}

const LEAD = /^(sensex today\s*\|\s*)?(stock market|share market|ipo listing)\s+live(\s+updates?)?\s*[:|]\s*/i;
const FILLER = /^(experts?|check|details?|watch|here(['’]s| is| are)|what (we know|to know|to expect)|full list|should|is it|buy|key levels|all you|read|know|amount)\b/i;
/** Takes the bait off the end: "Shares jump 4% | Experts bullish; check target" -> "Shares jump 4%". Words are only removed, never added. */
export function clearTitle(title) {
  let text = title.replace(LEAD, '').replace(/:\s*live updates$/i, '').replace(/\bRs\.?\s?(?=\d)/g, '₹').replace(/(\d)\s?cr\b\.?/g, '$1 crore');
  for (let i = 0; i < 4; i++) {
    const cut = [...text.matchAll(/\s*\|\s*|;\s+|\s*[–—]\s*|\s-\s|[:.!]\s+(?=(buy|should|is it|here|what (we|to)|check|details)\b)/gi)].at(-1);
    const tail = cut ? text.slice(cut.index + cut[0].length) : '';
    if (!cut || cut.index < 25 || tail.length > 80 || !(FILLER.test(tail) || tail.endsWith('?'))) break;
    text = text.slice(0, cut.index);
  }
  return text.trim() || title;
}

/** Sport, films and opinions, by the part of the website. */
const OTHER_PARTS = /^https:\/\/[^/]+\/(?:[^/]+\/)?(sports?|entertainment|lifestyle|opinions?|podcasts?|gallery|video|program)\//;

export function parseFeed(xml, { source, sites, official, zone, isDay, keep, skip }, now = Date.now()) {
  const inside = (item, tag) => (item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '').replace(/<!\[CDATA\[|\]\]>/g, '');
  const field = (item, tag) => decode(inside(item, tag)).trim();
  return [...xml.slice(0, MAX_SIZE).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)]
    .map(([, item]) => {
      const title = field(item, 'title').slice(0, 1000).replace(/<[^>]*>/g, '').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const summary = summaryOf(inside(item, 'description'), title);
      return {
        title,
        link: safeLink(field(item, 'link'), sites),
        time: Math.min(timeOf(field(item, 'pubDate') || field(item, 'dc:date'), zone) ?? 0, now) || null, // some sites use a wrong clock
        source,
        ...(summary && { summary }), ...(official && { official }), ...(isDay && { isDay }),
      };
    })
    .filter((n) => n.title && n.link && !OTHER_PARTS.test(n.link))
    .filter((n) => !(keep && !keep.test(`${n.title} ${n.link}`)) && !skip?.test(`${n.title} ${n.link}`));
}

const SMALL_WORDS = new Set('about after again against amid among and are been before but can could for from has have here how into its may more most near new not now off our out over says say than that the their they this today was were what when which who why will with you your year first news live updates'.split(' '));
/** The words that carry the meaning, in a simple form: "Attacks" and "attack" are the same. */
export const keyWords = (title) =>
  new Set(title.toLowerCase().replace(/\bu\.s\.?(?=\W|$)/g, 'usa').match(/[\p{L}\p{N}]{3,}/gu)?.filter((w) => !SMALL_WORDS.has(w)).map((w) => (w.length > 4 ? w.replace(/(ed|es|s)$/, '') : w)) ?? []);
export const shared = (a, b) => [...a].filter((word) => b.has(word)).length;

/** Exact numbers, such as 25.6 or 9,600. Two headlines with the same ones are often the same story. */
const numbersOf = (title) => new Set(title.match(/\d+(?:[.,]\d+)+/g) ?? []);

function isSameStory(a, b) {
  const both = shared(a.words, b.words);
  if (both >= 0.7 * Math.max(a.words.size, b.words.size, 3)) return true;
  if (Math.abs(a.time - b.time) > 36 * 60 * MINUTE) return false;
  const numbers = shared(a.numbers, b.numbers);
  return both >= 3 && ((numbers >= 1 && both >= 0.5 * Math.min(a.words.size, b.words.size)) || both >= 0.75 * Math.min(a.words.size, b.words.size) && both >= 5);
}

/** Joins all feeds: newest first, each story once, each with its topics and the other publishers that have it. */
export function mergeNews(lists, now = Date.now()) {
  const kept = [];
  const byLink = new Map();
  const all = lists.flatMap(({ feed, items }) => items.map((item) => ({ ...item, topic: feed.topic })))
    .filter((item) => item.time && now - item.time < (item.official ? MAX_AGE_OFFICIAL : MAX_AGE))
    .sort((a, b) => b.time - a.time);
  for (const { topic, ...item } of all) {
    const topics = CHIPS.test(item.title) && topic !== 'chips' ? [topic, 'chips'] : [topic];
    const next = { ...item, words: keyWords(item.title), numbers: numbersOf(item.title) };
    const twin = byLink.get(item.link) ?? kept.find((k) => isSameStory(k, next));
    if (twin) {
      twin.topics = [...new Set([...twin.topics, ...topics])];
      if (item.source !== twin.source && !twin.also.some((o) => o.source === item.source)) twin.also.push({ source: item.source, link: item.link });
      continue;
    }
    const story = { ...next, topics, also: [] };
    kept.push(story);
    byLink.set(item.link, story);
  }
  return kept;
}

const saved = new Map(); // feed address -> { items, next }
let running = null;
let stories = [];
let isChanged = false;

async function loadFeed(feed) {
  const old = saved.get(feed.url);
  try {
    const items = parseFeed(await getPage(feed.url, 'application/rss+xml, application/xml, text/xml, */*'), feed);
    if (!items.length) throw new Error('no headlines found');
    const wanted = feed.only ? items.filter((item) => CHIPS.test(item.title)) : items;
    saved.set(feed.url, { items: wanted.slice(0, PER_FEED), next: Date.now() + FRESH_FOR });
  } catch (err) {
    console.error(`❌ News ${feed.source} (${feed.topic}): ${err.message}`);
    saved.set(feed.url, { items: old?.items ?? [], next: Date.now() + RETRY_AFTER });
  }
  isChanged = true;
}

/** All stories, with share tips. Used to find the important ones. */
export async function getStories() {
  const due = FEEDS.filter((feed) => !(saved.get(feed.url)?.next > Date.now()));
  if (due.length && !running) running = Promise.all(due.map(loadFeed)).finally(() => { running = null; });
  if (!stories.length && running) {
    let timer;
    await Promise.race([running, new Promise((resolve) => { timer = setTimeout(resolve, FIRST_WAIT); })]);
    clearTimeout(timer);
  }
  if (isChanged) { // sorting is work, so only when a feed brought something
    isChanged = false;
    stories = mergeNews(FEEDS.map((feed) => ({ feed, items: saved.get(feed.url)?.items ?? [] })));
  }
  return { refreshing: running !== null && saved.size < FEEDS.length, stories };
}

export async function getNews() {
  const { refreshing, stories: list } = await getStories();
  return {
    refreshing,
    items: list.filter((s) => !isTip(s.title)).map(({ title, link, time, source, topics, summary, also, official, isDay }) => ({
      title: clearTitle(title), link, time, source, topics, summary, official, isDay, ...(also.length && { also }),
    })),
  };
}
