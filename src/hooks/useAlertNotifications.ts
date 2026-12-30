import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Asset, formatPrice, isTriggered } from "@/lib/market";
import { PriceAlert } from "@/hooks/useWatchlist";

/** Shows one message when a price reaches its target, on any page of the app. */
export function useAlertNotifications(assets: Asset[], alerts: PriceAlert[]) {
  const announced = useRef(new Set<string>());

  useEffect(() => {
    for (const alert of alerts) {
      const asset = assets.find((a) => a.id === alert.assetId);
      if (asset?.status !== "live") continue;
      if (!isTriggered(alert, asset.price)) {
        announced.current.delete(alert.id);
      } else if (!announced.current.has(alert.id)) {
        announced.current.add(alert.id);
        toast(`${asset.name} is ${alert.direction} ${formatPrice(alert.targetPrice, asset.unit)}`, {
          description: `Price now: ${formatPrice(asset.price, asset.unit)}`,
          duration: 10_000,
        });
      }
    }
  }, [assets, alerts]);
}
