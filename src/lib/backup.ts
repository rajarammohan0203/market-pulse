// Everything the user typed lives only in this browser. A small file lets them keep a copy or move to a new phone.

const KEYS = ["my-stocks", "watchlist", "price-alerts", "loans", "wealth", "wealth-history", "goals", "money-check", "fall-rules"];
const APP = "marketpulse";

export function makeBackup(now: number) {
  const data: Record<string, unknown> = {};
  for (const key of KEYS) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (saved !== null) data[key] = saved;
    } catch { /* damaged data is not worth a copy */ }
  }
  return JSON.stringify({ app: APP, savedAt: new Date(now).toISOString(), data });
}

/** Only our own keys are read. Every page checks its own list again when it opens. */
export function readBackup(text: string): { savedAt: string; data: Record<string, unknown> } | null {
  try {
    const file = JSON.parse(text);
    if (file?.app !== APP || typeof file.data !== "object" || !file.data) return null;
    const data = Object.fromEntries(KEYS.filter((key) => typeof file.data[key] === "object" && file.data[key]).map((key) => [key, file.data[key]]));
    return Object.keys(data).length ? { savedAt: String(file.savedAt).slice(0, 10), data } : null;
  } catch {
    return null;
  }
}

export function restoreBackup(data: Record<string, unknown>) {
  for (const key of KEYS) {
    if (key in data) localStorage.setItem(key, JSON.stringify(data[key]));
    else localStorage.removeItem(key);
  }
}
