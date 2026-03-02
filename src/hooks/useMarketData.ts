import { useState, useEffect, useCallback, useRef } from "react";

export type AssetCategory = "commodities" | "indices" | "fuel" | "currencies" | "global-indices" | "all";

export interface Asset {
  id: string;
  name: string;
  symbol: string;
  category: AssetCategory;
  price: number;
  prevPrice: number;
  change: number;
  changePercent: number;
  high24h: number;
  low24h: number;
  week52High: number | null;
  week52Low: number | null;
  open: number;
  prevClose: number;
  sparkline: number[];
  unit: string;
  flashDirection: "up" | "down" | null;
  flag?: string;
}

const initialAssets: Omit<Asset, "prevPrice" | "change" | "changePercent" | "high24h" | "low24h" | "open" | "prevClose" | "sparkline" | "flashDirection">[] = [
  // Commodities — Indian prices in ₹/gram (real-time from BankBazaar Tamil Nadu)
  { id: "xau", name: "Gold (24K)", symbol: "XAU", category: "commodities", price: 16328, unit: "₹/g", week52High: 17000, week52Low: 13500 },
  { id: "xau22k", name: "Gold (22K)", symbol: "XAU22", category: "commodities", price: 15550, unit: "₹/g", week52High: 16000, week52Low: 12500 },
  { id: "xag", name: "Silver", symbol: "XAG", category: "commodities", price: 320, unit: "₹/g", week52High: 340, week52Low: 230 },
  { id: "platinum", name: "Platinum", symbol: "XPT", category: "commodities", price: 950.00, unit: "$/oz", week52High: 1100, week52Low: 850 },
  { id: "palladium", name: "Palladium", symbol: "PA", category: "commodities", price: 1000.00, unit: "$/oz", week52High: 1250, week52Low: 900 },
  { id: "copper", name: "Copper", symbol: "HG", category: "commodities", price: 5.68, unit: "$/lb", week52High: 6.20, week52Low: 4.80 },
  { id: "steel", name: "Steel", symbol: "STEEL", category: "commodities", price: 3400.00, unit: "CNY/T", week52High: 4200, week52Low: 3000 },
  { id: "diamond", name: "Diamond (1ct)", symbol: "DIA", category: "commodities", price: 101750, unit: "₹/ct", week52High: 112000, week52Low: 85000 },
  { id: "coal", name: "Coal", symbol: "COAL", category: "commodities", price: 104.75, unit: "$/ton", week52High: 130, week52Low: 90 },
  { id: "crude", name: "Crude Oil", symbol: "CL", category: "commodities", price: 62.39, unit: "$/bbl", week52High: 85.50, week52Low: 55.20 },

  // Indian Indices
  { id: "nifty50", name: "Nifty 50", symbol: "NIFTY", category: "indices", price: 25721.75, unit: "pts", week52High: 26277, week52Low: 21281 },
  { id: "niftyit", name: "Nifty IT", symbol: "NIFTYIT", category: "indices", price: 32694.1, unit: "pts", week52High: 44430, week52Low: 31500 },
  { id: "sensex", name: "Sensex", symbol: "SENSEX", category: "indices", price: 83423.09, unit: "pts", week52High: 85978, week52Low: 70326 },
  { id: "niftybank", name: "Nifty Bank", symbol: "BANKNIFTY", category: "indices", price: 61156.8, unit: "pts", week52High: 61500, week52Low: 45000 },
  { id: "nifty100", name: "Nifty 100", symbol: "NIFTY100", category: "indices", price: 26180.45, unit: "pts", week52High: 27500, week52Low: 21500 },
  { id: "niftymidcap", name: "Nifty Midcap 100", symbol: "MIDCAP100", category: "indices", price: 52340.80, unit: "pts", week52High: 60000, week52Low: 45000 },
  { id: "niftysmallcap", name: "Nifty Small Cap", symbol: "SMLCAP", category: "indices", price: 16520.65, unit: "pts", week52High: 19500, week52Low: 14000 },
  { id: "niftypharma", name: "Nifty Pharma", symbol: "PHARMA", category: "indices", price: 19845.10, unit: "pts", week52High: 23492, week52Low: 19121 },

  // Fuel (Chennai — live from ParkPlus)
  { id: "petrol", name: "Petrol", symbol: "PETROL", category: "fuel", price: 100.8, unit: "₹/L", week52High: 105.80, week52Low: 95.50 },
  { id: "diesel", name: "Diesel", symbol: "DIESEL", category: "fuel", price: 92.39, unit: "₹/L", week52High: 96.50, week52Low: 89.20 },

  // Currencies
  { id: "usd-inr", name: "US Dollar", symbol: "USD/INR", category: "currencies", price: 83.12, unit: "₹", flag: "🇺🇸", week52High: 84.50, week52Low: 81.00 },
  { id: "eur-inr", name: "Euro", symbol: "EUR/INR", category: "currencies", price: 90.45, unit: "₹", flag: "🇪🇺", week52High: 92.50, week52Low: 88.00 },
  { id: "gbp-inr", name: "British Pound", symbol: "GBP/INR", category: "currencies", price: 105.32, unit: "₹", flag: "🇬🇧", week52High: 108.50, week52Low: 101.00 },
  { id: "jpy-inr", name: "Japanese Yen", symbol: "JPY/INR", category: "currencies", price: 0.556, unit: "₹", flag: "🇯🇵", week52High: 0.60, week52Low: 0.52 },
  { id: "cny-inr", name: "Chinese Yuan", symbol: "CNY/INR", category: "currencies", price: 11.52, unit: "₹", flag: "🇨🇳", week52High: 12.00, week52Low: 10.80 },
  { id: "rub-inr", name: "Russian Ruble", symbol: "RUB/INR", category: "currencies", price: 0.91, unit: "₹", flag: "🇷🇺", week52High: 1.10, week52Low: 0.85 },
  { id: "aed-inr", name: "UAE Dirham", symbol: "AED/INR", category: "currencies", price: 22.63, unit: "₹", flag: "🇦🇪", week52High: 23.50, week52Low: 21.00 },
  { id: "myr-inr", name: "Malaysian Ringgit", symbol: "MYR/INR", category: "currencies", price: 19.25, unit: "₹", flag: "🇲🇾", week52High: 19.80, week52Low: 17.00 },
  { id: "sgd-inr", name: "Singapore Dollar", symbol: "SGD/INR", category: "currencies", price: 63.45, unit: "₹", flag: "🇸🇬", week52High: 65.00, week52Low: 59.00 },
  { id: "nzd-inr", name: "New Zealand Dollar", symbol: "NZD/INR", category: "currencies", price: 50.12, unit: "₹", flag: "🇳🇿", week52High: 54.00, week52Low: 48.00 },
  { id: "aud-inr", name: "Australian Dollar", symbol: "AUD/INR", category: "currencies", price: 54.30, unit: "₹", flag: "🇦🇺", week52High: 57.00, week52Low: 51.00 },
  { id: "thb-inr", name: "Thai Baht", symbol: "THB/INR", category: "currencies", price: 2.65, unit: "₹", flag: "🇹🇭", week52High: 2.80, week52Low: 2.30 },

  // Global Indices
  { id: "gift-nifty", name: "GIFT NIFTY", symbol: "GIFTNIFTY", category: "global-indices", price: 25721.00, unit: "pts", flag: "🇮🇳", week52High: 26000, week52Low: 21000 },
  { id: "dow-futures", name: "Dow Futures", symbol: "DJIA-F", category: "global-indices", price: 49460.40, unit: "pts", flag: "🇺🇸", week52High: 50000, week52Low: 38000 },
  { id: "dow", name: "Dow Jones", symbol: "DJIA", category: "global-indices", price: 49521.93, unit: "pts", flag: "🇺🇸", week52High: 50000, week52Low: 38000 },
  { id: "sp500", name: "S&P 500", symbol: "SPX", category: "global-indices", price: 6843.25, unit: "pts", flag: "🇺🇸", week52High: 7000, week52Low: 5000 },
  { id: "nasdaq", name: "NASDAQ", symbol: "IXIC", category: "global-indices", price: 19923.45, unit: "pts", flag: "🇺🇸", week52High: 24000, week52Low: 15000 },
  { id: "nikkei", name: "NIKKEI 225", symbol: "N225", category: "global-indices", price: 56566.49, unit: "pts", flag: "🇯🇵", week52High: 59000, week52Low: 30000 },
  { id: "hangseng", name: "Hang Seng", symbol: "HSI", category: "global-indices", price: 26705.94, unit: "pts", flag: "🇭🇰", week52High: 28000, week52Low: 19000 },
  { id: "dax", name: "DAX", symbol: "DAX", category: "global-indices", price: 24789.32, unit: "pts", flag: "🇩🇪", week52High: 25500, week52Low: 18000 },
  { id: "ftse", name: "FTSE 100", symbol: "FTSE", category: "global-indices", price: 8732.50, unit: "pts", flag: "🇬🇧", week52High: 11000, week52Low: 7500 },
  { id: "shanghai", name: "Shanghai Composite", symbol: "SSEC", category: "global-indices", price: 3312.45, unit: "pts", flag: "🇨🇳", week52High: 4100, week52Low: 3000 },
];

