import { useEffect, useState } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import { ASSETS } from "@/lib/market";
import { FoundStock, StockMarket, knownId } from "@/lib/stocks";

interface StockSearchProps {
  query: string;
  /** Companies already on screen, so they are not listed twice. */
  hiddenIds?: string[];
  onPick: (id: string) => void;
  market?: StockMarket;
}

type Result = { query: string; market: StockMarket; items: FoundStock[]; similar: boolean; error?: string };

/** Samsung is in our US list, but the US exchanges do not have it, so their search cannot find it. */
const listedElsewhere = (text: string): FoundStock[] =>
  ASSETS.filter((a) => a.unit === "₩" && a.name.toLowerCase().includes(text.toLowerCase()))
    .map(({ id, symbol, name }) => ({ id, symbol, name, exchange: "Korea Exchange" }));

/** Finds any company on the Indian or US share markets while you type. */
export const StockSearch = ({ query, hiddenIds = [], onPick, market = "IN" }: StockSearchProps) => {
  const text = query.trim();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (text.length < 2) return;
    const controller = new AbortController();
    // Wait until the typing stops, so we do not search for every letter.
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(text)}${market === "US" ? "&market=US" : ""}`, { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setResult({ query: text, market, items: data.items, similar: data.similar });
      } catch (err) {
        if (controller.signal.aborted) return;
        setResult({ query: text, market, items: [], similar: false, error: (err instanceof Error && err.message) || "Search is not available right now." });
      }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [text, market]);

  if (text.length < 2) return null;
  const country = market === "US" ? "US" : "Indian";
  if (result?.query !== text || result.market !== market) {
    return <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Searching {country} companies…</p>;
  }
  if (result.error) return <p className="py-3 text-sm text-muted-foreground">{result.error}</p>;

  const found = market === "US" ? [...listedElsewhere(text), ...result.items] : result.items;
  const items = found.filter((item) => !hiddenIds.includes(knownId(item)));
  if (!items.length) {
    return found.length ? null : (
      <p className="py-3 text-sm text-muted-foreground">No {country} company found for "{text}". Check the spelling, or try the short share name, such as {market === "US" ? "AAPL" : "INFY"}.</p>
    );
  }
  return (
    <section aria-label="Companies found">
      <h3 className="mb-2 text-sm font-semibold text-foreground">{result.similar ? "Did you mean one of these?" : `More on the ${country} share market`}</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {items.map((item) => (
          <li key={item.id}>
            <button onClick={() => onPick(knownId(item))} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-muted/50">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">{item.name}</span>
                <span className="block text-xs text-muted-foreground">{item.symbol} · {item.exchange}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
