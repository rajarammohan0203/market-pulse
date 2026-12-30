import { memo, useEffect, useRef } from "react";
import { Asset, formatPercent } from "@/lib/market";
import { Sector, sectorDay } from "@/lib/sectors";

interface SectorTabsProps {
  stocks: Asset[];
  sectors: Sector[];
  /** Sector id, or "" for all. */
  selected: string;
  onOpen: (sector: string) => void;
}

/** One button for each sector, with its average change today. Slides sideways on phones. */
export const SectorTabs = memo(({ stocks, sectors, selected, onOpen }: SectorTabsProps) => {
  const tabs = [{ id: "", name: "All" }, ...sectors].map((tab) => ({ ...tab, day: sectorDay(tab.id ? stocks.filter((a) => a.sector === tab.id) : stocks) }));
  const row = useRef<HTMLDivElement>(null);

  const hasPrices = tabs[0].day.average !== null;

  // On phones, slide the open sector into view. Again when prices arrive, because they make the buttons wider.
  useEffect(() => {
    const button = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (row.current && button) row.current.scrollLeft = button.offsetLeft - (row.current.clientWidth - button.offsetWidth) / 2;
  }, [selected, hasPrices]);

  return (
    <div ref={row} role="group" aria-label="Sectors" className="relative -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:px-0">
      {tabs.filter((tab) => tab.day.count > 0).map(({ id, name, day }) => {
        const isSelected = selected === id;
        return (
          <button
            key={id}
            onClick={() => onOpen(id)}
            aria-pressed={isSelected}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${isSelected ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}
          >
            {name}
            {day.average !== null && (
              <span className={`font-mono text-xs font-semibold ${day.average < 0 ? "text-negative" : "text-positive"}`}>{formatPercent(day.average)}</span>
            )}
          </button>
        );
      })}
    </div>
  );
});
SectorTabs.displayName = "SectorTabs";
