import { useEffect, useState } from "react";

const QUICK = 3_000; // while the server is still collecting
const AFTER_ERROR = 15_000;

/** An empty address asks nothing. Otherwise: reads one address of our server, and again every few minutes while the page is visible (or always, with whileHidden). */
export function useServerData<T extends { refreshing: boolean }>(url: string, every: number, whileHidden = false) {
  const [data, setData] = useState<T | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
    if (!url) return setData(null);
    const controller = new AbortController();
    let timer: number;
    let isLoading = false;
    let next = 0;

    const load = async () => {
      window.clearTimeout(timer);
      if (isLoading) return;
      isLoading = true;
      let wait = every;
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const answer: T = await res.json();
        if (controller.signal.aborted) return;
        setData(answer);
        setIsFailed(false);
        if (answer.refreshing) wait = QUICK;
      } catch {
        if (controller.signal.aborted) return;
        setIsFailed(true); // the last answer stays on the screen
        wait = AFTER_ERROR;
      }
      isLoading = false;
      next = Date.now() + wait;
      if (whileHidden || !document.hidden) timer = window.setTimeout(load, wait);
    };

    const onVisible = () => {
      window.clearTimeout(timer);
      if ((whileHidden || !document.hidden) && !isLoading) timer = window.setTimeout(load, Math.max(0, next - Date.now()));
    };
    load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, every, whileHidden]);

  return { data, isFailed };
}
