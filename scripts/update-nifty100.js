// Writes server/nifty100.js and server/nse-sectors.js from the official NSE lists. NSE changes them about twice a year.
// Usage: npm run update:nifty100
import { writeFile } from 'node:fs/promises';

const URL_CSV = 'https://nsearchives.nseindia.com/content/indices/ind_nifty100list.csv';
// About 750 companies: large, medium, small and very small.
const URL_ALL = 'https://nsearchives.nseindia.com/content/indices/ind_niftytotalmarket_list.csv';

const SECTOR_OF_INDUSTRY = {
  'Automobile and Auto Components': 'auto',
  'Capital Goods': 'engineering',
  Construction: 'engineering',
  Chemicals: 'chemicals',
  'Construction Materials': 'cement',
  Realty: 'cement',
  'Consumer Durables': 'durables',
  'Consumer Services': 'shopping',
  'Fast Moving Consumer Goods': 'fmcg',
  'Financial Services': 'finance',
  Healthcare: 'pharma',
  'Information Technology': 'it',
  'Metals & Mining': 'metals',
  'Oil Gas & Consumable Fuels': 'oil-gas',
  Power: 'power',
  Services: 'transport',
  Telecommunication: 'telecom',
};
// NSE puts banks together with insurance and loan companies. Beginners look for "Banks".
const BANKS = new Set(['AXISBANK', 'BANKBARODA', 'CANBK', 'HDFCBANK', 'ICICIBANK', 'IDBI', 'INDUSINDBK', 'KOTAKBANK', 'PNB', 'SBIN', 'UNIONBANK', 'YESBANK']);
// NSE calls the truck company of Tata Motors "Capital Goods".
const SECTOR_OF_SYMBOL = { TMCV: 'auto' };
const SHORT_NAMES = {
  ADANIPORTS: 'Adani Ports', APOLLOHOSP: 'Apollo Hospitals', BEL: 'Bharat Electronics', BPCL: 'Bharat Petroleum (BPCL)',
  CGPOWER: 'CG Power', CHOLAFIN: 'Cholamandalam Finance', DMART: 'DMart (Avenue Supermarts)', DRREDDY: "Dr. Reddy's",
  DIVISLAB: "Divi's Laboratories", ETERNAL: 'Eternal (Zomato)', GAIL: 'GAIL', HDFCAMC: 'HDFC AMC', HDFCLIFE: 'HDFC Life', HCLTECH: 'HCL Technologies',
  IOC: 'Indian Oil', IRFC: 'Indian Railway Finance (IRFC)', INDIGO: 'IndiGo (InterGlobe)', JIOFIN: 'Jio Financial', KOTAKBANK: 'Kotak Bank',
  MARUTI: 'Maruti Suzuki', MAZDOCK: 'Mazagon Dock', MOTHERSON: 'Motherson', ONGC: 'ONGC', PFC: 'Power Finance (PFC)', POWERGRID: 'Power Grid',
  SBILIFE: 'SBI Life', SUNPHARMA: 'Sun Pharma', TCS: 'TCS', TITAN: 'Titan', TMPV: 'Tata Motors (cars)', TMCV: 'Tata Motors (trucks)',
  TORNTPHARM: 'Torrent Pharma', TVSMOTOR: 'TVS Motor', TATACONSUM: 'Tata Consumer', TATAPOWER: 'Tata Power',
};
const shorten = (name) => name.replace(/[\s,]+(Co\.\s*)?Ltd\.?$/i, '').trim();

async function getRows(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`NSE answered HTTP ${res.status}`);
  return (await res.text()).trim().split(/\r?\n/).slice(1).map((line) => line.split(','));
}
const [rows, allRows] = await Promise.all([getRows(URL_CSV), getRows(URL_ALL)]);

const stocks = rows.map(([name, industry, symbol]) => {
  const sector = SECTOR_OF_SYMBOL[symbol] ?? (BANKS.has(symbol) ? 'banks' : SECTOR_OF_INDUSTRY[industry]);
  if (!sector) throw new Error(`Unknown industry "${industry}" for ${symbol}. Add it to SECTOR_OF_INDUSTRY.`);
  return [symbol, SHORT_NAMES[symbol] ?? shorten(name), sector];
});
if (stocks.length !== 100 || new Set(stocks.map(([s]) => s)).size !== 100) throw new Error(`Expected 100 companies, got ${stocks.length}. Nothing was changed.`);

const symbolsOf = {};
for (const row of allRows) {
  const [industry, symbol] = row.slice(-4); // counted from the end, so a comma in the name does no harm
  if (!/^[A-Z][A-Za-z &]+$/.test(industry) || !/^[A-Z0-9&-]+$/.test(symbol)) throw new Error(`Strange line "${row}". Nothing was changed.`);
  if (symbol.startsWith('DUMMY')) continue; // NSE puts these in for a few days when a company splits
  (symbolsOf[industry] ??= []).push(symbol);
}
if (allRows.length < 700) throw new Error(`Expected about 750 companies, got ${allRows.length}. Nothing was changed.`);

await writeFile(new URL('../server/nifty100.js', import.meta.url), `// Made by scripts/update-nifty100.js from the official NSE list. Do not edit by hand.
export const NIFTY100_DATE = '${new Date().toISOString().slice(0, 10)}';

/** [NSE symbol, name, sector] */
export const NIFTY100 = [
${stocks.map((s) => `  ${JSON.stringify(s)},`).join('\n')}
];
`);
await writeFile(new URL('../server/nse-sectors.js', import.meta.url), `// Made by scripts/update-nifty100.js from the official NSE list (Nifty Total Market). Do not edit by hand.
const SYMBOLS = {
${Object.keys(symbolsOf).sort().map((name) => `  ${JSON.stringify(name)}: ${JSON.stringify(symbolsOf[name].sort().join(' '))},`).join('\n')}
};

/** NSE symbol -> the sector NSE gives it, such as "Consumer Durables". */
export const NSE_SECTORS = new Map(Object.entries(SYMBOLS).flatMap(([sector, symbols]) => symbols.split(' ').map((symbol) => [symbol, sector])));
`);
console.log(`✅ Saved ${stocks.length} companies, and the sector of ${allRows.length}`);
