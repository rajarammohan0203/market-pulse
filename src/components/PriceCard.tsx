 import { TrendingUp, TrendingDown } from "lucide-react";
 import { Card } from "@/components/ui/card";
 
 interface PriceCardProps {
   karat: string;
   price: number;
   change: number;
   unit?: string;
 }
 
 export const PriceCard = ({ karat, price, change, unit = "g" }: PriceCardProps) => {
   const isPositive = change > 0;
   const isNegative = change < 0;
 
   return (
     <Card className="price-card p-4 md:p-6 bg-card border border-border hover:border-primary/30">
       <div className="space-y-3">
         <h3 className="text-lg md:text-xl font-semibold text-foreground">
           {karat} <span className="text-muted-foreground font-normal text-sm">/{unit}</span>
         </h3>
         
         <p className="text-2xl md:text-3xl font-bold text-foreground">
           ₹{price.toLocaleString('en-IN')}
         </p>
         
         <div className={`flex items-center gap-1 text-sm font-medium ${
           isPositive ? 'text-positive' : isNegative ? 'text-negative' : 'text-muted-foreground'
         }`}>
           {isNegative && <TrendingDown className="h-4 w-4" />}
           {isPositive && <TrendingUp className="h-4 w-4" />}
           <span>
             {isNegative ? '- ' : isPositive ? '+ ' : ''}₹{Math.abs(change).toLocaleString('en-IN')}
             {isNegative && ' ▼'}
             {isPositive && ' ▲'}
           </span>
         </div>
       </div>
     </Card>
   );
 };