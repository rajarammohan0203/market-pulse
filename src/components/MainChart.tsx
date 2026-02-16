import { useState, useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Asset } from "@/hooks/useMarketData";

interface MainChartProps {
  asset: Asset;
}

const timeRanges = ["1D", "1W", "1M", "3M", "1Y"] as const;

export const MainChart = ({ asset }: MainChartProps) => {
  const [range, setRange] = useState<typeof timeRanges[number]>("1D");

  const data = useMemo(() => {
    const points = range === "1D" ? 24 : range === "1W" ? 7 * 24 : range === "1M" ? 30 : range === "3M" ? 90 : 365;
    const result = [];
    let price = asset.price * 0.97;
    for (let i = 0; i < Math.min(points, 100); i++) {
      price += price * (Math.random() - 0.48) * 0.008;
      const date = new Date();
      if (range === "1D") date.setHours(date.getHours() - (points - i));
      else date.setDate(date.getDate() - (points - i));

      result.push({
        time: range === "1D"
          ? date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
          : date.toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
        price: parseFloat(price.toFixed(2)),
      });
    }
    // Add current price as last point
    result.push({
      time: "Now",
      price: asset.price,
    });
    return result;
  }, [asset.id, range, asset.price]);

  const isPositive = asset.changePercent >= 0;
  const color = isPositive ? "hsl(142, 71%, 45%)" : "hsl(0, 72%, 51%)";

  return (
    <Card className="p-4 md:p-6 bg-card border-border">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h3 className="text-lg font-bold text-foreground">{asset.name}</h3>
          <p className="text-2xl font-bold font-mono text-foreground">
            {asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            <span className={`ml-2 text-sm font-semibold ${isPositive ? "text-positive" : "text-negative"}`}>
              {isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%
            </span>
          </p>
        </div>
        <div className="flex gap-1">
          {timeRanges.map((r) => (
            <Button
              key={r}
              size="sm"
              variant={range === r ? "default" : "ghost"}
              onClick={() => setRange(r)}
              className={`text-xs px-3 ${range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {r}
            </Button>
          ))}
        </div>
      </div>

      <div className="h-[280px] md:h-[340px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="chart-gradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 15% 16%)" vertical={false} />
            <XAxis
              dataKey="time"
              tick={{ fontSize: 10, fill: "hsl(215 12% 50%)" }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 10, fill: "hsl(215 12% 50%)" }}
              tickLine={false}
              axisLine={false}
              width={60}
              domain={["auto", "auto"]}
              tickFormatter={(v) =>
                v >= 10000 ? `${(v / 1000).toFixed(0)}K` : v.toFixed(1)
              }
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(220 15% 12%)",
                border: "1px solid hsl(220 15% 20%)",
                borderRadius: "8px",
                fontFamily: "JetBrains Mono, monospace",
                fontSize: "12px",
              }}
              labelStyle={{ color: "hsl(210 20% 92%)", fontWeight: 600 }}
              formatter={(value: number) => [value.toLocaleString("en-IN", { maximumFractionDigits: 2 }), "Price"]}
            />
            <Area
              type="monotone"
              dataKey="price"
              stroke={color}
              strokeWidth={2}
              fill="url(#chart-gradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};
