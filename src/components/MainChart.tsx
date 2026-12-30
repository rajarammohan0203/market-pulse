import { useState, useEffect } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Card } from "@/components/ui/card";
import { RangeButtons } from "@/components/RangeButtons";
import { RANGE_WORDS, YEARS, growthColor, perYear } from "@/lib/growth";
import { Asset, formatAxis, formatMarketCap, formatPercent, formatPrice as formatWithUnit } from "@/lib/market";
import { Flag } from "@/components/Flag";
import { Loader2 } from "lucide-react";

interface MainChartProps {
  asset: Asset;
}

const timeRanges = ["1D", "1W", "1M", "3M", "1Y", "2Y", "3Y", "5Y"] as const;

type Range = (typeof timeRanges)[number];

/** Growth over the whole chart. isFull is false when the price history is shorter than the range. */
interface Growth { percent: number; amount: number; from: number; isFull: boolean; low: number; high: number }

/** People buy these, so we can speak of profit and loss. An index or a currency rate only goes up or down. */
const CAN_BUY = ["stocks", "us-stocks", "crypto", "commodities"];

interface ChartPoint {
  time: string;
  price: number;
}

export const MainChart = ({ asset }: MainChartProps) => {
  const [range, setRange] = useState<Range>("1M");
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [returns, setReturns] = useState<Partial<Record<Range, number | null>>>({});
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [isChartLoading, setIsChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // Wait for the price first: on a fresh server the history arrives together with it.
  const isWaiting = asset.status === "loading";

  // Profit or loss for every time button.
  useEffect(() => {
    if (isWaiting) return;
    const controller = new AbortController();
    fetch(`/api/returns/${asset.id}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data?.returns && !controller.signal.aborted) setReturns(data.returns); })
      .catch(() => { /* the buttons simply have no numbers */ });
    return () => controller.abort();
  }, [asset.id, isWaiting]);

  // Fetch historical data when asset or range changes
  useEffect(() => {
    if (isWaiting) return;
    let cancelled = false;
    const fetchChartData = async () => {
      setIsChartLoading(true);
      setChartError(null);
      setNote(null);

      try {
        const res = await fetch(`/api/chart-data/${asset.id}?range=${range}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP ${res.status}`);
        }
        const data = await res.json();

        if (cancelled) return;

        const lastDay = new Date(data.points.at(-1).time);
        const isOldDay = range === "1D" && lastDay.toDateString() !== new Date().toDateString();
        setNote(isOldDay
          ? `Last trading day: ${lastDay.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}`
          : data.note ?? null);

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
        setGrowth(typeof data.growth === "number"
          ? { percent: data.growth, amount: data.points.at(-1).price - data.points[0].price, from: data.points[0].time, isFull: data.isFull, low: data.low, high: data.high }
          : null);
      } catch (err) {
        if (!cancelled) {
          setChartError(err instanceof Error ? err.message : "Failed to load chart");
          setChartData([]);
          setGrowth(null);
        }
      } finally {
        if (!cancelled) setIsChartLoading(false);
      }
    };

    fetchChartData();
    return () => { cancelled = true; };
  }, [asset.id, range, isWaiting]);

  const dayPercent = asset.status === "live" ? asset.changePercent : null;
  const percent = range === "1D" ? dayPercent : growth?.percent ?? null;
  const isPositive = (percent ?? 0) >= 0;
  const color = isPositive ? "hsl(142, 71%, 45%)" : "hsl(0, 72%, 51%)";

  // Chart-based high/low
  const chartHigh = growth ? growth.high : chartData.length > 0 ? Math.max(...chartData.map(d => d.price)) : null;
  const chartLow = growth ? growth.low : chartData.length > 0 ? Math.min(...chartData.map(d => d.price)) : null;

  // Format price with proper currency
  const formatPrice = (value: number | null) => formatWithUnit(value, asset.unit);

  return (
    <Card className="border-0 bg-card p-4 shadow-none md:p-6">
      <div className="flex flex-col gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 pr-10">
            <Flag code={asset.flag} className="h-6" />
            <h3 className="text-lg font-bold text-foreground">{asset.name}</h3>
          </div>
          <p className="text-2xl font-bold font-mono text-foreground">
            {formatPrice(asset.price)}
            {asset.unit.length > 1 && <span className="text-xs text-muted-foreground ml-1">{asset.unit}</span>}
            <span className={`ml-2 text-sm font-semibold ${growthColor(asset.changePercent ?? 0)}`}>
              {asset.status === "live" ? formatPercent(asset.changePercent) : asset.status === "stale" ? "Old price" : ""}
            </span>
          </p>

          {/* Stats row */}
          <div className="flex gap-4 mt-2 text-xs font-mono text-muted-foreground flex-wrap">
            {asset.high24h !== null && (
              <div>
                <span className="opacity-60">Day H:</span>{" "}
                <span className="text-foreground">{formatPrice(asset.high24h)}</span>
              </div>
            )}
            {asset.low24h !== null && (
              <div>
                <span className="opacity-60">Day L:</span>{" "}
                <span className="text-foreground">{formatPrice(asset.low24h)}</span>
              </div>
            )}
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
            {asset.pe !== null && (
              <div><span className="opacity-60">P/E:</span>{" "}<span className="text-foreground">{asset.pe.toFixed(1)}</span></div>
            )}
            {asset.marketCap !== null && (
              <div><span className="opacity-60">{asset.fee === null ? "Market cap:" : "Fund size:"}</span>{" "}<span className="text-foreground">{formatMarketCap(asset.marketCap, asset.unit)}</span></div>
            )}
            {asset.fee !== null && (
              <div><span className="opacity-60">Yearly fee:</span>{" "}<span className="text-foreground">{asset.fee.toFixed(2)}%</span></div>
            )}
          </div>
        </div>

        {/* Time range buttons */}
        <RangeButtons<Range> ranges={timeRanges} selected={range} onSelect={setRange} growth={{ ...returns, "1D": dayPercent }} />

        {/* The answer to "what if I bought it then?" */}
        <div className="min-h-[4.5rem] rounded-lg bg-muted/50 px-4 py-3" aria-live="polite">
          {percent !== null && !isChartLoading && !isWaiting && !chartError && (() => {
            const canBuy = CAN_BUY.includes(asset.category);
            const isShort = range !== "1D" && growth !== null && !growth.isFull;
            const since = isShort ? `since ${new Date(growth.from).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : range === "1D" ? "since the last close" : `in ${RANGE_WORDS[range]}`;
            const start = asset.unit.startsWith("$") ? 1000 : asset.unit === "₩" ? 1_000_000 : 10_000;
            const money = (value: number) => formatWithUnit(Math.round(value), asset.unit);
            return (
              <>
                <p className="text-sm text-foreground">
                  <span className={`font-mono text-lg font-bold ${growthColor(percent)}`}>{formatPercent(percent)}</span>{" "}
                  <span className="font-semibold">{canBuy ? (percent < 0 ? "loss" : "profit") : percent < 0 ? "down" : "up"} {since}</span>
                  {!isShort && YEARS[range] && <span className="text-muted-foreground">, about {formatPercent(perYear(percent, YEARS[range]))} a year</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isShort && "There are no older prices. "}
                  {canBuy && range !== "1D" ? `${money(start)} became about ${money(start * (1 + percent / 100))}. Dividends and taxes are not counted.` : ""}
                </p>
              </>
            );
          })()}
        </div>
      </div>

      {/* Chart area */}
      {isChartLoading || isWaiting ? (
        <div className="h-[280px] md:h-[340px] w-full flex items-center justify-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading {range} chart data...
        </div>
      ) : chartError ? (
        <div className="h-[280px] md:h-[340px] w-full flex flex-col items-center justify-center text-muted-foreground text-sm">
          <p className="px-4 text-center">{chartError}</p>
        </div>
      ) : chartData.length < 2 ? (
        <div className="h-[280px] md:h-[340px] w-full flex items-center justify-center text-muted-foreground text-sm">
          📊 No chart data available for this range
        </div>
      ) : (
        <>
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
                tickFormatter={(v) => formatAxis(v, (chartHigh ?? 0) - (chartLow ?? 0))}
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
                isAnimationActive={false}
                stroke={color}
                strokeWidth={2}
                fill={`url(#chart-gradient-${asset.id}-${range})`}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

          {/* Period high/low */}
          <div className="flex justify-between text-[11px] font-mono text-muted-foreground mt-2 px-1">
            <span>Period L: <span className="text-negative">{formatPrice(chartLow)}</span></span>
            <span className="opacity-50">{range}</span>
            <span>Period H: <span className="text-positive">{formatPrice(chartHigh)}</span></span>
          </div>
        </>
      )}
      {note && !chartError && !isChartLoading && (
        <p className="mt-3 text-xs text-muted-foreground">{note}</p>
      )}
    </Card>
  );
};
