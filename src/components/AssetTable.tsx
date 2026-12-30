import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { Sparkline } from "@/components/Sparkline";
import { ChangeBadge } from "@/components/ChangeBadge";
import { Asset, compareNullable, flashClass, formatMarketCap, formatNumber, isUp } from "@/lib/market";

interface AssetTableProps {
  assets: Asset[];
  onSelect?: (asset: Asset) => void;
}

type SortKey = "pe" | "fee" | "marketCap" | "name" | "price" | "changePercent" | "high24h" | "low24h";

export const AssetTable = ({ assets, onSelect }: AssetTableProps) => {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const hasCompanies = assets.some((a) => a.marketCap !== null);

  const isFunds = assets.some((a) => a.fee !== null) && !assets.some((a) => a.pe !== null);

  // Until a column is clicked, keep the order chosen on the page.
  const sorted = sortKey === null ? assets : [...assets].sort((a, b) => {
    if (sortKey === "name") return a.name.localeCompare(b.name) * (sortAsc ? 1 : -1);
    return compareNullable(a[sortKey], b[sortKey], sortAsc);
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
            <SortHeader label="Day %" field="changePercent" />
            <th className="text-left px-3 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Trend</th>
            <SortHeader label="Day High" field="high24h" />
            <SortHeader label="Day Low" field="low24h" />
            {hasCompanies && (isFunds ? <SortHeader label="Yearly fee" field="fee" /> : <SortHeader label="P/E" field="pe" />)}
            {hasCompanies && <SortHeader label={isFunds ? "Fund size" : "Market cap"} field="marketCap" />}
          </tr>
        </thead>
        <tbody>
          {sorted.map((asset) => {
            return (
              <tr
                key={asset.id}
                onClick={() => onSelect?.(asset)}
                className={`border-t border-border/50 cursor-pointer hover:bg-muted/30 transition-colors ${flashClass(asset)}`}
              >
                <td className="px-3 py-3">
                  <div>
                    <p className="font-semibold text-sm text-foreground">{asset.name}</p>
                    <p className="text-[11px] text-muted-foreground font-mono">{asset.symbol} · {asset.unit}</p>
                  </div>
                </td>
                <td className="px-3 py-3 font-mono font-semibold text-sm text-foreground whitespace-nowrap">
                  {formatNumber(asset.price)}
                </td>
                <td className="px-3 py-3">
                  <div className="inline-flex"><ChangeBadge asset={asset} /></div>
                </td>
                <td className="px-3 py-3">
                  <Sparkline data={asset.sparkline} positive={isUp(asset)} width={72} height={24} />
                </td>
                <td className="px-3 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                  {formatNumber(asset.high24h)}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                  {formatNumber(asset.low24h)}
                </td>
                {hasCompanies && <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{isFunds ? (asset.fee === null ? "—" : `${asset.fee.toFixed(2)}%`) : asset.pe === null ? "—" : asset.pe.toFixed(1)}</td>}
                {hasCompanies && <td className="px-3 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">{asset.marketCap === null ? "—" : formatMarketCap(asset.marketCap, asset.unit)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
