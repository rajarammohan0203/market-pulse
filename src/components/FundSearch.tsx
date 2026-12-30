import { ReactNode, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { FoundFund, formatNav } from "@/lib/funds";

interface FundSearchProps {
  query: string;
  hiddenCodes?: number[];
  onPick: (fund: FoundFund) => void;
  /** Extra button at the end of a row. */
  renderAction?: (fund: FoundFund) => ReactNode;
}

type Result = { query: string; items: FoundFund[]; similar: boolean; error?: string };

/** Finds any open Indian mutual fund while you type. */
export const FundSearch = ({ query, hiddenCodes = [], onPick, renderAction }: FundSearchProps) => {
  const text = query.trim();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (text.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/funds/search?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (!controller.signal.aborted) setResult({ query: text, items: data.items, similar: data.similar });
      } catch {
        if (!controller.signal.aborted) setResult({ query: text, items: [], similar: false, error: "Search is not available right now." });
      }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [text]);

  if (text.length < 2) return null;
  if (result?.query !== text) {
    return <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Searching mutual funds…</p>;
  }
  if (result.error) return <p className="py-3 text-sm text-muted-foreground">{result.error}</p>;
  const items = result.items.filter((f) => !hiddenCodes.includes(f.code));
  if (!items.length) {
    return <p className="py-3 text-sm text-muted-foreground">No {result.items.length ? "other " : ""}mutual fund found for "{text}". Try fewer words, such as "sbi small". ETFs and closed funds are not here.</p>;
  }
  return (
    <section aria-label="Funds found">
      <h3 className="mb-2 text-sm font-semibold text-foreground">{result.similar ? "Did you mean one of these?" : "Mutual funds found"}</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {items.map((fund) => (
          <li key={fund.code} className="flex items-center gap-2 pr-3 hover:bg-muted/50">
            <button onClick={() => onPick(fund)} className="min-h-12 min-w-0 flex-1 px-4 py-2 text-left">
              <span className="block text-sm font-medium text-foreground">{fund.name}</span>
              <span className="block text-xs text-muted-foreground">{fund.plan} plan · {fund.category} · {formatNav(fund.nav)}</span>
            </button>
            {renderAction?.(fund)}
          </li>
        ))}
      </ul>
    </section>
  );
};
