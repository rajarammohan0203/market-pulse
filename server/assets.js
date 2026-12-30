// Which asset uses which Yahoo symbol.
import { NIFTY100 } from './nifty100.js';
import { US_LIST, usId } from './us.js';

export const QUOTE_SYMBOLS = {
  // Indian indices
  nifty50: '^NSEI',
  sensex: '^BSESN',
  niftybank: '^NSEBANK',
  niftyit: '^CNXIT',
  nifty100: '^CNX100',
  niftymidcap: 'NIFTY_MIDCAP_100.NS',
  niftysmallcap: '^CNXSC',
  niftypharma: '^CNXPHARMA',
  // Currencies
  'usd-inr': 'USDINR=X',
  'eur-inr': 'EURINR=X',
  'gbp-inr': 'GBPINR=X',
  'jpy-inr': 'JPYINR=X',
  'cny-inr': 'CNYINR=X',
  'aed-inr': 'AEDINR=X',
  'myr-inr': 'MYRINR=X',
  'sgd-inr': 'SGDINR=X',
  'nzd-inr': 'NZDINR=X',
  'aud-inr': 'AUDINR=X',
  'thb-inr': 'THBINR=X',
  // Global indices
  dow: '^DJI',
  sp500: '^GSPC',
  nasdaq: '^IXIC',
  nikkei: '^N225',
  hangseng: '^HSI',
  dax: '^GDAXI',
  ftse: '^FTSE',
  aex: '^AEX',
  iseq: '^ISEQ',
  shanghai: '000001.SS',
  'dow-futures': 'YM=F',
  // More indices, energy and crypto
  'india-vix': '^INDIAVIX',
  brent: 'BZ=F',
  'gold-usd': 'GC=F',
  'silver-usd': 'SI=F',
  'natural-gas': 'NG=F',
  btc: 'BTC-INR',
  eth: 'ETH-INR',
  // The 100 largest Indian companies (NSE)
  ...Object.fromEntries(NIFTY100.map(([symbol]) => [symbol.toLowerCase(), `${symbol}.NS`])),
  // US companies and funds
  ...Object.fromEntries(US_LIST.map(([symbol]) => [usId(symbol), symbol])),
};

/** Same contract and unit as the TradingEconomics page. */
export const FUTURES = { crude: 'CL=F', copper: 'HG=F', platinum: 'PL=F', palladium: 'PA=F' };

/** World price in USD per troy ounce, used only to estimate older Indian prices. */
export const WORLD_METALS = { xau: 'GC=F', xau22k: 'GC=F', xag: 'SI=F' };

/** Real daily history comes from the price page itself. */
export const DAILY_HISTORY = new Set(['petrol', 'diesel']);

/** Yahoo has a live price but no real history for these, so its 52-week range is wrong too. */
export const HIDE_52_WEEK = new Set(['niftymidcap', 'niftysmallcap']);

/** Rupee price = (rupees per dollar) / (this currency per dollar). Yahoo has no rupee history for these. */
export const CROSS_RATES = { 'rub-inr': 'RUB=X', 'krw-inr': 'KRW=X', 'cny-inr': 'CNY=X' };

export const ESTIMATED_52_WEEK = new Set(['xau', 'xau22k', 'xag', 'rub-inr', 'krw-inr']);

export const ASSET_IDS = [
  ...Object.keys(WORLD_METALS), ...Object.keys(FUTURES), 'steel', 'coal', 'diamond', 'petrol', 'diesel',
  ...Object.keys(QUOTE_SYMBOLS), 'rub-inr', 'krw-inr',
];
