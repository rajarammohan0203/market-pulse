import { growthColor, shortPercent } from "@/lib/growth";

interface RangeButtonsProps<T extends string> {
  ranges: readonly T[];
  selected: T;
  onSelect: (range: T) => void;
  /** Growth in % for each range. Empty when we do not know it. */
  growth?: Partial<Record<T, number | null>>;
}

/** Time buttons of a chart, each with its profit or loss. Two rows on phones. */
export const RangeButtons = <T extends string>({ ranges, selected, onSelect, growth }: RangeButtonsProps<T>) => (
  <div role="group" aria-label="Time" className={`grid gap-1 ${ranges.length > 6 ? "grid-cols-4 sm:grid-cols-8" : "grid-cols-3 sm:grid-cols-6"}`}>
    {ranges.map((range) => {
      const value = growth?.[range];
      const isSelected = range === selected;
      return (
        <button
          key={range}
          type="button"
          onClick={() => onSelect(range)}
          aria-pressed={isSelected}
          className={`flex min-h-11 flex-col items-center justify-center rounded-md text-xs font-medium transition-colors ${isSelected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
        >
          {range}
          {growth && (
            <span className={`font-mono text-[11px] font-semibold ${isSelected || typeof value !== "number" ? "" : growthColor(value)}`}>
              {typeof value === "number" ? shortPercent(value) : "–"}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
