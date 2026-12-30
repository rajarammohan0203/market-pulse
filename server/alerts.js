// The few things that are important enough for the bell. Big price falls and the repo rate come from real numbers,
// not from headlines. Headlines are used only for war, trade, central banks and banks in trouble.
import { REPO_CHANGES } from './bonds.js';
import { getEconomy } from './economy.js';
import { round } from './lib.js';
import { getMarketData } from './market.js';
import { clearTitle, getStories, keyWords, shared } from './news.js';
import { NIFTY100 } from './nifty100.js';
import { US_LIST, usId } from './us.js';

const HOUR = 3600_000;
const SHOWN_FOR = 48 * HOUR;
const GAP = 3 * HOUR;             // between two headlines of the same kind, so nobody gets a flood
export const STOCK_FALL = -10;    // %
export const MARKET_FALL = -3;    // %
const MAX_FALLS = 5;

// ── Headlines ───────────────────────────────────────────────

const UNSURE = /\?|\b(may|might|could|would|likely|expect\w*|ahead of|preview|poll|forecasts?|should|if|bets?|hopes?|sees|odds|chances?|how|why|what|explained|opinion|analysis|review|rewind|recap|history|anniversary|from \w+ to|fears?|threat\w*|warns?|plans?|considers?|urges?|calls? for|simulat\w*|film|movie|game)\b/i;
const NOT_WAR = /\b(cyber\w*|heart|shark|dog|bear|ransomware|phishing|panic|hackers?|ai-powered|asthma|price war|trade war|trade truce|shooting|gunman|live)\b/i;
const WAR = /\b(declares? war|invades?|invasion|air ?strikes?|missiles?|attack(s|ed)?|bomb(s|ed|ing)?|shell(s|ed|ing)|ceasefire|truce|nuclear (test|strike))\b/i;
const TRADE = /\b(imposes?|announces?|signs?|raises?|approves?|slaps?|doubles?|scraps?|become law|takes? effect)\b.{0,60}\b(tariffs?|sanctions?|export (curbs?|controls?|bans?|restrictions?))\b|\b(tariffs?|sanctions?|export (curbs?|controls?|bans?))\b.{0,40}\b(imposed|announced|signed|approved|take effect|scrapped|become law)\b/i;
const CENTRAL_BANK = '(?:rbi|reserve bank|mpc|fed|federal reserve|fomc|ecb|european central bank|bank of england|boe|bank of japan|boj)';
const RATES = new RegExp(`\\b${CENTRAL_BANK}\\b.{0,30}\\b(hikes?|raises?|cuts?|lowers?|slashes|holds?|keeps?|leaves|increases?|reduces?)\\b.{0,40}\\b(rates?|repo|bps|basis points)\\b|\\bissues FOMC statement\\b`, 'i');
const TROUBLE = /\b(rbi|sebi|sec|reserve bank)\b.{0,30}\b(bars|bans|supersedes|suspends|cancels)\b|\bfiles? for bankruptcy\b|\bbank (collapses|fails|run)\b|\b(under|imposes?) moratorium\b|\bdefaults on\b/i;
const SMALL_BANK = /co-?operative|sahakar|nagari|certificates? of registration/i;

/** Which kind of important news a headline is, or null. "needsSecond": only when another publisher has the story too. */
export function kindOf(title) {
  if (UNSURE.test(title)) return null;
  if (RATES.test(title)) return { kind: 'rates' };
  if (WAR.test(title) && !NOT_WAR.test(title)) return { kind: 'war', needsSecond: true };
  if (TRADE.test(title)) return { kind: 'trade', needsSecond: true };
  if (TROUBLE.test(title) && !SMALL_BANK.test(title)) return { kind: 'trouble' };
  const fall = fallIn(title);
  return fall !== null && fall >= -STOCK_FALL ? { kind: 'fall' } : null;
}

/** "Cyient DLM shares crash 42% in 3 days" -> 42. Not for profits, or for falls over a long time. */
export function fallIn(title) {
  if (/\b(20\d\d|years?|yrs?|months?|ytd|peak|52-week|all-time|record high)\b/i.test(title)) return null;
  const match = title.match(/\b(?:shares?|stock)\b(.{0,30}?)\b(?:crash|fall|plunge|plummet|tank|slump|drop|sink|tumble|nosedive|dive)(?:s|es|ed)?\b(.{0,15}?)(\d{1,2}(?:\.\d+)?)\s?(?:%|per ?cent)/i);
  return match && !/\b(profit|revenue|sales|income|jump|rise|gain|surge)\w*/i.test(match[1] + match[2]) ? Number(match[3]) : null;
}

