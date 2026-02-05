import { useState } from "react";
import { MarketTicker } from "@/components/MarketTicker";
import { Header } from "@/components/Header";
import { PriceCard } from "@/components/PriceCard";
import { MetalTabs } from "@/components/MetalTabs";
import { CitySelector } from "@/components/CitySelector";
import { GoldCalculator } from "@/components/GoldCalculator";
import { PriceChart } from "@/components/PriceChart";
import { TrendingNews } from "@/components/TrendingNews";
import { ArrowLeft, Calendar } from "lucide-react";

// Metal prices data (simulated - in production, fetch from API)
const pricesData = {
  gold: {
    Hyderabad: { "24K": { price: 15442, change: -502 }, "22K": { price: 14155, change: -460 }, "18K": { price: 11582, change: -376 } },
    Mumbai: { "24K": { price: 15450, change: -498 }, "22K": { price: 14162, change: -456 }, "18K": { price: 11588, change: -372 } },
    Delhi: { "24K": { price: 15455, change: -505 }, "22K": { price: 14168, change: -462 }, "18K": { price: 11595, change: -378 } },
    Chennai: { "24K": { price: 15448, change: -500 }, "22K": { price: 14160, change: -458 }, "18K": { price: 11585, change: -374 } },
    Bangalore: { "24K": { price: 15445, change: -503 }, "22K": { price: 14158, change: -461 }, "18K": { price: 11583, change: -377 } },
    Kolkata: { "24K": { price: 15460, change: -495 }, "22K": { price: 14170, change: -454 }, "18K": { price: 11600, change: -370 } },
    Pune: { "24K": { price: 15452, change: -500 }, "22K": { price: 14163, change: -458 }, "18K": { price: 11590, change: -374 } },
    Ahmedabad: { "24K": { price: 15448, change: -502 }, "22K": { price: 14159, change: -460 }, "18K": { price: 11586, change: -376 } },
    Jaipur: { "24K": { price: 15455, change: -498 }, "22K": { price: 14166, change: -456 }, "18K": { price: 11592, change: -372 } },
    Lucknow: { "24K": { price: 15458, change: -505 }, "22K": { price: 14169, change: -462 }, "18K": { price: 11596, change: -378 } },
    Coimbatore: { "24K": { price: 15446, change: -500 }, "22K": { price: 14157, change: -458 }, "18K": { price: 11584, change: -374 } },
    Kochi: { "24K": { price: 15444, change: -503 }, "22K": { price: 14156, change: -461 }, "18K": { price: 11581, change: -377 } },
    Visakhapatnam: { "24K": { price: 15443, change: -501 }, "22K": { price: 14156, change: -459 }, "18K": { price: 11583, change: -375 } },
    Vijayawada: { "24K": { price: 15441, change: -502 }, "22K": { price: 14154, change: -460 }, "18K": { price: 11580, change: -376 } },
    Nagpur: { "24K": { price: 15449, change: -499 }, "22K": { price: 14161, change: -457 }, "18K": { price: 11587, change: -373 } },
  },
  silver: {
    Hyderabad: { "1kg": { price: 300000, change: 1500 }, "100g": { price: 30000, change: 150 }, "10g": { price: 3000, change: 15 } },
    Mumbai: { "1kg": { price: 300200, change: 1480 }, "100g": { price: 30020, change: 148 }, "10g": { price: 3002, change: 15 } },
    Delhi: { "1kg": { price: 300100, change: 1520 }, "100g": { price: 30010, change: 152 }, "10g": { price: 3001, change: 15 } },
    Chennai: { "1kg": { price: 300150, change: 1490 }, "100g": { price: 30015, change: 149 }, "10g": { price: 3002, change: 15 } },
    Bangalore: { "1kg": { price: 300050, change: 1510 }, "100g": { price: 30005, change: 151 }, "10g": { price: 3001, change: 15 } },
    Kolkata: { "1kg": { price: 300250, change: 1470 }, "100g": { price: 30025, change: 147 }, "10g": { price: 3003, change: 15 } },
    Pune: { "1kg": { price: 300100, change: 1500 }, "100g": { price: 30010, change: 150 }, "10g": { price: 3001, change: 15 } },
    Ahmedabad: { "1kg": { price: 300000, change: 1500 }, "100g": { price: 30000, change: 150 }, "10g": { price: 3000, change: 15 } },
    Jaipur: { "1kg": { price: 300080, change: 1490 }, "100g": { price: 30008, change: 149 }, "10g": { price: 3001, change: 15 } },
    Lucknow: { "1kg": { price: 300120, change: 1510 }, "100g": { price: 30012, change: 151 }, "10g": { price: 3001, change: 15 } },
    Coimbatore: { "1kg": { price: 300050, change: 1500 }, "100g": { price: 30005, change: 150 }, "10g": { price: 3001, change: 15 } },
    Kochi: { "1kg": { price: 300030, change: 1495 }, "100g": { price: 30003, change: 150 }, "10g": { price: 3000, change: 15 } },
    Visakhapatnam: { "1kg": { price: 300010, change: 1500 }, "100g": { price: 30001, change: 150 }, "10g": { price: 3000, change: 15 } },
    Vijayawada: { "1kg": { price: 300000, change: 1505 }, "100g": { price: 30000, change: 151 }, "10g": { price: 3000, change: 15 } },
    Nagpur: { "1kg": { price: 300070, change: 1485 }, "100g": { price: 30007, change: 149 }, "10g": { price: 3001, change: 15 } },
  },
  platinum: {
    Hyderabad: { "1g": { price: 3200, change: 25 }, "10g": { price: 32000, change: 250 }, "100g": { price: 320000, change: 2500 } },
    Mumbai: { "1g": { price: 3205, change: 22 }, "10g": { price: 32050, change: 220 }, "100g": { price: 320500, change: 2200 } },
    Delhi: { "1g": { price: 3210, change: 28 }, "10g": { price: 32100, change: 280 }, "100g": { price: 321000, change: 2800 } },
    Chennai: { "1g": { price: 3202, change: 24 }, "10g": { price: 32020, change: 240 }, "100g": { price: 320200, change: 2400 } },
    Bangalore: { "1g": { price: 3198, change: 26 }, "10g": { price: 31980, change: 260 }, "100g": { price: 319800, change: 2600 } },
    Kolkata: { "1g": { price: 3215, change: 20 }, "10g": { price: 32150, change: 200 }, "100g": { price: 321500, change: 2000 } },
    Pune: { "1g": { price: 3203, change: 25 }, "10g": { price: 32030, change: 250 }, "100g": { price: 320300, change: 2500 } },
    Ahmedabad: { "1g": { price: 3200, change: 25 }, "10g": { price: 32000, change: 250 }, "100g": { price: 320000, change: 2500 } },
    Jaipur: { "1g": { price: 3207, change: 23 }, "10g": { price: 32070, change: 230 }, "100g": { price: 320700, change: 2300 } },
    Lucknow: { "1g": { price: 3209, change: 27 }, "10g": { price: 32090, change: 270 }, "100g": { price: 320900, change: 2700 } },
    Coimbatore: { "1g": { price: 3201, change: 24 }, "10g": { price: 32010, change: 240 }, "100g": { price: 320100, change: 2400 } },
    Kochi: { "1g": { price: 3199, change: 25 }, "10g": { price: 31990, change: 250 }, "100g": { price: 319900, change: 2500 } },
    Visakhapatnam: { "1g": { price: 3200, change: 25 }, "10g": { price: 32000, change: 250 }, "100g": { price: 320000, change: 2500 } },
    Vijayawada: { "1g": { price: 3198, change: 26 }, "10g": { price: 31980, change: 260 }, "100g": { price: 319800, change: 2600 } },
    Nagpur: { "1g": { price: 3204, change: 24 }, "10g": { price: 32040, change: 240 }, "100g": { price: 320400, change: 2400 } },
  },
};

