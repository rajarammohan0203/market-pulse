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

const initialAssets: Omit<Asset, "prevPrice" | "change" | "changePercent" | "high24h" | "low24h" | "week52High" | "week52Low" | "open" | "prevClose" | "sparkline" | "flashDirection">[] = [
  // Commodities — Indian prices in ₹/gram (real-time from BankBazaar Tamil Nadu)
  { id: "xau", name: "Gold (24K)", symbol: "XAU", category: "commodities", price: 14942, unit: "₹/g" },
  { id: "xau22k", name: "Gold (22K)", symbol: "XAU22", category: "commodities", price: 14230, unit: "₹/g" },
  { id: "xag", name: "Silver", symbol: "XAG", category: "commodities", price: 260, unit: "₹/g" },
  { id: "platinum", name: "Platinum", symbol: "XPT", category: "commodities", price: 5996, unit: "₹/g" },
  { id: "palladium", name: "Palladium", symbol: "PA", category: "commodities", price: 5043, unit: "₹/g" },
  { id: "copper", name: "Copper", symbol: "HG", category: "commodities", price: 5.68, unit: "$/lb" },
  { id: "diamond", name: "Diamond (1ct)", symbol: "DIA", category: "commodities", price: 101750, unit: "₹/ct" },
  { id: "coal", name: "Coal", symbol: "COAL", category: "commodities", price: 104.75, unit: "$/ton" },
  { id: "crude", name: "Crude Oil", symbol: "CL", category: "commodities", price: 62.39, unit: "$/bbl" },

  // Indian Indices
  { id: "nifty50", name: "Nifty 50", symbol: "NIFTY", category: "indices", price: 25721.75, unit: "pts" },
  { id: "niftyit", name: "Nifty IT", symbol: "NIFTYIT", category: "indices", price: 32694.1, unit: "pts" },
  { id: "sensex", name: "Sensex", symbol: "SENSEX", category: "indices", price: 83423.09, unit: "pts" },
  { id: "niftybank", name: "Nifty Bank", symbol: "BANKNIFTY", category: "indices", price: 61156.8, unit: "pts" },
  { id: "nifty100", name: "Nifty 100", symbol: "NIFTY100", category: "indices", price: 26180.45, unit: "pts" },
  { id: "niftymidcap", name: "Nifty Midcap 100", symbol: "MIDCAP100", category: "indices", price: 52340.80, unit: "pts" },
  { id: "niftysmallcap", name: "Nifty Small Cap", symbol: "SMLCAP", category: "indices", price: 16520.65, unit: "pts" },
  { id: "niftypharma", name: "Nifty Pharma", symbol: "PHARMA", category: "indices", price: 19845.10, unit: "pts" },

  // Fuel (Chennai — live from ParkPlus)
  { id: "petrol", name: "Petrol", symbol: "PETROL", category: "fuel", price: 100.8, unit: "₹/L" },
  { id: "diesel", name: "Diesel", symbol: "DIESEL", category: "fuel", price: 92.39, unit: "₹/L" },

  // Currencies
  { id: "usd-inr", name: "US Dollar", symbol: "USD/INR", category: "currencies", price: 83.12, unit: "₹", flag: "🇺🇸" },
  { id: "eur-inr", name: "Euro", symbol: "EUR/INR", category: "currencies", price: 90.45, unit: "₹", flag: "🇪🇺" },
  { id: "gbp-inr", name: "British Pound", symbol: "GBP/INR", category: "currencies", price: 105.32, unit: "₹", flag: "🇬🇧" },
  { id: "jpy-inr", name: "Japanese Yen", symbol: "JPY/INR", category: "currencies", price: 0.556, unit: "₹", flag: "🇯🇵" },
  { id: "cny-inr", name: "Chinese Yuan", symbol: "CNY/INR", category: "currencies", price: 11.52, unit: "₹", flag: "🇨🇳" },
  { id: "rub-inr", name: "Russian Ruble", symbol: "RUB/INR", category: "currencies", price: 0.91, unit: "₹", flag: "🇷🇺" },
  { id: "aed-inr", name: "UAE Dirham", symbol: "AED/INR", category: "currencies", price: 22.63, unit: "₹", flag: "🇦🇪" },
  { id: "myr-inr", name: "Malaysian Ringgit", symbol: "MYR/INR", category: "currencies", price: 19.25, unit: "₹", flag: "🇲🇾" },
  { id: "sgd-inr", name: "Singapore Dollar", symbol: "SGD/INR", category: "currencies", price: 63.45, unit: "₹", flag: "🇸🇬" },
  { id: "nzd-inr", name: "New Zealand Dollar", symbol: "NZD/INR", category: "currencies", price: 50.12, unit: "₹", flag: "🇳🇿" },
  { id: "aud-inr", name: "Australian Dollar", symbol: "AUD/INR", category: "currencies", price: 54.30, unit: "₹", flag: "🇦🇺" },
  { id: "thb-inr", name: "Thai Baht", symbol: "THB/INR", category: "currencies", price: 2.65, unit: "₹", flag: "🇹🇭" },

  // Global Indices
  { id: "gift-nifty", name: "GIFT NIFTY", symbol: "GIFTNIFTY", category: "global-indices", price: 25721.00, unit: "pts", flag: "🇮🇳" },
  { id: "dow-futures", name: "Dow Futures", symbol: "DJIA-F", category: "global-indices", price: 49460.40, unit: "pts", flag: "🇺🇸" },
  { id: "dow", name: "Dow Jones", symbol: "DJIA", category: "global-indices", price: 49521.93, unit: "pts", flag: "🇺🇸" },
  { id: "sp500", name: "S&P 500", symbol: "SPX", category: "global-indices", price: 6843.25, unit: "pts", flag: "🇺🇸" },
  { id: "nasdaq", name: "NASDAQ", symbol: "IXIC", category: "global-indices", price: 19923.45, unit: "pts", flag: "🇺🇸" },
  { id: "nikkei", name: "NIKKEI 225", symbol: "N225", category: "global-indices", price: 56566.49, unit: "pts", flag: "🇯🇵" },
  { id: "hangseng", name: "Hang Seng", symbol: "HSI", category: "global-indices", price: 26705.94, unit: "pts", flag: "🇭🇰" },
  { id: "dax", name: "DAX", symbol: "DAX", category: "global-indices", price: 24789.32, unit: "pts", flag: "🇩🇪" },
  { id: "ftse", name: "FTSE 100", symbol: "FTSE", category: "global-indices", price: 8732.50, unit: "pts", flag: "🇬🇧" },
  { id: "shanghai", name: "Shanghai Composite", symbol: "SSEC", category: "global-indices", price: 3312.45, unit: "pts", flag: "🇨🇳" },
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
        ? 'http://localhost:3001/api/market-data/refresh'
        : 'http://localhost:3001/api/market-data';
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
          week52High: newData.week52High || asset.week52High,
          week52Low: newData.week52Low || asset.week52Low,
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