/** Chooses the important headlines, oldest first, so the choice stays the same when newer news arrives. */
export function chooseHeadlines(stories, now = Date.now()) {
  const recent = stories.filter((s) => now - s.time < SHOWN_FOR).sort((a, b) => a.time - b.time);
  const important = recent.map((s) => {
    const title = s.title.replace(/\s*(should you|what should|here's|time to) .*\?$/i, '').replace(/;?\s*what went wrong\?.*$/i, '');
    return { ...s, title, words: s.words ?? keyWords(s.title), ...kindOf(title) };
  });
  const chosen = [];
  for (const story of important) {
    if (!story.kind) continue;
    const isTold = chosen.some((c) => c.kind === story.kind && (story.time - c.time < GAP || shared(c.words, story.words) >= 2));
    if (isTold && story.kind !== 'fall') continue;
    if (story.kind === 'fall' && chosen.some((c) => c.kind === 'fall' && shared(c.words, story.words) >= 3)) continue;
    if (story.needsSecond && !recent.some((o) => o.source !== story.source && Math.abs(o.time - story.time) < 24 * HOUR && shared(keyWords(o.title), story.words) >= 3)) continue;
    chosen.push(story);
  }
  return chosen.map(({ kind, title, link, source, time }) => ({ id: `news:${link}`, kind, title: clearTitle(title), link, source, time }));
}

// ── Real numbers ────────────────────────────────────────────

const INDICES = [['nifty50', 'Nifty 50'], ['sp500', 'S&P 500 (US)'], ['nasdaq', 'Nasdaq (US)'], ['nikkei', 'Nikkei (Japan)'], ['hangseng', 'Hang Seng (Hong Kong)']];
const COMPANIES = [
  ...NIFTY100.map(([symbol, name]) => [symbol.toLowerCase(), name]),
  ...US_LIST.filter(([, , sector]) => !sector.startsWith('etf-')).map(([symbol, name]) => [usId(symbol), name]),
];

export function fallsIn(assets, now = Date.now()) {
  const read = (list, limit, kind) => list.flatMap(([id, name]) => {
    const a = assets[id];
    if (!a || a.stale || !(a.changePercent <= limit) || !a.asOf || now - a.asOf > SHOWN_FOR) return [];
    const percent = Math.abs(a.changePercent).toFixed(1);
    return [{
      id: `${kind}:${id}:${new Date(a.asOf).toISOString().slice(0, 10)}`, kind, assetId: id, percent: a.changePercent, time: a.asOf, source: a.source ?? 'Yahoo Finance',
      title: `${name} fell ${percent}% in one day`,
      ...(kind === 'fall' && a.changePercent < -30 ? { note: 'A share split can look like a big fall. Read the news first.' } : {}),
    }];
  }).sort((a, b) => a.percent - b.percent);
  return [...read(INDICES, MARKET_FALL, 'crash'), ...read(COMPANIES, STOCK_FALL, 'fall').slice(0, MAX_FALLS)].map(({ percent, ...alert }) => alert);
}

let newRepo = null; // { rate, time } of a rate that is not in our list yet
export function repoAlert(rate, now = Date.now()) {
  const known = REPO_CHANGES.at(-1)[1];
  if (typeof rate !== 'number' || rate === known) return [];
  if (newRepo?.rate !== rate) newRepo = { rate, time: now };
  if (now - newRepo.time > SHOWN_FOR) return [];
  const step = round(Math.abs(rate - known));
  return [{ id: `repo:${rate}`, kind: 'rates', page: 'bonds', title: `RBI ${rate > known ? 'raised' : 'cut'} the repo rate by ${step.toFixed(2)} to ${rate.toFixed(2)}%`, source: 'RBI', time: newRepo.time }];
}

// ── Answer ──────────────────────────────────────────────────

const KEEP = 15_000;
let answer = { at: 0, promise: null };

async function collect() {
  const [news, market, economy] = await Promise.all([getStories(), getMarketData(), getEconomy()]);
  const alerts = [...repoAlert(economy.india?.repo), ...fallsIn(market.assets), ...chooseHeadlines(news.stories)];
  return { refreshing: news.refreshing || market.refreshing, alerts: alerts.sort((a, b) => b.time - a.time) };
}

export function getAlerts() {
  if (!answer.promise || Date.now() - answer.at > KEEP) {
    const promise = collect();
    answer = { at: Date.now(), promise };
    promise.catch(() => { if (answer.promise === promise) answer.promise = null; });
  }
  return answer.promise;
}
