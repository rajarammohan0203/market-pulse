 import { TrendingUp, TrendingDown, Fuel, Droplets, BarChart3, DollarSign, Flame } from "lucide-react";
 
 interface TickerItem {
   label: string;
   value: string;
   change: number;
   icon: React.ReactNode;
 }
 
 const tickerData: TickerItem[] = [
   { label: "Nifty 50", value: "25,624.55", change: -0.59, icon: <BarChart3 className="h-4 w-4" /> },
   { label: "Sensex", value: "83,327.22", change: 0.42, icon: <BarChart3 className="h-4 w-4" /> },
   { label: "22K Gold", value: "₹14,155/g", change: -0.32, icon: <Flame className="h-4 w-4 text-gold" /> },
   { label: "Silver", value: "₹3,00,000/kg", change: 0.18, icon: <Flame className="h-4 w-4 text-silver" /> },
   { label: "Petrol", value: "₹103.54", change: 0, icon: <Fuel className="h-4 w-4" /> },
   { label: "Diesel", value: "₹90.03", change: 0, icon: <Droplets className="h-4 w-4" /> },
   { label: "Crude Oil", value: "$68.11", change: -1.24, icon: <Droplets className="h-4 w-4" /> },
   { label: "USD/INR", value: "₹90.22", change: 0.15, icon: <DollarSign className="h-4 w-4" /> },
   { label: "Coal", value: "$142.50", change: 0.85, icon: <Flame className="h-4 w-4" /> },
 ];
 
 const TickerItemComponent = ({ item }: { item: TickerItem }) => {
   const isPositive = item.change > 0;
   const isNegative = item.change < 0;
   const isNeutral = item.change === 0;
 
   return (
     <div className="flex items-center gap-2 px-4 md:px-6 whitespace-nowrap">
       <span className="opacity-70">{item.icon}</span>
       <span className="font-medium">{item.label}</span>
       <span className="font-semibold">{item.value}</span>
       {!isNeutral && (
         <span className={`flex items-center gap-0.5 text-sm ${isPositive ? 'text-positive' : 'text-negative'}`}>
           {isPositive ? (
             <TrendingUp className="h-3 w-3" />
           ) : (
             <TrendingDown className="h-3 w-3" />
           )}
           {isPositive ? '+' : ''}{item.change}%
         </span>
       )}
     </div>
   );
 };
 
 export const MarketTicker = () => {
   // Duplicate items for seamless loop
   const duplicatedData = [...tickerData, ...tickerData];
 
   return (
     <div className="bg-ticker text-ticker py-2 overflow-hidden">
       <div className="flex animate-ticker hover:pause">
         {duplicatedData.map((item, index) => (
           <TickerItemComponent key={`${item.label}-${index}`} item={item} />
         ))}
       </div>
     </div>
   );
 };