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
  open: number;
  prevClose: number;
  sparkline: number[];
  unit: string;
  flashDirection: "up" | "down" | null;
  flag?: string;
}

const initialAssets: Omit<Asset, "prevPrice" | "change" | "changePercent" | "high24h" | "low24h" | "open" | "prevClose" | "sparkline" | "flashDirection">[] = [
  // Commodities
  { id: "xau", name: "Gold (24K)", symbol: "XAU", category: "commodities", price: 15442, unit: "₹/g" },
  { id: "xag", name: "Silver", symbol: "XAG", category: "commodities", price: 300, unit: "₹/g" },
  { id: "platinum", name: "Platinum", symbol: "XPT", category: "commodities", price: 3200, unit: "₹/g" },
  { id: "coal", name: "Coal", symbol: "COAL", category: "commodities", price: 142.5, unit: "$/ton" },
  { id: "crude", name: "Crude Oil", symbol: "CL", category: "commodities", price: 68.11, unit: "$/bbl" },

  // Indian Indices
  { id: "nifty50", name: "Nifty 50", symbol: "NIFTY", category: "indices", price: 25624.55, unit: "pts" },
  { id: "niftyit", name: "Nifty IT", symbol: "NIFTYIT", category: "indices", price: 34890.20, unit: "pts" },
  { id: "sensex", name: "Sensex", symbol: "SENSEX", category: "indices", price: 83327.22, unit: "pts" },
  { id: "niftybank", name: "Nifty Bank", symbol: "BANKNIFTY", category: "indices", price: 48250.30, unit: "pts" },
  { id: "nifty100", name: "Nifty 100", symbol: "NIFTY100", category: "indices", price: 26180.45, unit: "pts" },
  { id: "niftymidcap", name: "Nifty Midcap 100", symbol: "MIDCAP100", category: "indices", price: 52340.80, unit: "pts" },
  { id: "niftysmallcap", name: "Nifty Small Cap", symbol: "SMLCAP", category: "indices", price: 16520.65, unit: "pts" },
  { id: "niftypharma", name: "Nifty Pharma", symbol: "PHARMA", category: "indices", price: 19845.10, unit: "pts" },

  // Fuel
  { id: "petrol", name: "Petrol", symbol: "PETROL", category: "fuel", price: 103.54, unit: "₹/L" },
  { id: "diesel", name: "Diesel", symbol: "DIESEL", category: "fuel", price: 90.03, unit: "₹/L" },

  // Global Currencies (value in INR)
  { id: "usd-inr", name: "US Dollar", symbol: "USD/INR", category: "currencies", price: 83.12, unit: "₹", flag: "🇺🇸" },
  { id: "eur-inr", name: "Euro", symbol: "EUR/INR", category: "currencies", price: 90.45, unit: "₹", flag: "🇪🇺" },
  { id: "gbp-inr", name: "British Pound", symbol: "GBP/INR", category: "currencies", price: 105.32, unit: "₹", flag: "🇬🇧" },
  { id: "jpy-inr", name: "Japanese Yen", symbol: "JPY/INR", category: "currencies", price: 0.556, unit: "₹", flag: "🇯🇵" },
  { id: "cny-inr", name: "Chinese Yuan", symbol: "CNY/INR", category: "currencies", price: 11.52, unit: "₹", flag: "🇨🇳" },
  { id: "rub-inr", name: "Russian Ruble", symbol: "RUB/INR", category: "currencies", price: 0.91, unit: "₹", flag: "🇷🇺" },
  { id: "aed-inr", name: "UAE Dirham", symbol: "AED/INR", category: "currencies", price: 22.63, unit: "₹", flag: "🇦🇪" },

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

function generateSparkline(basePrice: number): number[] {
  const points: number[] = [];
  let price = basePrice;
  for (let i = 0; i < 24; i++) {
    price += price * (Math.random() - 0.5) * 0.003;
    points.push(parseFloat(price.toFixed(2)));
  }
  return points;
}

function fluctuatePrice(currentPrice: number): number {
  const change = currentPrice * (Math.random() - 0.5) * 0.01;
  return parseFloat((currentPrice + change).toFixed(2));
}

export function useMarketData() {
  const [assets, setAssets] = useState<Asset[]>(() =>
    initialAssets.map((a) => {
      const sparkline = generateSparkline(a.price);
      const high24h = Math.max(...sparkline);
      const low24h = Math.min(...sparkline);
      const open = sparkline[0];
      return {
        ...a,
        prevPrice: a.price,
        change: 0,
        changePercent: 0,
        high24h,
        low24h,
        open,
        prevClose: a.price * (1 + (Math.random() - 0.5) * 0.01),
        sparkline,
        flashDirection: null,
      };
    })
  );

  const tick = useCallback(() => {
    setAssets((prev) =>
      prev.map((asset) => {
        if (asset.category === "fuel" && Math.random() > 0.05) return asset;

        const newPrice = fluctuatePrice(asset.price);
        const change = newPrice - asset.prevPrice;
        const changePercent = (change / asset.prevPrice) * 100;
        const direction = newPrice > asset.price ? "up" : newPrice < asset.price ? "down" : null;
        const newSparkline = [...asset.sparkline.slice(1), newPrice];

        return {
          ...asset,
          price: newPrice,
          change: parseFloat(change.toFixed(2)),
          changePercent: parseFloat(changePercent.toFixed(2)),
          high24h: Math.max(asset.high24h, newPrice),
          low24h: Math.min(asset.low24h, newPrice),
          sparkline: newSparkline,
          flashDirection: direction,
        };
      })
    );

    setTimeout(() => {
      setAssets((prev) =>
        prev.map((a) => ({ ...a, flashDirection: null }))
      );
    }, 600);
  }, []);

  useEffect(() => {
    const interval = setInterval(tick, 3000);
    return () => clearInterval(interval);
  }, [tick]);

  return assets;
}