type MetalType = "gold" | "silver" | "platinum";
type CityType = keyof typeof pricesData.gold;

const Index = () => {
  const [activeMetal, setActiveMetal] = useState<MetalType>("gold");
  const [selectedCity, setSelectedCity] = useState<CityType>("Hyderabad");

  const today = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const currentPrices = pricesData[activeMetal][selectedCity];
  const priceEntries = Object.entries(currentPrices);

  const getUnit = () => {
    switch (activeMetal) {
      case "gold": return "g";
      case "silver": return priceEntries[0]?.[0].includes("kg") ? "kg" : "g";
      case "platinum": return "g";
      default: return "g";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Scrolling Market Ticker */}
      <MarketTicker />
      
      {/* Header */}
      <Header />

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6 md:py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
          <ArrowLeft className="h-4 w-4" />
          <span className="hover:text-primary cursor-pointer capitalize">{activeMetal} Rates</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Left Column - Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title & Date */}
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-foreground capitalize">
                {activeMetal} Rate in {selectedCity}
              </h1>
              <div className="flex items-center gap-2 mt-2 text-primary">
                <Calendar className="h-4 w-4" />
                <span className="font-medium">{today}</span>
              </div>
            </div>

            {/* Metal Tabs */}
            <MetalTabs activeTab={activeMetal} onTabChange={setActiveMetal} />

            {/* City Selector */}
            <CitySelector 
              value={selectedCity} 
              onChange={(city) => setSelectedCity(city as CityType)} 
            />

            {/* Price Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {priceEntries.map(([karat, data]) => (
                <PriceCard
                  key={karat}
                  karat={`${karat} ${activeMetal.charAt(0).toUpperCase() + activeMetal.slice(1)}`}
                  price={data.price}
                  change={data.change}
                  unit={getUnit()}
                />
              ))}
            </div>

            {/* Description */}
            <div className="prose prose-sm max-w-none text-foreground">
              <p>
                The price of {activeMetal} in {selectedCity} today is{" "}
                <strong>₹{priceEntries[0]?.[1].price.toLocaleString('en-IN')}</strong> per gram for{" "}
                {priceEntries[0]?.[0]} {activeMetal},{" "}
                <strong>₹{priceEntries[1]?.[1].price.toLocaleString('en-IN')}</strong> per gram for{" "}
                {priceEntries[1]?.[0]} {activeMetal}, and{" "}
                <strong>₹{priceEntries[2]?.[1].price.toLocaleString('en-IN')}</strong> per gram for{" "}
                {priceEntries[2]?.[0]} {activeMetal}.
              </p>
              <button className="text-primary hover:underline font-medium mt-2">
                Read More...
              </button>
            </div>

            {/* Price Chart */}
            <PriceChart metal={activeMetal} />
          </div>

          {/* Right Column - Sidebar */}
          <div className="space-y-6">
            {/* Calculator */}
            <GoldCalculator goldPrice24K={pricesData.gold[selectedCity]["24K"].price} />

            {/* Trending News */}
            <TrendingNews />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-ticker text-ticker py-8 mt-12">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm opacity-80">
            © 2026 GoldRates. All prices are indicative and for information purposes only.
          </p>
          <p className="text-xs mt-2 opacity-60">
            Prices updated daily. Last update: {today}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
