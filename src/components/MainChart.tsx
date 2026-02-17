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

const timeRanges = ["1D", "1W", "1M", "3M", "1Y", "5Y"] as const;

export const MainChart = ({ asset }: MainChartProps) => {
  const [range, setRange] = useState<typeof timeRanges[number]>("1D");

  const data = useMemo(() => {
    const pointsMap = { "1D": 24, "1W": 168, "1M": 30, "3M": 90, "1Y": 365, "5Y": 1825 };
    const totalPoints = pointsMap[range];
    const displayPoints = Math.min(totalPoints, 120);
    const result = [];
    let price = asset.price * (range === "5Y" ? 0.55 : range === "1Y" ? 0.85 : 0.97);

    for (let i = 0; i < displayPoints; i++) {
      const volatility = range === "5Y" ? 0.015 : range === "1Y" ? 0.01 : 0.008;
      price += price * (Math.random() - 0.47) * volatility;
      const date = new Date();
      if (range === "1D") date.setHours(date.getHours() - (displayPoints - i));
      else date.setDate(date.getDate() - Math.round((totalPoints / displayPoints) * (displayPoints - i)));

      result.push({
        time: range === "1D"
          ? date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
          : range === "5Y" || range === "1Y"
          ? date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" })
          : date.toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
        price: parseFloat(price.toFixed(2)),
      });
    }
    result.push({ time: "Now", price: asset.price });
    return result;
  }, [asset.id, range, asset.price]);

  const isPositive = asset.changePercent >= 0;
  const color = isPositive ? "hsl(142, 71%, 45%)" : "hsl(0, 72%, 51%)";

  // All-time-high from data
  const allTimeHigh = Math.max(...data.map((d) => d.price));

  return (
    <Card className="p-4 md:p-6 bg-card border-border">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            {asset.flag && <span className="text-xl">{asset.flag}</span>}
            <h3 className="text-lg font-bold text-foreground">{asset.name}</h3>
          </div>
          <p className="text-2xl font-bold font-mono text-foreground">
            {asset.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            <span className="text-xs text-muted-foreground ml-1">{asset.unit}</span>
            <span className={`ml-2 text-sm font-semibold ${isPositive ? "text-positive" : "text-negative"}`}>
              {isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%
            </span>
          </p>
          {(range === "5Y" || range === "1Y") && (
            <p className="text-xs text-muted-foreground mt-1 font-mono">
              All-time High ({range}): <span className="text-accent font-semibold">{allTimeHigh.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
            </p>
          )}
        </div>
        <div className="flex gap-1 flex-wrap">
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
              <linearGradient id={`chart-gradient-${asset.id}`} x1="0" y1="0" x2="0" y2="1">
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
              fill={`url(#chart-gradient-${asset.id})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};
