import { ReactNode, useEffect, useRef } from "react";
import { NO_DATA } from "@/lib/economy";

// Shared by the World and the India page.

const Pill = ({ isOn, onClick, children }: { isOn: boolean; onClick: () => void; children: ReactNode }) => (
  <button onClick={onClick} aria-pressed={isOn} className={`min-h-11 shrink-0 rounded-lg border px-3 text-sm font-medium transition-colors ${isOn ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
    {children}
  </button>
);

/** One row that moves sideways on phones, more rows on big screens. */
export const Pills = ({ items, selected, onSelect }: { items: readonly { id: string; name: string }[]; selected: string; onSelect: (id: string) => void }) => {
  // On phones the chosen button can be outside the row.
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    buttons.current?.querySelector("[aria-pressed=true]")?.scrollIntoView?.({ inline: "center", block: "nearest" });
  }, [selected, items]);
  return (
    <div ref={buttons} role="group" aria-label="What to show" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:px-0">
      {items.map((item) => <Pill key={item.id} isOn={item.id === selected} onClick={() => onSelect(item.id)}>{item.name}</Pill>)}
    </div>
  );
};

export const Legend = ({ colors, labels, missing = "No data" }: { colors: string[]; labels: string[]; missing?: string }) => (
  <ul aria-label="Colours" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
    {labels.map((label, i) => (
      <li key={label} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: colors[i] }} />{label}</li>
    ))}
    <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: NO_DATA }} />{missing}</li>
  </ul>
);

export interface RankRow { code: string; name: string; place: number; value: string; note: string; isNegative?: boolean }

export const RankList = ({ rows, selected, onSelect }: { rows: RankRow[]; selected: string; onSelect: (code: string) => void }) => (
  <ol className="grid grid-cols-1 gap-x-6 md:grid-cols-2 2xl:grid-cols-3">
    {rows.map(({ code, name, place, value, note, isNegative }) => (
      <li key={code}>
        <button onClick={() => onSelect(code)} aria-pressed={code === selected} className={`flex min-h-14 w-full items-center gap-3 border-b border-border px-2 py-2 text-left hover:bg-muted/40 ${code === selected ? "bg-muted/60" : ""}`}>
          <span className="w-7 shrink-0 text-right font-mono text-xs text-muted-foreground">{place}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{name}</span>
            {note && <span className="block truncate text-xs text-muted-foreground">{note}</span>}
          </span>
          <span className={`shrink-0 whitespace-nowrap font-mono text-sm font-semibold ${isNegative ? "text-negative" : "text-foreground"}`}>{value}</span>
        </button>
      </li>
    ))}
  </ol>
);

export const FactGrid = ({ rows, className = "" }: { rows: [name: string, value: string][]; className?: string }) => (
  <dl className={`grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 xl:grid-cols-2 ${className}`}>
    {rows.map(([name, value]) => (
      <div key={name} className="min-w-0"><dt className="text-xs text-muted-foreground">{name}</dt><dd className="font-mono text-sm font-semibold text-foreground">{value}</dd></div>
    ))}
  </dl>
);
