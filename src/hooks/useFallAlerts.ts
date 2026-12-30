import { useCallback, useEffect, useMemo, useState } from "react";
import { FallRules, Since, cleanRules, dayFalls, lossAlerts, lossesOf, nextSince } from "@/lib/falls";
import { Asset } from "@/lib/market";
import { Holding } from "@/lib/stocks";

const RULES = "fall-rules";
const SINCE = "fall-since";

const read = (key: string): unknown => {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is full or blocked: it still works until the page is closed */ }
};
const readSince = (): Since => {
  const saved = read(SINCE);
  return typeof saved === "object" && saved ? Object.fromEntries(Object.entries(saved).filter(([, time]) => typeof time === "number")) : {};
};

/** Watches the user's own stocks here in the browser, so the server never learns what somebody owns or paid. */
export function useFallAlerts(holdings: Holding[], assets: Asset[]) {
  const [rules, setRules] = useState<FallRules>(() => cleanRules(read(RULES)));
  const [since, setSince] = useState<Since>(readSince);
  const losses = useMemo(() => lossesOf(holdings, assets, rules), [holdings, assets, rules]);

  useEffect(() => {
    setSince((old) => {
      const next = nextSince(old, losses, holdings.filter((h) => h.quantity > 0).map((h) => h.id), Date.now());
      if (next !== old) write(SINCE, next);
      return next;
    });
  }, [losses, holdings]);

  const alerts = useMemo(() => [...lossAlerts(losses, since), ...dayFalls(holdings, assets, rules.day, Date.now())], [losses, since, holdings, assets, rules.day]);
  const saveRules = useCallback((next: FallRules) => { setRules(next); write(RULES, next); }, []);
  return { rules, saveRules, alerts };
}
