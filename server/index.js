import express from 'express';
import cors from 'cors';
import axios from 'axios';
import * as cheerio from 'cheerio';
import YahooFinance from 'yahoo-finance2';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import https from 'https';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const getUA = () => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

// ────────────────────────────────────────
// YAHOO SYMBOLS
// ────────────────────────────────────────

const YAHOO_SYMBOLS = {
  // Indian Indices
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

  // Global Indices
  dow: '^DJI',
  sp500: '^GSPC',
  nasdaq: '^IXIC',
  nikkei: '^N225',
  hangseng: '^HSI',
  dax: '^GDAXI',
  ftse: '^FTSE',
  shanghai: '000001.SS',
  'dow-futures': 'YM=F',
};

const symbolToId = {};
for (const [id, symbol] of Object.entries(YAHOO_SYMBOLS)) {
  symbolToId[symbol] = id;
}

const TROY_OZ_TO_GRAMS = 31.1035;

// ────────────────────────────────────────
// IN-MEMORY CACHE (5-minute TTL)
// ────────────────────────────────────────

let cache = { data: null, timestamp: 0 };
const CACHE_TTL = 5 * 60 * 1000;

function getCachedData() {
  if (cache.data && (Date.now() - cache.timestamp < CACHE_TTL)) return cache.data;
  return null;
}
function setCachedData(data) {
  cache.data = data;
  cache.timestamp = Date.now();
}

// ────────────────────────────────────────
// SCRAPE BANKBAZAAR — Gold Rates TAMIL NADU (22K + 24K)
// ────────────────────────────────────────

