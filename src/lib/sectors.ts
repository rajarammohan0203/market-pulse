import { Asset } from "@/lib/market";

export interface Sector {
  id: string;
  name: string;
  /** What moves these shares, for beginners. */
  about: string;
}

export const SECTORS: Sector[] = [
  { id: "banks", name: "Banks", about: "Banks earn from loans. Watch RBI interest rates and unpaid loans." },
  { id: "it", name: "IT", about: "These companies sell software services, mostly to the US and Europe. A weaker rupee usually helps them." },
  { id: "auto", name: "Automobile", about: "Cars, bikes, trucks and parts. Watch monthly sales, fuel prices, loan rates and festivals." },
  { id: "pharma", name: "Pharma & Health", about: "Medicines and hospitals. People need them in good and bad times. Watch US drug approvals (FDA)." },
  { id: "oil-gas", name: "Oil, Gas & Coal", about: "Watch the world oil price. High oil helps producers such as ONGC, but can hurt fuel sellers." },
  { id: "finance", name: "Finance & Insurance", about: "Loans, insurance, mutual funds and the stock exchange itself. Watch interest rates." },
  { id: "power", name: "Power", about: "They make and carry electricity. Watch summer demand, coal cost and solar projects." },
  { id: "metals", name: "Metals & Mining", about: "Steel, aluminium, zinc. Prices follow world demand, mainly China, so they go up and down a lot." },
  { id: "fmcg", name: "Daily Goods (FMCG)", about: "Soap, food and drinks that people buy every week. Usually calmer than other sectors." },
  { id: "durables", name: "Jewellery & Home Goods", about: "Jewellery, watches, paint and home machines. NSE calls them Consumer Durables. Watch the gold price, festivals and weddings." },
  { id: "shopping", name: "Retail & Delivery", about: "Shops and delivery apps. They do well when people have extra money to spend." },
  { id: "engineering", name: "Engineering & Defence", about: "Machines, defence, roads and factories. Watch government spending and new orders." },
  { id: "cement", name: "Cement & Property", about: "They grow when homes and roads are being built. Watch home loan rates and the monsoon." },
  { id: "telecom", name: "Telecom", about: "Mobile and internet. Watch recharge prices and debt." },
  { id: "transport", name: "Ports & Airlines", about: "They move goods and people. Watch trade and fuel prices." },
  { id: "chemicals", name: "Chemicals", about: "Glues, explosives and other materials for industry. Watch oil prices, because many inputs come from oil." },
];

export const US_SECTORS: Sector[] = [
  { id: "tech", name: "Technology", about: "Software, computers and cloud. They grow fast, but prices are often high, so bad news hits hard." },
  { id: "chips", name: "Semiconductors & AI", about: "They make or design computer chips, the machines that make chips, or AI itself. Watch AI spending. Prices move sharply." },
  { id: "storage", name: "Memory & Storage", about: "Memory chips, hard disks and storage for data centres. Their prices rise and fall in big waves: when too much is made, profits drop fast." },
  { id: "space", name: "Space", about: "Rockets, satellites and internet from space. Very risky: many of these companies are young and do not earn a profit yet. Watch launches and government orders. Boeing and Lockheed Martin also work in space: see Engineering & Defence." },
  { id: "internet", name: "Internet, Media & Telecom", about: "Search, social media, films and mobile networks. Watch ad spending and the number of paying users." },
  { id: "banks", name: "Banks", about: "Banks earn from loans and deals. Watch US interest rates, set by the Federal Reserve (Fed), and unpaid loans." },
  { id: "finance", name: "Cards & Investing", about: "Payment cards, brokers and money managers. They do well when people spend and markets rise." },
  { id: "health", name: "Health Care", about: "Medicines, devices and insurance. Watch drug approvals (FDA) and US rules on medicine prices." },
  { id: "shopping", name: "Shopping & Travel", about: "Shops, restaurants and travel. Watch how much money people have to spend." },
  { id: "auto", name: "Cars", about: "Watch monthly sales, loan rates and competition in electric cars." },
  { id: "daily", name: "Daily Goods", about: "Food, drinks, soap and tobacco that people buy every week. Usually calmer than other sectors." },
  { id: "energy", name: "Oil & Gas", about: "Watch the world oil price. When oil falls, these shares usually fall too." },
  { id: "industry", name: "Engineering & Defence", about: "Aeroplanes, machines and defence. Watch new orders and government spending." },
  { id: "transport", name: "Transport", about: "Parcels, railways and rides. Watch fuel prices and how much people are buying." },
  { id: "others", name: "Power & Others", about: "Electricity, phone towers and industrial gases. Usually calmer. High interest rates hurt them." },
];

export const US_ETF_GROUPS: Sector[] = [
  { id: "etf-large", name: "S&P 500 & Large Cap", about: "The largest US companies in one fund. SPY, VOO and IVV hold the same companies: compare the yearly fee." },
  { id: "etf-nasdaq", name: "Nasdaq & Technology", about: "Mostly technology companies. They can rise faster than the S&P 500, and fall faster too." },
  { id: "etf-mid", name: "Mid Cap", about: "Medium-size companies. More room to grow than large ones, with more risk." },
  { id: "etf-small", name: "Small Cap", about: "Smaller companies. Bigger possible gains, and bigger risk. High interest rates hurt them more." },
  { id: "etf-banks", name: "Banks & Finance", about: "Many banks in one fund. Watch US interest rates and unpaid loans." },
  { id: "etf-health", name: "Health Care", about: "Many health companies in one fund, so one failed drug matters less." },
  { id: "etf-energy", name: "Energy", about: "Oil and gas. These funds follow the oil price up and down." },
  { id: "etf-gold", name: "Gold & Commodities", about: "Gold, silver and other raw materials. These are world prices in dollars, without Indian taxes and making charges." },
  { id: "etf-style", name: "Growth, Value & Dividend", about: "Funds that choose companies in one style: fast growth, low price, or steady dividends." },
  { id: "etf-sectors", name: "Other Sectors", about: "One fund for one part of the economy. Less spread out than the S&P 500, so more risk." },
  { id: "etf-space", name: "Space", about: "Many space companies in one fund, so one failed rocket matters less. Still risky: most space companies are young." },
  { id: "etf-world", name: "World & India", about: "Companies outside the US. The dollar rate of each country also changes the price." },
  { id: "etf-bonds", name: "Bonds", about: "Loans to governments and companies. They pay interest and are usually calmer than shares. Prices fall when interest rates rise." },
  { id: "etf-crypto", name: "Crypto", about: "Funds that follow Bitcoin or Ethereum. Very risky: they can lose half their value or more." },
];

export interface SectorDay {
  count: number;
  up: number;
  down: number;
  /** Simple average: every company counts the same. Null when there are no prices. */
  average: number | null;
}

export function sectorDay(stocks: Asset[]): SectorDay {
  const changes = stocks.map((a) => a.changePercent).filter((c): c is number => c !== null);
  return {
    count: stocks.length,
    up: changes.filter((c) => c > 0).length,
    down: changes.filter((c) => c < 0).length,
    average: changes.length ? changes.reduce((sum, c) => sum + c, 0) / changes.length : null,
  };
}
