import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useServerData } from "@/hooks/useServerData";
import { Asset } from "@/lib/market";
import { Alerts, NewsAlert, kindInfo, ownFalls } from "@/lib/news";
import { readList, saveList } from "@/lib/storage";

const SEEN = "seen-news";
const KEEP_SEEN = 200;
const EVERY = 2 * 60_000;
const isId = (id: unknown): id is string => typeof id === "string";

/** Messages of the computer itself work only in desktop browsers. Phones need an installed app with a push service. */
const canNotify = () => typeof Notification !== "undefined" && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
const permission = () => (canNotify() ? Notification.permission : "denied");

const MAX_MESSAGES = 3;

/** A message of the computer, only when the user allowed it and is not looking at the app. */
function notify(title: string, body: string, tag: string, onClick: () => void) {
  if (!document.hidden || permission() !== "granted") return;
  try {
    const message = new Notification(title, { body, tag, icon: "/icon-512.png" });
    message.onclick = () => { window.focus(); onClick(); message.close(); };
  } catch {
    // This browser does not allow it. The message inside the app is still there.
  }
}

/** The important news for the bell. A message appears only for news that arrives while the app is open. */
export const isDesktopOn = () => permission() === "granted";

/** starred: ids with a star. own: warnings about My Stocks, made in the browser. */
export function useImportantNews(assets: Asset[], starred: Set<string>, own: NewsAlert[], onOpen: (alert: NewsAlert) => void) {
  const [desktop, setDesktop] = useState<NotificationPermission>(permission);
  const { data } = useServerData<Alerts>("/api/alerts", EVERY, desktop === "granted");
  const [seen, setSeen] = useState<string[]>(() => readList<string>(SEEN, isId));
  const known = useRef<Set<string> | null>(null);
  const open = useRef(onOpen);
  open.current = onOpen;

  const previous = useRef<NewsAlert[]>([]);
  const alerts = useMemo(() => {
    // The same fall can come from the server and from My Stocks. It has the same id, so it is shown once.
    const all = new Map([...(data?.alerts ?? []), ...ownFalls(assets, starred, Date.now()), ...own].map((a) => [a.id, a]));
    const next = [...all.values()].sort((a, b) => b.time - a.time);
    // Prices change every minute. Keep the same list when the alerts did not.
    if (next.map((a) => a.id + a.title).join() !== previous.current.map((a) => a.id + a.title).join()) previous.current = next;
    return previous.current;
  }, [assets, starred, own, data]);

  useEffect(() => {
    if (!data || data.refreshing || !assets.length) return;
    // What is there when you open the app only gets a number on the bell.
    const isFirst = known.current === null;
    known.current ??= new Set();
    const fresh = alerts.filter((alert) => !known.current!.has(alert.id));
    for (const alert of fresh) known.current.add(alert.id);
    const news = isFirst ? [] : fresh.filter((alert) => !seen.includes(alert.id));
    if (news.length > MAX_MESSAGES) { // one message is enough, the bell has the list
      toast(`${news.length} new warnings`, { description: "Open the bell at the top to see them.", duration: 12_000 });
      notify("MarketPulse", `${news.length} new warnings`, "many", () => {});
      return;
    }
    for (const alert of news) {
      const { name } = kindInfo(alert.kind);
      toast(alert.title, { description: `${name} · ${alert.source}`, duration: 12_000, action: { label: "Open", onClick: () => open.current(alert) } });
      notify(name, alert.title, alert.id, () => open.current(alert));
    }
  }, [alerts, assets.length, data, seen]);

  const unseen = useMemo(() => alerts.filter((a) => !seen.includes(a.id)).map((a) => a.id), [alerts, seen]);
  const markSeen = useCallback(() => {
    if (!unseen.length) return;
    setSeen((old) => {
      const next = [...unseen, ...old].slice(0, KEEP_SEEN);
      saveList(SEEN, next);
      return next;
    });
  }, [unseen]);

  const askDesktop = useCallback(async () => {
    try {
      setDesktop(await Notification.requestPermission());
    } catch {
      setDesktop("denied");
    }
  }, []);

  return { alerts, unseen, markSeen, canAskDesktop: canNotify() && desktop === "default", askDesktop };
}
