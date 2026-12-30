import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { Asset, compareNullable, flashClass, formatNumber, formatPercent, isUp } from "@/lib/market";
import { Flag } from "@/components/Flag";
import { Card } from "@/components/ui/card";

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
    if (sortKey === "name") return a.name.localeCompare(b.name) * (sortAsc ? 1 : -1);
    return compareNullable(a[sortKey], b[sortKey], sortAsc);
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
              const isPositive = isUp(asset);
              return (
                <tr
                  key={asset.id}
                  onClick={() => onSelect?.(asset)}
                  className={`border-b border-border/30 cursor-pointer hover:bg-muted/20 transition-colors ${flashClass(asset)}`}
                >
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <Flag code={asset.flag} />
                      <div>
                        <p className="font-semibold text-sm text-foreground">{asset.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {asset.asOf
                            ? `${asset.status === "stale" ? "Old price, " : ""}${new Date(asset.asOf).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`
                            : asset.status === "loading" ? "Loading" : "Unavailable"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-mono font-semibold text-sm text-foreground whitespace-nowrap">
                    {formatNumber(asset.price)}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`font-mono text-sm font-semibold ${isPositive ? "text-positive" : "text-negative"}`}>
                      {asset.change === null ? "—" : `${asset.change > 0 ? "+" : ""}${asset.change.toFixed(2)} (${formatPercent(asset.changePercent)})`}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {formatNumber(asset.high24h)}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {formatNumber(asset.low24h)}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {formatNumber(asset.open)}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {formatNumber(asset.prevClose)}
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
