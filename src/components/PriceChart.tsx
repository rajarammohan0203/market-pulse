 import { useState } from "react";
 import {
   LineChart,
   Line,
   XAxis,
   YAxis,
   CartesianGrid,
   Tooltip,
   ResponsiveContainer,
   Area,
   AreaChart,
 } from "recharts";
 import { Card } from "@/components/ui/card";
 import { Button } from "@/components/ui/button";
 import { TrendingUp } from "lucide-react";
 
 // Sample 5-year data
 const generateChartData = (metal: "gold" | "silver" | "platinum") => {
   const basePrice = metal === "gold" ? 5000 : metal === "silver" ? 70000 : 3000;
   const data = [];
   const now = new Date();
   
   for (let i = 60; i >= 0; i--) {
     const date = new Date(now);
     date.setMonth(date.getMonth() - i);
     
     // Simulate price fluctuation with upward trend
     const fluctuation = Math.sin(i * 0.3) * 500 + Math.random() * 300;
     const trend = (60 - i) * (metal === "gold" ? 180 : metal === "silver" ? 4000 : 40);
     const price = Math.round(basePrice + trend + fluctuation);
     
     data.push({
       date: date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
       price,
       fullDate: date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
     });
   }
   
   return data;
 };
 
 interface PriceChartProps {
   metal: "gold" | "silver" | "platinum";
 }
 
 const timeRanges = ["1M", "3M", "6M", "1Y", "5Y"] as const;
 
 export const PriceChart = ({ metal }: PriceChartProps) => {
   const [selectedRange, setSelectedRange] = useState<typeof timeRanges[number]>("5Y");
   const data = generateChartData(metal);
   
   const getFilteredData = () => {
     switch (selectedRange) {
       case "1M": return data.slice(-2);
       case "3M": return data.slice(-4);
       case "6M": return data.slice(-7);
       case "1Y": return data.slice(-13);
       default: return data;
     }
   };
 
   const filteredData = getFilteredData();
   const chartColor = metal === "gold" ? "hsl(38, 92%, 50%)" : metal === "silver" ? "hsl(220, 9%, 46%)" : "hsl(160, 84%, 39%)";
 
   return (
     <Card className="p-4 md:p-6 bg-card border border-border">
       <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
         <div className="flex items-center gap-2">
           <TrendingUp className="h-5 w-5 text-primary" />
           <h3 className="font-bold text-lg text-foreground capitalize">
             {metal} Price History
           </h3>
         </div>
         
         <div className="flex gap-1 flex-wrap">
           {timeRanges.map((range) => (
             <Button
               key={range}
               variant={selectedRange === range ? "default" : "outline"}
               size="sm"
               onClick={() => setSelectedRange(range)}
               className={`text-xs ${
                 selectedRange === range
                   ? "bg-primary text-primary-foreground"
                   : "border-border text-foreground hover:bg-muted"
               }`}
             >
               {range}
             </Button>
           ))}
         </div>
       </div>
 
       <div className="h-[250px] md:h-[300px] w-full">
         <ResponsiveContainer width="100%" height="100%">
           <AreaChart data={filteredData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
             <defs>
               <linearGradient id={`gradient-${metal}`} x1="0" y1="0" x2="0" y2="1">
                 <stop offset="5%" stopColor={chartColor} stopOpacity={0.3} />
                 <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
               </linearGradient>
             </defs>
             <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
             <XAxis 
               dataKey="date" 
               tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
               tickLine={false}
               axisLine={{ stroke: 'hsl(var(--border))' }}
             />
             <YAxis 
               tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
               tickLine={false}
               axisLine={{ stroke: 'hsl(var(--border))' }}
               tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}K`}
               width={55}
             />
             <Tooltip
               contentStyle={{
                 backgroundColor: 'hsl(var(--card))',
                 border: '1px solid hsl(var(--border))',
                 borderRadius: '8px',
                 boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
               }}
               labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 600 }}
               formatter={(value: number) => [`₹${value.toLocaleString('en-IN')}/g`, 'Price']}
               labelFormatter={(label, payload) => payload[0]?.payload?.fullDate || label}
             />
             <Area
               type="monotone"
               dataKey="price"
               stroke={chartColor}
               strokeWidth={2}
               fill={`url(#gradient-${metal})`}
             />
           </AreaChart>
         </ResponsiveContainer>
       </div>
     </Card>
   );
 };