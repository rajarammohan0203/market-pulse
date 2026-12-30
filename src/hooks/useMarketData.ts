import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { ASSETS, Asset, MarketResponse, emptyAsset, mergeAsset } from "@/lib/market";
import { infoFor, isAddedStock, isFund } from "@/lib/stocks";

export type { Asset, AssetCategory } from "@/lib/market";

const POLL_MS = 60_000;
const HIDDEN_POLL_MS = 5 * 60_000;
const QUICK_POLL_MS = 2_000; // while the server is still collecting prices

/** The fixed list plus the companies the user added. Returns the same list when nothing changed. */
function withStocks(list: Asset[], ids: string[]) {
  const kept = list.filter((a) => !isAddedStock(a.id) || ids.includes(a.id));
  const added = ids.filter((id) => !list.some((a) => a.id === id)).map((id) => emptyAsset(infoFor(id)));
  return kept.length === list.length && !added.length ? list : [...kept, ...added];
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Keep the last price on screen, but do not call it live. */
const asOld = (a: Asset): Asset =>
  a.status === "live" ? { ...a, status: "stale" } : a.status === "loading" ? { ...a, status: "unavailable" } : a;

/** stockKey: the ids of added companies, joined with commas. isNeededHidden: ask for prices, slowly, also when the tab is hidden. */
export function useMarketData(stockKey = "", isNeededHidden = () => false) {
  const neededHidden = useRef(isNeededHidden);
  neededHidden.current = isNeededHidden;
  const stockIds = useMemo(() => stockKey.split(",").filter(isAddedStock), [stockKey]);
  const [assets, setAssets] = useState<Asset[]>(() => ASSETS.map((info) => emptyAsset(info)));
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const timer = useRef<number>();
  const latestRequest = useRef(0);

  const load = useCallback(async (force = false) => {
    window.clearTimeout(timer.current);
    const request = ++latestRequest.current;
    let nextDelay = POLL_MS;
    setIsLoading(true);
    const controller = new AbortController(); // also works on older phones
    const giveUp = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const [data, stocks] = await Promise.all([
        getJson<MarketResponse>(force ? "/api/market-data/refresh" : "/api/market-data", controller.signal),
        stockIds.length
          ? getJson<Pick<MarketResponse, "assets" | "refreshing">>(`/api/stocks?symbols=${encodeURIComponent(stockIds.join(","))}`, controller.signal).catch(() => null)
          : null,
      ]);
      if (request !== latestRequest.current) return;

      setAssets((prev) => {
        const list = withStocks(prev, stockIds);
        const next = list.map((asset) => {
          if (!isAddedStock(asset.id)) return mergeAsset(asset, data.assets[asset.id], data.refreshing);
          return stocks ? mergeAsset(asset, stocks.assets[asset.id], isFund(asset.id) && stocks.refreshing) : asOld(asset);
        });
        return list !== prev || next.some((asset, i) => asset !== prev[i]) ? next : prev;
      });
      setLastUpdated(data.updatedAt ? new Date(data.updatedAt) : null);
      setIsOffline(false);
      if (data.refreshing || stocks?.refreshing) nextDelay = QUICK_POLL_MS;
    } catch (error) {
      if (request !== latestRequest.current) return;
      console.error("Could not load prices:", error);
      setIsOffline(true);
      setAssets((prev) => withStocks(prev, stockIds).map(asOld));
      nextDelay = 10_000;
    }
    window.clearTimeout(giveUp);
    setIsLoading(nextDelay === QUICK_POLL_MS);
    // A hidden tab stops asking, unless it must send messages. It starts again when you come back to it.
    if (!document.hidden) timer.current = window.setTimeout(() => load(), nextDelay);
    else if (neededHidden.current()) timer.current = window.setTimeout(() => load(), Math.max(nextDelay, HIDDEN_POLL_MS));
  }, [stockIds]);

  useEffect(() => {
    load();
    const onVisible = () => {
      if (!document.hidden) load();
      else if (!neededHidden.current()) window.clearTimeout(timer.current);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearTimeout(timer.current);
      latestRequest.current++;
    };
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  // A company you just picked appears at once, before its price arrives.
  const all = useMemo(() => withStocks(assets, stockIds), [assets, stockIds]);

  return { assets: all, refresh, isLoading, isOffline, lastUpdated };
}
