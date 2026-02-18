import { useState, useMemo, useEffect } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Asset } from "@/hooks/useMarketData";
import { Loader2 } from "lucide-react";

interface MainChartProps {
  asset: Asset;
}

const timeRanges = ["1D", "1W", "1M", "3M", "1Y", "2Y", "3Y", "5Y"] as const;

interface ChartPoint {
  time: string;
  price: number;
}

export const MainChart = ({ asset }: MainChartProps) => {
  const [range, setRange] = useState<typeof timeRanges[number]>("1D");
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [isChartLoading, setIsChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  // Fetch historical data when asset or range changes
  useEffect(() => {
    let cancelled = false;
    const fetchChartData = async () => {
      setIsChartLoading(true);
      setChartError(null);

      try {
        const res = await fetch(`http://localhost:3001/api/chart-data/${asset.id}?range=${range}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP ${res.status}`);
        }
        const data = await res.json();

        if (cancelled) return;

        // Format time labels based on range
        const points: ChartPoint[] = data.points.map((p: { time: number; price: number }) => {
          const date = new Date(p.time);
          let timeLabel: string;

          switch (range) {
            case "1D":
              timeLabel = date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
              break;
            case "1W":
              timeLabel = date.toLocaleDateString("en-IN", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
              break;
            case "1M":
            case "3M":
              timeLabel = date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
              break;
            case "1Y":
            case "2Y":
            case "3Y":
              timeLabel = date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
              break;
            case "5Y":
              timeLabel = date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
              break;
            default:
              timeLabel = date.toLocaleDateString("en-IN");
          }

          return { time: timeLabel, price: p.price };
        });

        setChartData(points);
      } catch (err: any) {
        if (!cancelled) {
          setChartError(err.message || "Failed to load chart");
          setChartData([]);
        }
      } finally {
        if (!cancelled) setIsChartLoading(false);
      }
    };

    fetchChartData();
    return () => { cancelled = true; };
  }, [asset.id, range]);

  const isPositive = asset.changePercent >= 0;
  const color = isPositive ? "hsl(142, 71%, 45%)" : "hsl(0, 72%, 51%)";

  // Chart-based high/low
  const chartHigh = chartData.length > 0 ? Math.max(...chartData.map(d => d.price)) : asset.high24h;
  const chartLow = chartData.length > 0 ? Math.min(...chartData.map(d => d.price)) : asset.low24h;

  // Format price with proper currency
  const formatPrice = (value: number) => {
    if (asset.unit.startsWith("₹")) return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    if (asset.unit.startsWith("$")) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
    return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  };

  return (
    <Card className="p-4 md:p-6 bg-card border-border">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            {asset.flag && <span className="text-xl">{asset.flag}</span>}
            <h3 className="text-lg font-bold text-foreground">{asset.name}</h3>
          </div>
          <p className="text-2xl font-bold font-mono text-foreground">
            {formatPrice(asset.price)}
            <span className="text-xs text-muted-foreground ml-1">{asset.unit}</span>
            <span className={`ml-2 text-sm font-semibold ${isPositive ? "text-positive" : "text-negative"}`}>
              {isPositive ? "+" : ""}{asset.changePercent.toFixed(2)}%
            </span>
          </p>

          {/* Stats row */}
          <div className="flex gap-4 mt-2 text-xs font-mono text-muted-foreground flex-wrap">
            <div>
              <span className="opacity-60">Day H:</span>{" "}
              <span className="text-foreground">{formatPrice(asset.high24h)}</span>
            </div>
            <div>
              <span className="opacity-60">Day L:</span>{" "}
              <span className="text-foreground">{formatPrice(asset.low24h)}</span>
            </div>
            {asset.week52High !== null && (
              <div>
                <span className="opacity-60">52W H:</span>{" "}
                <span className="text-accent">{formatPrice(asset.week52High)}</span>
              </div>
            )}
            {asset.week52Low !== null && (
              <div>
                <span className="opacity-60">52W L:</span>{" "}
                <span className="text-negative">{formatPrice(asset.week52Low)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Time range buttons */}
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

      {/* Chart area */}
      {isChartLoading ? (
        <div className="h-[280px] md:h-[340px] w-full flex items-center justify-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading {range} chart data...
        </div>
      ) : chartError ? (
        <div className="h-[280px] md:h-[340px] w-full flex flex-col items-center justify-center text-muted-foreground text-sm">
          <p className="text-negative mb-2">⚠️ {chartError}</p>
          <p className="text-xs">Chart data unavailable for this asset/range</p>
        </div>
      ) : chartData.length < 2 ? (
        <div className="h-[280px] md:h-[340px] w-full flex items-center justify-center text-muted-foreground text-sm">
          📊 No chart data available for this range
        </div>
      ) : (
        <div className="h-[280px] md:h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`chart-gradient-${asset.id}-${range}`} x1="0" y1="0" x2="0" y2="1">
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
                width={65}
                domain={["auto", "auto"]}
                tickFormatter={(v) =>
                  v >= 100000 ? `${(v / 1000).toFixed(0)}K`
                  : v >= 10000 ? `${(v / 1000).toFixed(1)}K`
                  : v >= 1000 ? `${(v / 1000).toFixed(1)}K`
                  : v >= 1 ? v.toFixed(1)
                  : v.toFixed(4)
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
                formatter={(value: number) => [formatPrice(value), "Price"]}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke={color}
                strokeWidth={2}
                fill={`url(#chart-gradient-${asset.id}-${range})`}
              />
            </AreaChart>
          </ResponsiveContainer>

          {/* Period high/low */}
          <div className="flex justify-between text-[10px] font-mono text-muted-foreground mt-2 px-1">
            <span>Period L: <span className="text-negative">{formatPrice(chartLow)}</span></span>
            <span className="opacity-50">{range}</span>
            <span>Period H: <span className="text-positive">{formatPrice(chartHigh)}</span></span>
          </div>
        </div>
      )}
    </Card>
  );
};
