import { useState, useCallback } from "react";

export interface PriceAlert {
  id: string;
  assetId: string;
  assetName: string;
  targetPrice: number;
  direction: "above" | "below";
  active: boolean;
  createdAt: Date;
}

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<Set<string>>(() => {
    const saved = localStorage.getItem("watchlist");
    return saved ? new Set(JSON.parse(saved)) : new Set<string>();
  });

  const [alerts, setAlerts] = useState<PriceAlert[]>(() => {
    const saved = localStorage.getItem("price-alerts");
    return saved ? JSON.parse(saved) : [];
  });

  const toggleWatchlist = useCallback((assetId: string) => {
    setWatchlist((prev) => {
      const next = new Set(prev);
      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);
      localStorage.setItem("watchlist", JSON.stringify([...next]));
      return next;
    });
  }, []);

  const isInWatchlist = useCallback((assetId: string) => watchlist.has(assetId), [watchlist]);

  const addAlert = useCallback((alert: Omit<PriceAlert, "id" | "createdAt" | "active">) => {
    const newAlert: PriceAlert = {
      ...alert,
      id: crypto.randomUUID(),
      active: true,
      createdAt: new Date(),
    };
    setAlerts((prev) => {
      const next = [...prev, newAlert];
      localStorage.setItem("price-alerts", JSON.stringify(next));
      return next;
    });
  }, []);

  const removeAlert = useCallback((alertId: string) => {
    setAlerts((prev) => {
      const next = prev.filter((a) => a.id !== alertId);
      localStorage.setItem("price-alerts", JSON.stringify(next));
      return next;
    });
  }, []);

  return { watchlist, toggleWatchlist, isInWatchlist, alerts, addAlert, removeAlert };
}