export function useMarketData() {
  const [assets, setAssets] = useState<Asset[]>(() =>
    initialAssets.map((a) => ({
      ...a,
      prevPrice: a.price,
      change: 0,
      changePercent: 0,
      high24h: a.price,
      low24h: a.price,
      week52High: null,
      week52Low: null,
      open: a.price,
      prevClose: a.price,
      sparkline: [a.price], // Start with single real price point
      flashDirection: null,
    }))
  );

  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchRealData = useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    try {
      const endpoint = forceRefresh
        ? '/api/market-data/refresh'
        : '/api/market-data';
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();
      
      setAssets((prev) => prev.map((asset) => {
        const newData = data[asset.id];
        if (!newData) return asset;

        const direction = newData.price > asset.price ? "up" : newData.price < asset.price ? "down" : null;
        
        // Use server-provided sparkline if available (fuel, static assets), otherwise build from updates
        const newSparkline = newData.sparkline && newData.sparkline.length > 1
          ? newData.sparkline
          : [...asset.sparkline, newData.price].slice(-24);

        return {
          ...asset,
          price: newData.price,
          change: newData.change || (newData.price - asset.prevClose), 
          changePercent: newData.changePercent || ((newData.price - asset.prevClose) / asset.prevClose * 100),
          prevPrice: asset.price,
          high24h: newData.high24h || Math.max(asset.high24h, newData.price),
          low24h: newData.low24h ? Math.min(newData.low24h, newData.price) : Math.min(asset.low24h, newData.price),
          // Only overwrite week52High/week52Low if the server actually provided a valid number, otherwise keep existing state
          week52High: newData.week52High ?? asset.week52High,
          week52Low: newData.week52Low ?? asset.week52Low,
          sparkline: newSparkline,
          flashDirection: direction,
        };
      }));
      setLastUpdated(new Date());

      setTimeout(() => {
        setAssets((prev) => prev.map((a) => ({ ...a, flashDirection: null })));
      }, 600);
    } catch (error) {
      console.error("Fetch error:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRealData();
    const interval = setInterval(() => fetchRealData(), 60000);
    return () => clearInterval(interval);
  }, [fetchRealData]);

  const manualRefresh = useCallback(async () => {
    await fetchRealData(true);
  }, [fetchRealData]);

  return { assets, refresh: manualRefresh, isLoading, lastUpdated };
}
