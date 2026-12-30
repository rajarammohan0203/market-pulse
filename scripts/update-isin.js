// Writes src/data/isin.json: the official 12-letter number (ISIN) of every share, ETF and mutual fund -> our id.
// Needed to read a holdings file of Zerodha or Groww inside the browser. Usage: npm run update:isin
import { writeFile } from 'node:fs/promises';
import { parseNavs } from '../server/lib.js';
import { getPage } from '../server/sources.js';
import { GROWTH_PLANS } from '../server/topfunds.js';

const getText = (url) => getPage(url, '*/*', 60_000);
const NSE = 'https://nsearchives.nseindia.com/content/equities';
const shares = await getText(`${NSE}/EQUITY_L.csv`);
const etfs = await getText(`${NSE}/eq_etfseclist.csv`);
const navs = await getText('https://portal.amfiindia.com/spages/NAVAll.txt');

const stocks = {};
for (const line of `${shares}\n${etfs}`.split(/\r?\n/)) {
  const symbol = line.split(',')[0].trim();
  const isin = /,(IN[A-Z0-9]{9}\d),/.exec(line)?.[1];
  if (isin && /^[A-Z0-9&-]{1,20}$/.test(symbol)) stocks[isin] = symbol;
}
// Only the funds that the app knows: open, Growth, Direct or Regular.
const known = new Set(parseNavs(navs, GROWTH_PLANS).map((f) => String(f.code)));
const funds = {};
for (const line of navs.split(/\r?\n/)) {
  const [code, ...isins] = line.split(';').slice(0, 3).map((p) => p.trim());
  if (known.has(code)) for (const isin of isins) if (/^INF[A-Z0-9]{8}\d$/.test(isin)) funds[isin] = Number(code);
}
if (Object.keys(stocks).length < 2000 || Object.keys(funds).length < 2000) throw new Error('A list is too short. Nothing was changed.');
await writeFile(new URL('../src/data/isin.json', import.meta.url), `${JSON.stringify({ stocks, funds })}\n`);
console.log(`✅ Saved ${Object.keys(stocks).length} shares and ETFs, and ${Object.keys(funds).length} funds`);
