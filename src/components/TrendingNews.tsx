 import { Card } from "@/components/ui/card";
 import { Newspaper } from "lucide-react";
 
 const newsItems = [
   {
     title: "Silver Rates Fall First Time In 5 Days; But Silver Prices In Chennai, Hyderabad, Kerala Still Above Rs 4 Lakh",
     date: "5 Feb 2026",
   },
   {
     title: "Gold & Silver Rates Today Live Updates: 10 Grams Gold Price Hits New High",
     date: "5 Feb 2026",
   },
   {
     title: "Why Gold Prices Are Rising: Expert Analysis on Market Trends",
     date: "4 Feb 2026",
   },
   {
     title: "Best Time to Buy Gold? Investment Tips for 2026",
     date: "4 Feb 2026",
   },
 ];
 
 export const TrendingNews = () => {
   return (
     <Card className="bg-card border-l-4 border-l-accent p-4 md:p-6">
       <div className="flex items-center gap-2 mb-4">
         <Newspaper className="h-5 w-5 text-accent" />
         <h3 className="font-bold text-lg text-foreground">Trending News</h3>
       </div>
 
       <div className="space-y-4">
         {newsItems.map((item, index) => (
           <div
             key={index}
             className="pb-3 border-b border-border last:border-0 last:pb-0 cursor-pointer hover:opacity-80 transition-opacity"
           >
             <p className="text-sm text-foreground leading-relaxed line-clamp-2 hover:text-primary transition-colors">
               {item.title}
             </p>
             <p className="text-xs text-muted-foreground mt-1">{item.date}</p>
           </div>
         ))}
       </div>
     </Card>
   );
 };