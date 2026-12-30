import { useEffect, useMemo, useState } from "react";
import { Fund, LISTED_FUNDS } from "@/lib/funds";

/** The listed funds with their prices. Asks again quickly while the server is still collecting. */
export function useFunds() {
  const [data, setData] = useState<Record<string, Fund>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    const load = async () => {
      let wait = 10 * 60_000; // fund prices change once a day
      try {
        const res = await fetch("/api/funds", { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const answer = await res.json();
        if (controller.signal.aborted) return;
        setData(answer.funds);
        setIsLoading(answer.refreshing);
        setIsOffline(false);
        if (answer.refreshing) wait = 3000;
        else if (Object.values<Fund>(answer.funds).filter((f) => f.isComplete).length < answer.expected) wait = 30_000; // some are still missing
      } catch {
        if (controller.signal.aborted) return;
        setIsLoading(false);
        setIsOffline(true);
        wait = 15_000;
      }
      timer = window.setTimeout(load, wait);
    };
    load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);

  const funds = useMemo(() => LISTED_FUNDS.map((fund) => ({ ...fund, ...data[fund.code], group: fund.group })), [data]);
  return { funds, isLoading, isOffline };
}
