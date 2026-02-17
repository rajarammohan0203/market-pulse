import { useState } from "react";
import { TrendingUp, TrendingDown, ArrowUpDown } from "lucide-react";
import { Asset } from "@/hooks/useMarketData";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/Sparkline";

interface GlobalIndicesTabProps {
  assets: Asset[];
  onSelect?: (asset: Asset) => void;
}

type SortKey = "name" | "price" | "changePercent" | "high24h" | "low24h";

export const GlobalIndicesTab = ({ assets, onSelect }: GlobalIndicesTabProps) => {
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(true); }
  };

  const sorted = [...assets].sort((a, b) => {
    const dir = sortAsc ? 1 : -1;
    if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
    return (a[sortKey] - b[sortKey]) * dir;
  });

  const SortHeader = ({ label, field, className = "" }: { label: string; field: SortKey; className?: string }) => (
    <th
      className={`text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider cursor-pointer hover:text-foreground transition-colors whitespace-nowrap ${className}`}
      onClick={() => handleSort(field)}
    >
      <span className="flex items-center gap-1">
        {label}
        <ArrowUpDown className="h-3 w-3 opacity-40" />
      </span>
    </th>
  );

  return (
    <Card className="bg-card border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/30 border-b border-border">
            <tr>
              <SortHeader label="Index Name" field="name" />
              <SortHeader label="Last Traded" field="price" />
              <SortHeader label="Day Change" field="changePercent" />
              <SortHeader label="High" field="high24h" />
              <SortHeader label="Low" field="low24h" />
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Open</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Prev. Close</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((asset) => {
              const isPositive = asset.changePercent >= 0;
              return (
                <tr
                  key={asset.id}
                  onClick={() => onSelect?.(asset)}
                  className={`border-b border-border/30 cursor-pointer hover:bg-muted/20 transition-colors ${
                    asset.flashDirection === "up" ? "flash-positive" : asset.flashDirection === "down" ? "flash-negative" : ""
                  }`}
                >
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{asset.flag}</span>
                      <div>
                        <p className="font-semibold text-sm text-foreground">{asset.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}, {new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-mono font-semibold text-sm text-foreground whitespace-nowrap">
                    {asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`font-mono text-sm font-semibold ${isPositive ? "text-positive" : "text-negative"}`}>
                      {isPositive ? "+" : ""}{asset.change.toFixed(2)} ({isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%)
                    </span>
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {asset.high24h.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {asset.low24h.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {asset.open?.toLocaleString("en-IN", { maximumFractionDigits: 2 }) ?? "-"}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {asset.prevClose?.toLocaleString("en-IN", { maximumFractionDigits: 2 }) ?? "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
