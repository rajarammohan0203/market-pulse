import { useState, useEffect, useCallback, useRef } from "react";

export type AssetCategory = "commodities" | "indices" | "fuel" | "all";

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
  sparkline: number[];
  unit: string;
  flashDirection: "up" | "down" | null;
}

const initialAssets: Omit<Asset, "prevPrice" | "change" | "changePercent" | "high24h" | "low24h" | "sparkline" | "flashDirection">[] = [
  { id: "xau", name: "Gold (24K)", symbol: "XAU", category: "commodities", price: 15442, unit: "₹/g" },
  { id: "xag", name: "Silver", symbol: "XAG", category: "commodities", price: 300000, unit: "₹/kg" },
  { id: "platinum", name: "Platinum", symbol: "XPT", category: "commodities", price: 3200, unit: "₹/g" },
  { id: "coal", name: "Coal", symbol: "COAL", category: "commodities", price: 142.5, unit: "$/ton" },
  { id: "crude", name: "Crude Oil", symbol: "CL", category: "commodities", price: 68.11, unit: "$/bbl" },
  { id: "nifty50", name: "Nifty 50", symbol: "NIFTY", category: "indices", price: 25624.55, unit: "pts" },
  { id: "niftyit", name: "Nifty IT", symbol: "NIFTYIT", category: "indices", price: 34890.20, unit: "pts" },
  { id: "sensex", name: "Sensex", symbol: "SENSEX", category: "indices", price: 83327.22, unit: "pts" },
  { id: "petrol", name: "Petrol", symbol: "PETROL", category: "fuel", price: 103.54, unit: "₹/L" },
  { id: "diesel", name: "Diesel", symbol: "DIESEL", category: "fuel", price: 90.03, unit: "₹/L" },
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
  const change = currentPrice * (Math.random() - 0.5) * 0.01; // ±0.5%
  return parseFloat((currentPrice + change).toFixed(2));
}

export function useMarketData() {
  const [assets, setAssets] = useState<Asset[]>(() =>
    initialAssets.map((a) => {
      const sparkline = generateSparkline(a.price);
      const high24h = Math.max(...sparkline);
      const low24h = Math.min(...sparkline);
      return {
        ...a,
        prevPrice: a.price,
        change: 0,
        changePercent: 0,
        high24h,
        low24h,
        sparkline,
        flashDirection: null,
      };
    })
  );

  const flashTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const tick = useCallback(() => {
    setAssets((prev) =>
      prev.map((asset) => {
        // Fuel prices don't fluctuate as often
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

    // Clear flash after animation
    setTimeout(() => {
      setAssets((prev) =>
        prev.map((a) => ({ ...a, flashDirection: null }))
      );
    }, 600);
  }, []);

  useEffect(() => {
    const interval = setInterval(tick, 3000); // every 3 seconds
    return () => clearInterval(interval);
  }, [tick]);

  return assets;
}
