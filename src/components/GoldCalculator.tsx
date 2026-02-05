 import { useState } from "react";
 import { Button } from "@/components/ui/button";
 import { Input } from "@/components/ui/input";
 import { Card } from "@/components/ui/card";
 import { Calculator } from "lucide-react";
 
 interface GoldCalculatorProps {
   goldPrice24K: number;
 }
 
 export const GoldCalculator = ({ goldPrice24K }: GoldCalculatorProps) => {
   const [mode, setMode] = useState<"weight" | "amount">("weight");
   const [inputValue, setInputValue] = useState("10");
   const [result, setResult] = useState<string | null>(null);
 
   const handleCalculate = () => {
     const value = parseFloat(inputValue);
     if (isNaN(value) || value <= 0) {
       setResult("Please enter a valid number");
       return;
     }
 
     if (mode === "weight") {
       const totalPrice = value * goldPrice24K;
       setResult(`Total: ₹${totalPrice.toLocaleString('en-IN')}`);
     } else {
       const grams = value / goldPrice24K;
       setResult(`Weight: ${grams.toFixed(3)} grams`);
     }
   };
 
   return (
     <Card className="bg-card border-l-4 border-l-primary p-4 md:p-6">
       <div className="flex items-center gap-2 mb-4">
         <Calculator className="h-5 w-5 text-primary" />
         <h3 className="font-bold text-lg text-foreground">Gold Rate Calculator</h3>
       </div>
 
       <div className="space-y-4">
         {/* Mode Toggle */}
         <div className="flex rounded-lg overflow-hidden border border-border">
           <button
             onClick={() => { setMode("weight"); setResult(null); }}
             className={`flex-1 py-2 px-4 text-sm font-medium transition-all ${
               mode === "weight"
                 ? "bg-primary text-primary-foreground"
                 : "bg-card text-foreground hover:bg-muted"
             }`}
           >
             Weight
           </button>
           <button
             onClick={() => { setMode("amount"); setResult(null); }}
             className={`flex-1 py-2 px-4 text-sm font-medium transition-all ${
               mode === "amount"
                 ? "bg-primary text-primary-foreground"
                 : "bg-card text-foreground hover:bg-muted"
             }`}
           >
             Amount
           </button>
         </div>
 
         {/* Input */}
         <div className="flex gap-2">
           <Input
             type="number"
             value={inputValue}
             onChange={(e) => { setInputValue(e.target.value); setResult(null); }}
             placeholder={mode === "weight" ? "Enter grams" : "Enter amount"}
             className="flex-1 bg-background border-border"
           />
           <span className="flex items-center px-3 bg-muted rounded-md text-sm text-muted-foreground">
             {mode === "weight" ? "Grams" : "₹"}
           </span>
         </div>
 
         {/* Calculate Button */}
         <Button
           onClick={handleCalculate}
           className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
         >
           Calculate
         </Button>
 
         {/* Result */}
         {result && (
           <div className="p-3 bg-primary/10 rounded-lg text-center">
             <p className="font-bold text-lg text-primary">{result}</p>
           </div>
         )}
       </div>
     </Card>
   );
 };