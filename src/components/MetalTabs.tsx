 import { Button } from "@/components/ui/button";
 
 interface MetalTabsProps {
   activeTab: "gold" | "silver" | "platinum";
   onTabChange: (tab: "gold" | "silver" | "platinum") => void;
 }
 
 export const MetalTabs = ({ activeTab, onTabChange }: MetalTabsProps) => {
   const tabs = [
     { id: "gold" as const, label: "Gold" },
     { id: "silver" as const, label: "Silver" },
     { id: "platinum" as const, label: "Platinum" },
   ];
 
   return (
     <div className="flex gap-2 flex-wrap">
       {tabs.map((tab) => (
         <Button
           key={tab.id}
           variant={activeTab === tab.id ? "default" : "outline"}
           onClick={() => onTabChange(tab.id)}
           className={`min-w-[80px] md:min-w-[100px] transition-all ${
             activeTab === tab.id
               ? "bg-primary text-primary-foreground shadow-lg"
               : "border-border text-foreground hover:bg-primary/10 hover:border-primary/30"
           }`}
         >
           {tab.label}
         </Button>
       ))}
     </div>
   );
 };