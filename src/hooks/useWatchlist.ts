import { useState, useCallback } from "react";
import { currentId } from "@/lib/stocks";
import { readList, saveList } from "@/lib/storage";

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
  const [watchlist, setWatchlist] = useState<Set<string>>(
    () => new Set(readList<string>("watchlist", (id) => typeof id === "string").map(currentId)),
  );

  const [alerts, setAlerts] = useState<PriceAlert[]>(() =>
    readList<PriceAlert>("price-alerts", (a) => typeof a.assetId === "string" && a.targetPrice > 0)
      .map((a) => ({ ...a, assetId: currentId(a.assetId) })));

  const toggleWatchlist = useCallback((assetId: string) => {
    setWatchlist((prev) => {
      const next = new Set(prev);
      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);
      saveList("watchlist", [...next]);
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
      saveList("price-alerts", next);
      return next;
    });
  }, []);

  const removeAlert = useCallback((alertId: string) => {
    setAlerts((prev) => {
      const next = prev.filter((a) => a.id !== alertId);
      saveList("price-alerts", next);
      return next;
    });
  }, []);

  return { watchlist, toggleWatchlist, isInWatchlist, alerts, addAlert, removeAlert };
}
