import {
  BarChart3, Bitcoin, BookOpen, Briefcase, Blend, Building2, Calculator, DollarSign, Fuel, Gem, Globe, HandCoins, HeartPulse, Landmark, LayoutGrid, LucideIcon, Map, MapPinned, Newspaper, PiggyBank, Plane, ScrollText, Star, Target, Vault, Wallet,
} from "lucide-react";
import { AssetCategory } from "@/lib/market";

export type Section = AssetCategory | "funds" | "bonds" | "india" | "world" | "salary" | "check" | "loans" | "wealth" | "goals" | "overlap" | "offer" | "my-stocks" | "watchlist" | "news" | "learn" | "tools";

export interface NavItem {
  id: Section;
  label: string;
  icon: LucideIcon;
  /** Shown in the bottom bar on phones. The others are under "More". */
  short?: string;
}

/** The groups of the menu, in this order. */
export const NAV_GROUPS: { name: string; items: NavItem[] }[] = [
  {
    name: "My money",
    items: [
      { id: "all", label: "Dashboard", icon: LayoutGrid, short: "Home" },
      { id: "my-stocks", label: "My Stocks", icon: Briefcase, short: "My stocks" },
      { id: "watchlist", label: "Watchlist & Alerts", icon: Star, short: "Starred" },
      { id: "wealth", label: "My Total Wealth", icon: Vault },
      { id: "goals", label: "Goal Planner", icon: Target },
      { id: "check", label: "Money Health Check", icon: HeartPulse },
      { id: "loans", label: "Loan Planner", icon: HandCoins },
    ],
  },
  {
    name: "Invest",
    items: [
      { id: "stocks", label: "Indian Stocks", icon: Building2, short: "Stocks" },
      { id: "us-stocks", label: "US Stocks & ETFs", icon: Landmark },
      { id: "funds", label: "Mutual Funds", icon: PiggyBank },
      { id: "overlap", label: "Fund Overlap", icon: Blend },
      { id: "bonds", label: "Bonds & Repo Rate", icon: ScrollText },
    ],
  },
  {
    name: "Prices",
    items: [
      { id: "indices", label: "Indian Indices", icon: BarChart3 },
      { id: "global-indices", label: "Global Indices", icon: Globe },
      { id: "commodities", label: "Commodities", icon: Gem },
      { id: "currencies", label: "Currencies", icon: DollarSign },
      { id: "crypto", label: "Crypto", icon: Bitcoin },
      { id: "fuel", label: "Fuel", icon: Fuel },
    ],
  },
  {
    name: "Know more",
    items: [
      { id: "india", label: "India & States", icon: MapPinned },
      { id: "world", label: "World Economy", icon: Map },
      { id: "salary", label: "Salary & Tax", icon: Wallet },
      { id: "offer", label: "Foreign Job Offer", icon: Plane },
      { id: "news", label: "Market News", icon: Newspaper },
      { id: "learn", label: "Learn", icon: BookOpen },
      { id: "tools", label: "Calculators", icon: Calculator },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export const labelOf = (id: Section) => NAV_ITEMS.find((item) => item.id === id)?.label ?? "Dashboard";