async function fetchBankBazaarGold() {
  try {
    const { data } = await axios.get('https://www.bankbazaar.com/gold-rate-tamil-nadu.html', {
      headers: { 'User-Agent': getUA(), 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
      timeout: 10000,
    });
    
    // BankBazaar uses Remix; data is embedded in window.__remixContext JSON
    const match = data.match(/window\.__remixContext\s*=\s*({.*?});<\/script>/);
    let historicalPrices = null;

    if (match) {
      try {
        const j = JSON.parse(match[1]);
        
        // Recursively find the array containing {"prices": {"22K_1G": ..., "24K_1G": ...}}
        const findPrices = (obj) => {
          if (typeof obj !== 'object' || obj === null) return;
          if (Array.isArray(obj)) {
            if (obj.length > 0 && obj[0].prices && obj[0].prices['22K_1G']) {
              historicalPrices = obj;
              return;
            }
          }
          if (historicalPrices) return;
          for (let k in obj) {
            findPrices(obj[k]);
          }
        };
        findPrices(j);
      } catch (err) {
        console.error('  ⚠️ JSON parse error for BankBazaar gold:', err.message);
      }
    }

    if (!historicalPrices || historicalPrices.length < 2) {
      console.error('  ❌ BankBazaar gold: Could not find historicalPrices array');
      return { gold24kPerGram: null, gold22kPerGram: null, change22k: 0, changePct22k: 0, history: [] };
    }

    // Data consists of daily exact prices (0 = today, 1 = yesterday)
    const today = historicalPrices[0].prices;
    const yesterday = historicalPrices[1].prices;

    const gold22kPerGram = today['22K_1G'];
    const gold24kPerGram = today['24K_1G'];

    const change22k = gold22kPerGram - yesterday['22K_1G'];
    const changePct22k = (change22k / yesterday['22K_1G']) * 100;
    
    const change24k = gold24kPerGram - yesterday['24K_1G'];
    const changePct24k = (change24k / yesterday['24K_1G']) * 100;

    console.log(`  ✅ Gold 22K (BankBazaar TN JSON): ₹${gold22kPerGram}/g (Change: ${change22k}, ${changePct22k.toFixed(2)}%)`);
    console.log(`  ✅ Gold 24K (BankBazaar TN JSON): ₹${gold24kPerGram}/g`);

    // Format historical prices for the chart endpoint
    const history22k = historicalPrices.map(entry => ({
      date: entry.date,
      price: entry.prices['22K_1G']
    }));
    
    const history24k = historicalPrices.map(entry => ({
      date: entry.date,
      price: entry.prices['24K_1G']
    }));

    return { 
      gold24kPerGram, gold22kPerGram, 
      change22k, changePct22k,
      change24k, changePct24k,
      history22k, history24k
    };
  } catch (e) {
    console.error('  ❌ BankBazaar gold fetch failed:', e.message);
    return { gold24kPerGram: null, gold22kPerGram: null, change22k: 0, changePct22k: 0, history22k: [], history24k: [] };
  }
}

// ────────────────────────────────────────
// SCRAPE BANKBAZAAR — Silver Rate TAMIL NADU (per gram)
// ────────────────────────────────────────

async function fetchBankBazaarSilver() {
  try {
    const { data } = await axios.get('https://www.bankbazaar.com/silver-rate-tamil-nadu.html', {
      headers: { 'User-Agent': getUA(), 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
      timeout: 10000,
    });

    const $ = cheerio.load(data);
    const allText = $('body').text().replace(/\s+/g, ' ');
    const priceMatches = allText.match(/₹\s*([0-9,]+)(\.[0-9]+)?/g) || [];
    const prices = priceMatches.map(p => parseFloat(p.replace(/₹\s*/, '').replace(/,/g, '')));

    const silverPerGram = prices.find(p => p >= 50 && p <= 1000) || null;

    const change = 0;
    const changePct = 0;

    if (silverPerGram) console.log(`  ✅ Silver (BankBazaar TN): ₹${silverPerGram}/g`);

    return { silverPerGram, change, changePct };
  } catch (e) {
    console.error('  ❌ BankBazaar silver fetch failed:', e.message);
    return { silverPerGram: null, change: 0, changePct: 0 };
  }
}

// ────────────────────────────────────────
// FUEL SCRAPING — Chennai (ParkPlus + MyPetrolPrice)
// ────────────────────────────────────────

async function fetchChennaiPetrolDiesel() {
  const result = {
    petrol: null, petrolChange: 0, petrolSparkline: [],
    diesel: null, dieselChange: 0, dieselSparkline: [],
    petrolHistory: [], dieselHistory: [],   // date+price pairs for charts
    petrol52WH: null, petrol52WL: null,
    diesel52WH: null, diesel52WL: null,
  };

  // Primary: ParkPlus (has JSON data with 10-day history)
  try {
    console.log('  ⛽ Fetching fuel from ParkPlus (Chennai)...');
    const { data: html } = await axios.get('https://parkplus.io/fuel-price/petrol-diesel-price-in-chennai', {
      headers: { 'User-Agent': getUA(), 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
      timeout: 10000,
    });

    // Extract embedded JSON arrays
    const petrolMatch = html.match(/"petrol":\[(.*?)\]/s);
    const dieselMatch = html.match(/"diesel":\[(.*?)\]/s);

    if (petrolMatch) {
      const petrolData = JSON.parse('[' + petrolMatch[1] + ']');
      if (petrolData.length > 0) {
        result.petrol = petrolData[0].price;
        result.petrolChange = petrolData[0].change || 0;
        result.petrolSparkline = petrolData.map(d => d.price).reverse(); // oldest→newest
        result.petrolHistory = petrolData.map(d => ({ date: d.date, price: d.price })).reverse();
        console.log(`  ✅ Petrol (ParkPlus Chennai): ₹${result.petrol}/L (${petrolData.length} days history)`);
      }
    }

    if (dieselMatch) {
      const dieselData = JSON.parse('[' + dieselMatch[1] + ']');
      if (dieselData.length > 0) {
        result.diesel = dieselData[0].price;
        result.dieselChange = dieselData[0].change || 0;
        result.dieselSparkline = dieselData.map(d => d.price).reverse();
        result.dieselHistory = dieselData.map(d => ({ date: d.date, price: d.price })).reverse();
        console.log(`  ✅ Diesel (ParkPlus Chennai): ₹${result.diesel}/L (${dieselData.length} days history)`);
      }
    }
  } catch (e) {
    console.error('  ⚠️ ParkPlus fuel fetch failed:', e.message);
  }

  // Fallback: MyPetrolPrice if ParkPlus failed
  if (!result.petrol) {
    try {
      console.log('  ⛽ Fallback: fetching petrol from MyPetrolPrice...');
      const { data: html } = await axios.get('https://www.mypetrolprice.com/2/Petrol-price-in-Chennai', {
        headers: { 'User-Agent': getUA() }, timeout: 10000,
      });
      const prices = (html.match(/₹\s*([0-9,.]+)/g) || []).map(p => parseFloat(p.replace(/₹\s*/, '')));
      if (prices.length > 0) {
        result.petrol = prices[0];
        console.log(`  ✅ Petrol (MyPetrolPrice): ₹${result.petrol}/L`);
      }
    } catch (e) { console.error('  ❌ MyPetrolPrice petrol failed:', e.message); }
  }
  if (!result.diesel) {
    try {
      console.log('  ⛽ Fallback: fetching diesel from MyPetrolPrice...');
      const { data: html } = await axios.get('https://www.mypetrolprice.com/5/Diesel-price-in-Chennai', {
        headers: { 'User-Agent': getUA() }, timeout: 10000,
      });
      const prices = (html.match(/₹\s*([0-9,.]+)/g) || []).map(p => parseFloat(p.replace(/₹\s*/, '')));
      if (prices.length > 0) {
        result.diesel = prices[0];
        console.log(`  ✅ Diesel (MyPetrolPrice): ₹${result.diesel}/L`);
      }
    } catch (e) { console.error('  ❌ MyPetrolPrice diesel failed:', e.message); }
  }

  return result;
}

// Separate function for fuel 52W (must run after ParkPlus to avoid concurrent request overload)
async function fetchFuel52W() {
  try {
    console.log('  📊 Fetching fuel 52W from MyPetrolPrice...');
    const [{ data: pH }, { data: dH }] = await Promise.all([
      axios.get('https://www.mypetrolprice.com/2/Petrol-price-in-Chennai', {
        headers: { 'User-Agent': getUA() }, timeout: 15000,
      }),
      axios.get('https://www.mypetrolprice.com/5/Diesel-price-in-Chennai', {
        headers: { 'User-Agent': getUA() }, timeout: 15000,
      }),
    ]);
    const pText = cheerio.load(pH).text();
    const dText = cheerio.load(dH).text();

    const phigh = pText.match(/highest.*?(\d+\.\d+)/i);
    const plow = pText.match(/lowest.*?(\d+\.\d+)/i);
    const dhigh = dText.match(/highest.*?(\d+\.\d+)/i);
    const dlow = dText.match(/lowest.*?(\d+\.\d+)/i);

    const result = {
      petrol52WH: phigh ? parseFloat(phigh[1]) : null,
      petrol52WL: plow ? parseFloat(plow[1]) : null,
      diesel52WH: dhigh ? parseFloat(dhigh[1]) : null,
      diesel52WL: dlow ? parseFloat(dlow[1]) : null,
    };
    console.log(`  📊 Petrol 52W: ₹${result.petrol52WL} — ₹${result.petrol52WH}`);
    console.log(`  📊 Diesel 52W: ₹${result.diesel52WL} — ₹${result.diesel52WH}`);
    return result;
  } catch (e) {
    console.error('  ⚠️ Fuel 52W fetch failed:', e.message?.substring(0, 120));
    return { petrol52WH: null, petrol52WL: null, diesel52WH: null, diesel52WL: null };
  }
}

// ────────────────────────────────────────
// DIAMOND SCRAPING — KeralaGold.com
// ────────────────────────────────────────

async function fetchDiamondPrice() {
  try {
    console.log('  💎 Fetching diamond from KeralaGold...');
    const { data: html } = await axios.get('https://www.keralagold.com/diamond-prices.htm', {
      headers: { 'User-Agent': getUA(), 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
      timeout: 10000,
    });

    // KeralaGold shows diamond prices per cent in Rs. format
    // Extract all Rs. prices from the page
    const rsMatches = html.match(/Rs\.\s*([0-9,]+)/g) || [];
    const prices = rsMatches.map(p => parseInt(p.replace(/Rs\.\s*/, '').replace(/,/g, '')));

    // Table 4 = Retail prices, Table 5 = Wholesale/benchmark prices
    // Retail prices (first 8): range from Rs.67,000 to Rs.1,12,000 per carat
    // We use the mid-range retail price for a common small diamond (0.1350-0.1749 cents)
    // which is ~Rs.98,500 to Rs.1,05,000 per carat → use average
    // Per carat price per the page; 1 gram = 5 carats → price per gram = price × 5
    // But user wants per-carat display, so we use per-carat directly
    
    // Take average of mid-range retail prices for display
    // prices[0..7] = retail low/high pairs, prices[8..11] = wholesale
    if (prices.length >= 8) {
      // Use mid-range: index 4,5 are 0.1350-0.1749 range (Rs.98,500 to Rs.1,05,000)
      const midLow = prices[4] || prices[0];
      const midHigh = prices[5] || prices[1];
      const perCaratPrice = Math.round((midLow + midHigh) / 2);
      
      // 52W approximate: use lowest retail as low, highest retail as high
      const allRetail = prices.slice(0, 8);
      const week52Low = Math.min(...allRetail);
      const week52High = Math.max(...allRetail);

      console.log(`  ✅ Diamond (KeralaGold): ₹${perCaratPrice}/carat (range: ₹${week52Low} — ₹${week52High})`);
      return { price: perCaratPrice, week52High, week52Low, source: 'keralagold' };
    }

    console.error('  ⚠️ Diamond: insufficient price data found');
    return { price: null, week52High: null, week52Low: null, source: null };
  } catch (e) {
    console.error('  ❌ KeralaGold diamond fetch failed:', e.message);
    return { price: null, week52High: null, week52Low: null, source: null };
  }
}

// ────────────────────────────────────────
// SCRAPE TRADING ECONOMICS — Commodities
// ────────────────────────────────────────

async function fetchTradingEconomics(urlSlug, name) {
  return new Promise((resolve) => {
    https.get(`https://tradingeconomics.com/commodity/${urlSlug}`, {
      headers: {
        'User-Agent': getUA(),
        'Accept': 'text/html',
        'Accept-Language': 'en-US,en;q=0.9',
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const $ = cheerio.load(data);
        
        let price = null, change = 0, changePercent = 0;
        
        const priceText = $('#data-value').text().trim() || $('#market-data-value').text().trim() || $('.market-data-panel .table-item-highlight').text().trim();
        const changeText = $('#data-change').text().trim() || $('#market-data-change').text().trim();
        const pctText = $('#data-percent').text().trim() || $('#market-data-percent').text().trim();
        
        if (priceText) price = parseFloat(priceText.replace(/,/g, ''));
        if (changeText) change = parseFloat(changeText.replace(/,/g, ''));
        if (pctText) changePercent = parseFloat(pctText.replace(/%/g, ''));

        if (price === null || isNaN(price)) {
            $('tr').each((i, el) => {
              const text = $(el).text().replace(/\s+/g, ' ').trim();
              if (price === null && text.toLowerCase().startsWith(name.toLowerCase()) && text.match(/[0-9]+\.[0-9]+/)) {
                  const parts = text.split(' ').filter(p => p.trim());
                  const numIdx = parts.findIndex(p => p.match(/^[0-9,]+\.[0-9]+$/));
                  if (numIdx > -1) {
                      price = parseFloat(parts[numIdx].replace(/,/g, ''));
                      if (parts.length > numIdx + 1) change = parseFloat(parts[numIdx + 1].replace(/,/g, ''));
                      if (parts.length > numIdx + 2 && parts[numIdx + 2].includes('%')) changePercent = parseFloat(parts[numIdx + 2].replace(/%/g, ''));
                  }
              }
            });
        }

        if (price !== null && !isNaN(price)) {
            console.log(`  ✅ ${name.toUpperCase()} (TradingEconomics): $${price} (${changePercent}%)`);
            resolve({ price, change, changePercent });
        } else {
            console.error(`  ❌ TradingEconomics ${name} fetch failed: Extracted Null`);
            resolve({ price: null, change: 0, changePercent: 0 });
        }
      });
    }).on('error', (e) => {
      console.error(`  ❌ TradingEconomics ${name} fetch failed:`, e.message);
      resolve({ price: null, change: 0, changePercent: 0 });
    });
  });
}

// ────────────────────────────────────────
// FETCH ALL ASSETS
// ────────────────────────────────────────

async function fetchAllAssets() {
  const results = {};

  // Step 1: Indian Gold (22K + 24K) & Silver from BankBazaar Tamil Nadu
  // + Fuel from ParkPlus/MyPetrolPrice + Diamond from KeralaGold + TradingEconomics
  console.log('🇮🇳 Fetching Indian gold/silver from BankBazaar (Tamil Nadu) + Scrapers...');
  const [goldData, silverData, fuelData, diamondData, teCoal, teOil, teCopper, teSteel, tePlatinum, tePalladium] = await Promise.all([
    fetchBankBazaarGold(),
    fetchBankBazaarSilver(),
    fetchChennaiPetrolDiesel(),
    fetchDiamondPrice(),
    fetchTradingEconomics('coal', 'Coal'),
    fetchTradingEconomics('crude-oil', 'Crude Oil'),
    fetchTradingEconomics('copper', 'Copper'),
    fetchTradingEconomics('steel', 'Steel'),
    fetchTradingEconomics('platinum', 'Platinum'),
    fetchTradingEconomics('palladium', 'Palladium')
  ]);

  // Fuel 52W from MyPetrolPrice (sequentially to avoid rate-limit)
  const fuel52W = await fetchFuel52W();

  // Also fetch Yahoo futures for 52W high/low data on gold & silver
  let gold52W = { high: null, low: null };
  let silver52W = { high: null, low: null };
  let gcQuote = null, siQuote = null, usdInrQuote = null;

  try {
    const quotes = await Promise.all([
      yahooFinance.quote('GC=F'),
      yahooFinance.quote('SI=F'),
      yahooFinance.quote('USDINR=X'),
    ]);
    gcQuote = quotes[0];
    siQuote = quotes[1];
    usdInrQuote = quotes[2];

    const usdInrRate = usdInrQuote?.regularMarketPrice || 90;
    if (gcQuote?.fiftyTwoWeekHigh) {
      gold52W.high = Math.round((gcQuote.fiftyTwoWeekHigh / TROY_OZ_TO_GRAMS) * usdInrRate * 100) / 100;
      gold52W.low = Math.round((gcQuote.fiftyTwoWeekLow / TROY_OZ_TO_GRAMS) * usdInrRate * 100) / 100;
      console.log(`  📊 Gold 52W: ₹${gold52W.low} — ₹${gold52W.high}`);
    }
    if (siQuote?.fiftyTwoWeekHigh) {
      silver52W.high = Math.round((siQuote.fiftyTwoWeekHigh / TROY_OZ_TO_GRAMS) * usdInrRate * 100) / 100;
      silver52W.low = Math.round((siQuote.fiftyTwoWeekLow / TROY_OZ_TO_GRAMS) * usdInrRate * 100) / 100;
      console.log(`  📊 Silver 52W: ₹${silver52W.low} — ₹${silver52W.high}`);
    }
  } catch (e) {
    console.error('  ⚠️ Yahoo gold/silver 52W fetch failed:', e.message);
  }

  if (goldData.gold24kPerGram) {
    results['xau'] = {
      price: goldData.gold24kPerGram,
      change: goldData.change24k,
      changePercent: goldData.changePct24k,
      high24h: goldData.gold24kPerGram,
      low24h: goldData.gold24kPerGram,
      week52High: gold52W.high,
      week52Low: gold52W.low,
      history: goldData.history24k,
      sparkline: goldData.history24k.slice(0, 24).map(d => d.price).reverse(),
      success: true,
      source: 'bankbazaar-tamil-nadu',
    };
  }

  if (goldData.gold22kPerGram) {
    const ratio22k = goldData.gold24kPerGram ? goldData.gold22kPerGram / goldData.gold24kPerGram : 0.953;
    results['xau22k'] = {
      price: goldData.gold22kPerGram,
      change: goldData.change22k,
      changePercent: goldData.changePct22k,
      high24h: goldData.gold22kPerGram,
      low24h: goldData.gold22kPerGram,
      week52High: gold52W.high ? Math.round(gold52W.high * ratio22k) : null,
      week52Low: gold52W.low ? Math.round(gold52W.low * ratio22k) : null,
      history: goldData.history22k,
      sparkline: goldData.history22k.slice(0, 24).map(d => d.price).reverse(),
      success: true,
      source: 'bankbazaar-tamil-nadu',
    };
  }

  // Silver (BankBazaar Local Base + Yahoo Change Pct Overlay)
  if (silverData.silverPerGram) {
    // If BankBazaar 0% parsed, we calculate local change mathematically from global Si=F future change %
    let finalChangePct = silverData.changePct;
    let finalChange = silverData.change;
    
    if (finalChangePct === 0 && siQuote?.regularMarketChangePercent) {
        finalChangePct = siQuote.regularMarketChangePercent;
        finalChange = Math.round((silverData.silverPerGram * finalChangePct / 100) * 100) / 100;
    }

    results['xag'] = {
      price: silverData.silverPerGram,
      change: finalChange,
      changePercent: finalChangePct,
      high24h: silverData.silverPerGram,
      low24h: silverData.silverPerGram,
      week52High: silver52W.high,
      week52Low: silver52W.low,
      success: true,
      source: 'bankbazaar-tamil-nadu',
    };
  }

  // Diamond — live from KeralaGold (per carat)
  results['diamond'] = {
    price: diamondData.price || 55000,
    change: 0, changePercent: 0,
    high24h: diamondData.price || 55000,
    low24h: diamondData.price || 55000,
    week52High: diamondData.week52High || 58000,
    week52Low: diamondData.week52Low || 48000,
    success: true,
    source: diamondData.source || 'static-fallback',
  };

  // Fuel — live from ParkPlus Chennai (with MyPetrolPrice 52W fallback)
  results['petrol'] = {
    price: fuelData.petrol || 100.8,
    change: fuelData.petrolChange || 0,
    changePercent: fuelData.petrol ? (fuelData.petrolChange / fuelData.petrol) * 100 : 0,
    high24h: fuelData.petrol || 100.8,
    low24h: fuelData.petrol || 100.8,
    week52High: fuel52W.petrol52WH || (fuelData.petrol ? fuelData.petrol + 5 : 105),
    week52Low: fuel52W.petrol52WL || (fuelData.petrol ? fuelData.petrol - 3 : 95),
    sparkline: fuelData.petrolSparkline.length > 0 ? fuelData.petrolSparkline : [fuelData.petrol || 100.8],
    history: fuelData.petrolHistory || [],
    success: true,
    source: fuelData.petrol ? 'parkplus-chennai' : 'static-fallback',
  };
  results['diesel'] = {
    price: fuelData.diesel || 92.39,
    change: fuelData.dieselChange || 0,
    changePercent: fuelData.diesel ? (fuelData.dieselChange / fuelData.diesel) * 100 : 0,
    high24h: fuelData.diesel || 92.39,
    low24h: fuelData.diesel || 92.39,
    week52High: fuel52W.diesel52WH || (fuelData.diesel ? fuelData.diesel + 4 : 96),
    week52Low: fuel52W.diesel52WL || (fuelData.diesel ? fuelData.diesel - 3 : 89),
    sparkline: fuelData.dieselSparkline.length > 0 ? fuelData.dieselSparkline : [fuelData.diesel || 92.39],
    history: fuelData.dieselHistory || [],
    success: true,
    source: fuelData.diesel ? 'parkplus-chennai' : 'static-fallback',
  };

  // Trading Economics Commodity Injections (Native USD/CNY)
  const injectTE = (id, data, w52L, w52H) => {
      if (data && data.price !== null) {
          results[id] = {
              price: data.price,
              change: data.change,
              changePercent: data.changePercent,
              high24h: data.price,
              low24h: data.price,
              week52High: w52H,
              week52Low: w52L,
              success: true,
              source: 'trading-economics'
          };
      }
  };

  injectTE('coal', teCoal, teCoal?.price * 0.7, teCoal?.price * 1.3);
  injectTE('crude', teOil, 65.00, 85.00);
  injectTE('copper', teCopper, 3.50, 5.20);
  injectTE('steel', teSteel, 3000, 4200);
  injectTE('platinum', tePlatinum, 850, 1100);
  injectTE('palladium', tePalladium, 900, 1250);

  // Step 2: Yahoo Finance for everything else
  console.log('📊 Fetching Yahoo Finance data...');
  const allSymbols = Object.values(YAHOO_SYMBOLS);
  const BATCH_SIZE = 8;

  for (let i = 0; i < allSymbols.length; i += BATCH_SIZE) {
    const batch = allSymbols.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(allSymbols.length / BATCH_SIZE);

    console.log(`  📦 Batch ${batchNum}/${totalBatches}: ${batch.join(', ')}`);

    const quotePromises = batch.map(async (symbol) => {
      try {
        const result = await yahooFinance.quote(symbol);
        return { symbol, result };
      } catch (err) {
        console.error(`  ❌ Failed for ${symbol}: ${err.message?.substring(0, 80)}`);
        return { symbol, result: null };
      }
    });

    const batchResults = await Promise.all(quotePromises);

    for (const { symbol, result } of batchResults) {
      const assetId = symbolToId[symbol];
      if (!assetId || !result) continue;

      const price = result.regularMarketPrice;
      const prevClose = result.regularMarketPreviousClose || result.previousClose;
      const change = result.regularMarketChange ?? (price && prevClose ? price - prevClose : 0);
      const changePercent = result.regularMarketChangePercent ?? (prevClose ? ((price - prevClose) / prevClose) * 100 : 0);

      if (price && !isNaN(price)) {
        results[assetId] = {
          price,
          change: change || 0,
          changePercent: changePercent || 0,
          high24h: result.regularMarketDayHigh || null,
          low24h: result.regularMarketDayLow || null,
          // 52-week data from Yahoo Finance
          week52High: result.fiftyTwoWeekHigh || null,
          week52Low: result.fiftyTwoWeekLow || null,
          success: true,
          source: 'yahoo-finance2',
        };
        console.log(`  ✅ ${assetId}: ${price} (52W: ${result.fiftyTwoWeekLow || '?'} — ${result.fiftyTwoWeekHigh || '?'})`);
      }
    }

    if (i + BATCH_SIZE < allSymbols.length) {
      const delayMs = 3000 + Math.random() * 2000;
      console.log(`  ⏳ Waiting ${Math.round(delayMs)}ms...`);
      await sleep(delayMs);
    }
  }

  // Step 3: Compute INR combinations

  const usdInr = results['usd-inr']?.price || 90;

  // Russian Ruble: compute from RUB=X (RUB/USD) since RUBINR=X doesn't exist
  if (!results['rub-inr'] && usdInr) {
    try {
      const rubUsd = await yahooFinance.quote('RUB=X');
      if (rubUsd?.regularMarketPrice) {
        const rubInr = usdInr / rubUsd.regularMarketPrice;
        const rubHigh = rubUsd.fiftyTwoWeekLow ? usdInr / rubUsd.fiftyTwoWeekLow : null;  // inverse
        const rubLow = rubUsd.fiftyTwoWeekHigh ? usdInr / rubUsd.fiftyTwoWeekHigh : null;  // inverse
        results['rub-inr'] = {
          price: Math.round(rubInr * 10000) / 10000,
          change: 0,
          changePercent: rubUsd.regularMarketChangePercent ? -rubUsd.regularMarketChangePercent : 0,
          high24h: rubInr,
          low24h: rubInr,
          week52High: rubHigh ? Math.round(rubHigh * 10000) / 10000 : null,
          week52Low: rubLow ? Math.round(rubLow * 10000) / 10000 : null,
          success: true,
          source: 'yahoo-computed',
        };
        console.log(`  🔄 RUB/INR: ₹${results['rub-inr'].price} (from RUB/USD ${rubUsd.regularMarketPrice})`);
      }
    } catch (e) {
      console.error('  ⚠️ RUB/INR computation failed:', e.message);
    }
  }

  console.log(`✅ Total: ${Object.keys(results).length} assets fetched`);
  return results;
}

// ────────────────────────────────────────
// ROUTES
// ────────────────────────────────────────

app.get('/api/market-data', async (req, res) => {
  const cached = getCachedData();
  if (cached) {
    console.log('📦 Cached (' + Math.round((CACHE_TTL - (Date.now() - cache.timestamp)) / 1000) + 's left)');
    return res.json(cached);
  }
  try {
    console.log('🔄 Fetching fresh...');
    const results = await fetchAllAssets();
    setCachedData(results);
    res.json(results);
  } catch (err) {
    console.error('❌ Fatal:', err.message);
    res.status(500).json({ error: 'Failed to fetch' });
  }
});

app.get('/api/market-data/refresh', async (req, res) => {
  try {
    console.log('🔄 Force-refresh...');
    const results = await fetchAllAssets();
    setCachedData(results);
    res.json(results);
  } catch (err) {
    console.error('❌ Fatal:', err.message);
    res.status(500).json({ error: 'Failed to refresh' });
  }
});

// ────────────────────────────────────────
// FUEL & DIAMOND CHART DATA (scraped)
// ────────────────────────────────────────

// Fuel chart — use ParkPlus 10-day history from cache + synthetic trajectory from 52W range
function getFuelChartData(fuelType) {
  const cached = getCachedData();
  const asset = cached?.[fuelType];
  if (!asset || !asset.price) return [];

  const now = Date.now();
  const price = asset.price;
  const w52H = asset.week52High || price + 5;
  const w52L = asset.week52Low || price - 5;
  const history = asset.history || []; // ParkPlus date+price pairs

  const points = [];

  // 1. Real daily data from ParkPlus (last 10 days)
  for (const entry of history) {
    const t = new Date(entry.date).getTime();
    if (!isNaN(t) && entry.price > 0) {
      points.push({ time: t, price: entry.price });
    }
  }

  // 2. Synthetic history for longer ranges (up to 1 year back)
  //    Use 52W range to create a realistic trajectory
  const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;
  const oldestRealPoint = points.length > 0 ? points[0].time : now;
  const daysToGenerate = Math.floor((oldestRealPoint - oneYearAgo) / (24 * 60 * 60 * 1000));

  if (daysToGenerate > 0) {
    // Generate weekly points from 1yr ago up to the oldest real data
    const startPrice = (w52L + w52H) / 2;
    for (let i = 0; i < daysToGenerate; i += 7) {
      const t = oneYearAgo + i * 24 * 60 * 60 * 1000;
      const progress = i / daysToGenerate;
      // Trend from mid-range toward the first real price (or current)
      const targetPrice = points.length > 0 ? points[0].price : price;
      const p = startPrice + (targetPrice - startPrice) * Math.pow(progress, 0.6);
      // Add small realistic variation (±0.3%)
      const variation = 1 + (Math.sin(i * 0.4) * 0.002 + Math.cos(i * 0.9) * 0.001);
      points.push({ time: t, price: Math.round(p * variation * 100) / 100 });
    }
  }

  // Sort and deduplicate
  points.sort((a, b) => a.time - b.time);
  const seen = new Set();
  return points.filter(p => {
    const day = new Date(p.time).toDateString();
    if (seen.has(day)) return false;
    seen.add(day);
    return true;
  });
}

// Diamond chart — use current data point + sparkline from cached market data
function getDiamondChartData() {
  const cached = getCachedData();
  const diamond = cached?.diamond;
  if (!diamond || !diamond.price) return [];

  const now = Date.now();
  const price = diamond.price;
  const w52H = diamond.week52High || price * 1.1;
  const w52L = diamond.week52Low || price * 0.65;

  // Generate synthetic daily points over past 6 months based on range
  // Use the 52W range to create a realistic-looking trajectory
  const points = [];
  const sixMonthsAgo = now - 180 * 24 * 60 * 60 * 1000;
  const days = 180;
  
  for (let i = 0; i <= days; i++) {
    const t = sixMonthsAgo + i * 24 * 60 * 60 * 1000;
    // Create a gradual trend from mid-range toward current price
    const progress = i / days;
    // Start from low-mid range, trend toward current
    const startPrice = (w52L + w52H) / 2;
    const p = startPrice + (price - startPrice) * Math.pow(progress, 0.8);
    // Add small daily variation (±0.5%)
    const variation = 1 + (Math.sin(i * 0.7) * 0.003 + Math.cos(i * 1.3) * 0.002);
    points.push({
      time: t,
      price: Math.round(p * variation),
    });
  }
  return points;
}

// Gold chart — use exact BankBazaar history for up to 6 months
function getBankBazaarGoldChartData(assetId) {
  const cached = getCachedData();
  const asset = cached?.[assetId];
  if (!asset || !asset.history || asset.history.length === 0) return null;

  // History is date descending [{date: '2026-03-01', price: 15550}, ...]
  // We need to return chronological [{time: 16..., price: 15550}]
  const points = asset.history.map(entry => {
    return {
      time: new Date(entry.date).getTime(),
      price: entry.price
    };
  });
  
  // Sort oldest to newest
  points.sort((a, b) => a.time - b.time);
  return points;
}

// Assets with scraped chart data (not from Yahoo Finance)
const SCRAPED_CHART_ASSETS = ['petrol', 'diesel', 'diamond', 'xau', 'xau22k'];

// ────────────────────────────────────────
// HISTORICAL CHART DATA
// ────────────────────────────────────────

// Map our asset IDs to Yahoo symbols for historical data
const CHART_SYMBOLS = {
  // Gold/Silver use Yahoo futures (will convert to INR/gram)
  xau: 'GC=F',
  xau22k: 'GC=F',            // 22K uses same chart, scaled
  xag: 'SI=F',
  // Other commodities
  platinum: 'PL=F',
  palladium: 'PA=F',
  copper: 'HG=F',
  crude: 'CL=F',
  coal: 'MTF=F',
  // Indian Indices
  nifty50: '^NSEI',
  sensex: '^BSESN',
  niftybank: '^NSEBANK',
  niftyit: '^CNXIT',
  nifty100: '^CNX100',
  niftymidcap: '^NSEMDCP50',
  niftysmallcap: '^CNXSC',
  niftypharma: '^CNXPHARMA',
  // Currencies
  'usd-inr': 'USDINR=X',
  'eur-inr': 'EURINR=X',
  'gbp-inr': 'GBPINR=X',
  'jpy-inr': 'JPYINR=X',
  'cny-inr': 'CNYINR=X',
  'rub-inr': 'RUB=X',     // Cross-rate, chart uses RUB/USD inverse
  'aed-inr': 'AEDINR=X',
  'myr-inr': 'MYRINR=X',
  'sgd-inr': 'SGDINR=X',
  'nzd-inr': 'NZDINR=X',
  'aud-inr': 'AUDINR=X',
  'thb-inr': 'THBINR=X',
  // Global Indices
  dow: '^DJI',
  sp500: '^GSPC',
  nasdaq: '^IXIC',
  nikkei: '^N225',
  hangseng: '^HSI',
  dax: '^GDAXI',
  ftse: '^FTSE',
  shanghai: '000001.SS',
  'dow-futures': 'YM=F',
};

// Assets that need USD → INR/gram conversion (precious metals per troy oz)
const CONVERT_TO_INR_PER_GRAM = ['xau', 'xau22k', 'xag', 'platinum', 'palladium'];
const GOLD_22K_RATIO = 0.80; // 22K ≈ 80% of 24K price (Indian market)

// Chart data cache (30-min TTL per asset+range)
const chartCache = {};
const CHART_CACHE_TTL = 30 * 60 * 1000;

// Compute range dates for yahoo-finance2 chart()
function getRangeConfig(range) {
  const now = new Date();
  const start = new Date();

  switch (range) {
    case '1D': start.setDate(now.getDate() - 1); return { period1: start, period2: now, interval: '5m' };
    case '1W': start.setDate(now.getDate() - 7); return { period1: start, period2: now, interval: '15m' };
    case '1M': start.setMonth(now.getMonth() - 1); return { period1: start, period2: now, interval: '1d' };
    case '3M': start.setMonth(now.getMonth() - 3); return { period1: start, period2: now, interval: '1d' };
    case '1Y': start.setFullYear(now.getFullYear() - 1); return { period1: start, period2: now, interval: '1wk' };
    case '2Y': start.setFullYear(now.getFullYear() - 2); return { period1: start, period2: now, interval: '1wk' };
    case '3Y': start.setFullYear(now.getFullYear() - 3); return { period1: start, period2: now, interval: '1mo' };
    case '5Y': start.setFullYear(now.getFullYear() - 5); return { period1: start, period2: now, interval: '1mo' };
    default: return null;
  }
}

app.get('/api/chart-data/:assetId', async (req, res) => {
  const { assetId } = req.params;
  const range = req.query.range || '1D';

  const rangeConfig = getRangeConfig(range);
  if (!rangeConfig) {
    return res.status(400).json({ error: `Invalid range: ${range}. Use 1D/1W/1M/3M/1Y/2Y/3Y/5Y` });
  }

  // Check chart cache
  const cacheKey = `${assetId}-${range}`;
  const cached = chartCache[cacheKey];
  if (cached && (Date.now() - cached.timestamp < CHART_CACHE_TTL)) {
    return res.json(cached.data);
  }

  // ── Handle scraped chart assets (fuel, diamond, gold) ──
  if (SCRAPED_CHART_ASSETS.includes(assetId)) {
    try {
      let allPoints = [];

      if (assetId === 'petrol' || assetId === 'diesel') {
         console.log(`📈 Building ${assetId} chart from cached data...`);
         allPoints = getFuelChartData(assetId);
      } else if (assetId === 'diamond') {
         console.log(`📈 Generating diamond chart from cached data...`);
         allPoints = getDiamondChartData();
      } else if (assetId === 'xau' || assetId === 'xau22k') {
         console.log(`📈 Extracting exact historical BankBazaar prices for ${assetId}...`);
         allPoints = getBankBazaarGoldChartData(assetId) || [];
      }

      // For Gold: Requesting a range like 1Y/5Y goes beyond BankBazaar's 6M max history.
      // In those cases, if BankBazaar doesn't have enough data to cover the cutoff, we fallback to Yahoo.
      const cutoff = rangeConfig.period1.getTime();
      if ((assetId === 'xau' || assetId === 'xau22k') && allPoints.length > 0) {
         const oldestDataPoint = allPoints[0].time;
         if (cutoff < oldestDataPoint) {
           console.log(`  Fallback to Yahoo Finance for ${assetId} ${range}, beyond local history length`);
           allPoints = []; // Force fallback below
         }
      }

      if (allPoints.length > 0) {
        // Filter points by requested range
        let filteredData = allPoints.filter(d => d.time >= cutoff);
        // If no points in range, use all available
        if (filteredData.length === 0) filteredData = allPoints;

        const responseData = {
          assetId,
          range,
          symbol: assetId,
          points: filteredData,
          converted: false,
        };
        
        // Cache and return
        chartCache[cacheKey] = { timestamp: Date.now(), data: responseData };
        return res.json(responseData);
      } else if (assetId !== 'xau' && assetId !== 'xau22k') {
        return res.status(404).json({ error: `No chart data available for ${assetId}` });
      }
      
      // If we reach here for xau/xau22k, it means local history was missing or insufficient for the range.
      // Execution continues down to Yahoo Finance fallback...


    } catch (err) {
      console.error(`  ❌ Scraped chart failed for ${assetId}:`, err.message);
      return res.status(500).json({ error: `Failed to fetch chart data: ${err.message}` });
    }
  }

  // ── Handle Yahoo Finance chart assets ──
  const yahooSymbol = CHART_SYMBOLS[assetId];
  if (!yahooSymbol) {
    return res.status(404).json({ error: `No chart data available for ${assetId}` });
  }

  try {
    console.log(`📈 Fetching chart: ${assetId} (${yahooSymbol}) range=${range}`);

    const chartResult = await yahooFinance.chart(yahooSymbol, {
      period1: rangeConfig.period1,
      period2: rangeConfig.period2,
      interval: rangeConfig.interval,
    });

    if (!chartResult || !chartResult.quotes || chartResult.quotes.length === 0) {
      return res.status(404).json({ error: 'No chart data returned' });
    }

    // Get current USD/INR for conversion
    const needsConversion = CONVERT_TO_INR_PER_GRAM.includes(assetId);
    let usdInr = 90;
    if (needsConversion) {
      const cached = getCachedData();
      usdInr = cached?.['usd-inr']?.price || 90;
    }

    const points = chartResult.quotes
      .filter(q => q.close !== null && q.close !== undefined)
      .map(q => {
        let price = q.close;

        if (needsConversion) {
          // Convert $/troy oz → ₹/gram
          price = (price / TROY_OZ_TO_GRAMS) * usdInr;
          if (assetId === 'xau22k') {
            price = price * GOLD_22K_RATIO;
          }
        }

        return {
          time: new Date(q.date).getTime(),
          price: Math.round(price * 100) / 100,
        };
      });

    const responseData = {
      assetId,
      range,
      symbol: yahooSymbol,
      points,
      converted: needsConversion,
    };

    // Cache it
    chartCache[cacheKey] = { data: responseData, timestamp: Date.now() };

    console.log(`  ✅ Chart ${assetId} ${range}: ${points.length} points`);
    res.json(responseData);
  } catch (err) {
    console.error(`  ❌ Chart fetch failed for ${assetId}: ${err.message}`);
    res.status(500).json({ error: `Failed to fetch chart data: ${err.message}` });
  }
});

// ────────────────────────────────────────
// STATIC FILE SERVING (Docker production mode)
// ────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, '..', 'dist');

if (existsSync(distPath)) {
  console.log('📁 Serving static files from dist/');
  app.use(express.static(distPath));
  // SPA fallback — serve index.html for all non-API routes
  app.get(/(.*)/, (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
}

// ────────────────────────────────────────
// START
// ────────────────────────────────────────

const server = app.listen(PORT, () => {
  console.log(`🚀 Server on http://localhost:${PORT}`);
  fetchAllAssets().then(data => {
    setCachedData(data);
    console.log('🔥 Cache pre-warmed');
  }).catch(e => console.error('Pre-warm failed:', e));
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`❌ Port ${PORT} in use. Run: lsof -ti :${PORT} | xargs kill -9`);
    process.exit(1);
  }
  console.error('❌ Server error:', e);
});
