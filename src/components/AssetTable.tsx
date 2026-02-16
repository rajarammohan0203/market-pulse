import { useState } from "react";
import { TrendingUp, TrendingDown, ArrowUpDown } from "lucide-react";
import { Sparkline } from "@/components/Sparkline";
import { Asset } from "@/hooks/useMarketData";

interface AssetTableProps {
  assets: Asset[];
  onSelect?: (asset: Asset) => void;
}

type SortKey = "name" | "price" | "changePercent" | "high24h" | "low24h";

export const AssetTable = ({ assets, onSelect }: AssetTableProps) => {
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sorted = [...assets].sort((a, b) => {
    const dir = sortAsc ? 1 : -1;
    if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
    return (a[sortKey] - b[sortKey]) * dir;
  });

  const SortHeader = ({ label, field }: { label: string; field: SortKey }) => (
    <th
      className="text-left px-3 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider cursor-pointer hover:text-foreground transition-colors whitespace-nowrap"
      onClick={() => handleSort(field)}
    >
      <span className="flex items-center gap-1">
        {label}
        <ArrowUpDown className="h-3 w-3 opacity-40" />
      </span>
    </th>
  );

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full">
        <thead className="bg-muted/50 sticky top-0 z-10">
          <tr>
            <SortHeader label="Asset" field="name" />
            <SortHeader label="Price" field="price" />
            <SortHeader label="24h %" field="changePercent" />
            <th className="text-left px-3 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Trend</th>
            <SortHeader label="24h High" field="high24h" />
            <SortHeader label="24h Low" field="low24h" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((asset) => {
            const isPositive = asset.changePercent >= 0;
            return (
              <tr
                key={asset.id}
                onClick={() => onSelect?.(asset)}
                className={`border-t border-border/50 cursor-pointer hover:bg-muted/30 transition-colors ${
                  asset.flashDirection === "up" ? "flash-positive" : asset.flashDirection === "down" ? "flash-negative" : ""
                }`}
              >
                <td className="px-3 py-3">
                  <div>
                    <p className="font-semibold text-sm text-foreground">{asset.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">{asset.symbol} · {asset.unit}</p>
                  </div>
                </td>
                <td className="px-3 py-3 font-mono font-semibold text-sm text-foreground whitespace-nowrap">
                  {asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </td>
                <td className="px-3 py-3">
                  <span className={`flex items-center gap-1 text-xs font-mono font-semibold ${
                    isPositive ? "text-positive" : "text-negative"
                  }`}>
                    {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%
                  </span>
                </td>
                <td className="px-3 py-3">
                  <Sparkline data={asset.sparkline} positive={isPositive} width={72} height={24} />
                </td>
                <td className="px-3 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                  {asset.high24h.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                  {asset.low24h.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
