import { Asset } from "@/lib/market";
import { TOP_FUNDS } from "../../server/topfunds.js";
import { Holding, isFund, rupeeRate, valueOf } from "@/lib/stocks";

// How the money is spread. Only shares and units that were really bought are counted.
// Indian companies are in the sector that NSE gives them. Banks and jewellery get their own group, as on Groww.

export const SECTOR_NAMES = {
  banks: "Banks", finance: "Finance & Insurance", tech: "Technology", chips: "Chips & Storage", health: "Pharma & Health", auto: "Automobile", transport: "Transport & Services", energy: "Oil & Gas", power: "Power & Utilities",
  metals: "Metals & Mining", chemicals: "Chemicals", daily: "Daily Goods (FMCG)", jewellery: "Jewellery & Watches", durables: "Consumer Durables", retail: "Retail, Food & Travel", textiles: "Clothes & Textiles",
  industry: "Engineering & Defence", cement: "Cement & Building Materials", property: "Real Estate", telecom: "Telecom & Media", space: "Space", gold: "Gold & Silver", bonds: "Bonds", arbitrage: "Arbitrage funds", crypto: "Crypto",
  mixed: "Many sectors (funds)", misc: "Other sectors", unknown: "Sector not known",
} as const;
export type SectorId = keyof typeof SECTOR_NAMES;

/** Our own lists (Nifty 100, US companies, US funds, mutual funds) -> one name for the same thing everywhere. */
const OURS: Record<string, SectorId> = {
  banks: "banks", it: "tech", auto: "auto", pharma: "health", "oil-gas": "energy", finance: "finance", power: "power", metals: "metals", fmcg: "daily", durables: "durables", shopping: "retail", engineering: "industry", cement: "cement",
  telecom: "telecom", transport: "transport", chemicals: "chemicals", tech: "tech", chips: "chips", storage: "chips", space: "space", internet: "telecom", health: "health", daily: "daily", energy: "energy", industry: "industry", others: "power",
  "etf-large": "mixed", "etf-nasdaq": "tech", "etf-mid": "mixed", "etf-small": "mixed", "etf-banks": "banks", "etf-health": "health", "etf-energy": "energy", "etf-gold": "gold", "etf-style": "mixed", "etf-sectors": "mixed", "etf-space": "space",
  "etf-world": "mixed", "etf-bonds": "bonds", "etf-crypto": "crypto",
};
/** Companies that share a page with another sector. */
const EXACT: Record<string, SectorId> = { dlf: "property", "us-lin": "chemicals", "us-amt": "property" };
const FUND_GROUP: Record<string, SectorId> = { banks: "banks", tech: "tech", health: "health", infra: "industry", factory: "industry", consumer: "daily", auto: "auto", gold: "gold", bonds: "bonds", liquid: "bonds", arbitrage: "arbitrage" };
const GROUP_OF_FUND = new Map((TOP_FUNDS as [number, string, string][]).map(([code, , group]) => [String(code), group]));

/** The sector names of NSE, for Indian companies that people add. */
const NSE: Record<string, SectorId> = {
  "Automobile and Auto Components": "auto", "Capital Goods": "industry", Chemicals: "chemicals", Construction: "industry", "Construction Materials": "cement", "Consumer Durables": "durables", "Consumer Services": "retail",
  Diversified: "misc", "Fast Moving Consumer Goods": "daily", "Forest Materials": "misc", "Information Technology": "tech", "Media Entertainment & Publication": "telecom", "Metals & Mining": "metals",
  "Oil Gas & Consumable Fuels": "energy", Power: "power", Realty: "property", Services: "transport", Telecommunication: "telecom", Textiles: "textiles",
};
/** The sector names of Yahoo, for foreign companies and small Indian ones. */
const YAHOO: Record<string, SectorId> = {
  "Financial Services": "finance", Technology: "tech", Healthcare: "health", "Consumer Cyclical": "retail", "Consumer Defensive": "daily", Energy: "energy", Utilities: "power", "Basic Materials": "metals",
  Industrials: "industry", "Real Estate": "property", "Communication Services": "telecom",
};
const byIndustry: [RegExp, SectorId][] = [
  [/bank/i, "banks"], [/semiconductor|computer hardware|storage/i, "chips"], [/airline|railroad|trucking|marine|airport|freight/i, "transport"], [/auto/i, "auto"], [/building|cement/i, "cement"],
  [/chemical|agricultural inputs/i, "chemicals"], [/furnishings|footwear|consumer electronics/i, "durables"], [/apparel manufacturing|textile/i, "textiles"], [/residential construction/i, "property"],
];
/** NSE and Yahoo have no sector for jewellery, only wider ones. */
const isJewellery = (asset: Asset, sector: string, industry: string) =>
  asset.id === "titan" || (/^consumer (durables|cyclical)$/i.test(sector) && (/jewel|diamonds?\b|\bgold\b/i.test(asset.name) || (/luxury/i.test(industry) && !asset.id.endsWith(".US"))));

/** For funds and ETFs the name is the best hint. */
const byName: [RegExp, SectorId][] = [
  [/\barbitrage/i, "arbitrage"],
  [/\b(gold|silver)/i, "gold"], [/\b(liquid|gilt|bonds?|debt|overnight|money market|g-?sec|sdl|treasury|duration|credit risk)\b/i, "bonds"], [/\bbitcoin|ethereum|crypto\b/i, "crypto"], [/\bbank/i, "banks"],
  [/\bfinancial/i, "finance"], [/\b(technology|digital|it bees|nifty it|nasdaq)\b/i, "tech"], [/\b(pharma|health)/i, "health"], [/\bauto|transport/i, "auto"], [/\b(energy|power)\b/i, "energy"],
  [/\b(fmcg|consumption|consumer)\b/i, "daily"], [/\b(infrastructure|manufacturing|defence)\b/i, "industry"], [/\b(realty|housing)\b/i, "property"], [/\bmetal/i, "metals"],
];
const fromName = (name: string) => byName.find(([pattern]) => pattern.test(name))?.[1];

export function sectorOf(asset: Asset): SectorId {
  if (isFund(asset.id)) {
    const group = GROUP_OF_FUND.get(asset.id.replace(".MF", ""));
    if (group) return FUND_GROUP[group] ?? "mixed";
    return fromName(`${asset.name} ${asset.industry?.split("|")[1] ?? ""}`) ?? "mixed";
  }
  const [sector = "", industry = ""] = (asset.industry ?? "").split("|");
  if (isJewellery(asset, sector, industry)) return "jewellery";
  if (asset.sector) return EXACT[asset.id] ?? OURS[asset.sector] ?? "unknown";
  if (NSE[sector]) return NSE[sector];
  if (sector === "Financial Services" && /\bbank\b/i.test(asset.name)) return "banks"; // before Yahoo has told us more
  if (sector) return byIndustry.find(([pattern]) => pattern.test(industry))?.[1] ?? YAHOO[sector] ?? "unknown";
  if (/\b(etf|bees|fund|index|trust)\b/i.test(asset.name)) return fromName(asset.name) ?? "mixed";
  return "unknown";
}

const TYPES = { india: "Indian shares", world: "Foreign shares", etf: "ETFs", fund: "Mutual funds" } as const;
type TypeId = keyof typeof TYPES;

function typeOf(asset: Asset): TypeId {
  if (isFund(asset.id)) return "fund";
  if (asset.sector?.startsWith("etf-") || (!asset.sector && asset.industry === "" && /\b(etf|bees|fund|index|trust)\b/i.test(asset.name))) return "etf";
  return asset.category === "us-stocks" ? "world" : "india";
}

export interface Slice {
  id: string;
  name: string;
  value: number;
  percent: number;
  holdings: string[];
}

export interface Spread {
  total: number;
  sectors: Slice[];
  types: Slice[];
  /** The biggest single company or fund. */
  biggest: { name: string; percent: number; isMixed: boolean } | null;
  count: number;
  /** Bought, but without a price or exchange rate right now. */
  missing: number;
}

export function spreadOf(holdings: Holding[], assets: Asset[]): Spread {
  const rows: { name: string; value: number; sector: SectorId; type: TypeId }[] = [];
  let missing = 0;
  for (const holding of holdings) {
    if (!holding.quantity) continue;
    const asset = assets.find((a) => a.id === holding.id);
    const value = valueOf(holding, asset?.price)?.value;
    const rate = rupeeRate(asset, assets);
    if (!asset || value === undefined || rate === null) { missing++; continue; }
    rows.push({ name: asset.name, value: value * rate, sector: sectorOf(asset), type: typeOf(asset) });
  }
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const group = (idOf: (row: (typeof rows)[number]) => string, names: Record<string, string>) => {
    const slices = new Map<string, Slice>();
    for (const row of rows) {
      const id = idOf(row);
      const slice = slices.get(id) ?? { id, name: names[id], value: 0, percent: 0, holdings: [] };
      slices.set(id, { ...slice, value: slice.value + row.value, percent: ((slice.value + row.value) / total) * 100, holdings: [...slice.holdings, row.name] });
    }
    return [...slices.values()].sort((a, b) => b.value - a.value);
  };
  const top = [...rows].sort((a, b) => b.value - a.value)[0];
  return {
    total, missing, count: rows.length,
    sectors: group((row) => row.sector, SECTOR_NAMES),
    types: group((row) => row.type, TYPES),
    biggest: top ? { name: top.name, percent: (top.value / total) * 100, isMixed: top.sector === "mixed" } : null,
  };
}

/** Short facts for beginners. They describe, and never tell what to buy. */
export function factsOf({ sectors, types, biggest, count }: Spread): string[] {
  if (!count) return [];
  if (count === 1) return ["All your money is in one place. When it falls, everything falls."];
  const facts: string[] = [];
  const first = sectors.find((s) => s.id !== "mixed" && s.id !== "unknown");
  const share = (percent: number) => `${Math.round(percent)}%`;
  if (first && first.percent >= 40) facts.push(`${share(first.percent)} of your money is in ${first.name}. Bad news for this sector would hit you hard.`);
  else if (sectors[0].percent < 40 || sectors[0].id === "mixed") facts.push("No single sector has a very big part of your money.");
  if (biggest && biggest.percent >= 40 && !biggest.isMixed) facts.push(`${share(biggest.percent)} is in ${biggest.name} alone.`);
  if (types.length === 1 && types[0].id === "india") facts.push("Everything is in Indian shares, so it all depends on one market.");
  return facts;
}

/** For the ring: at most `most` parts. The small ones become "Others". */
export function foldSlices(slices: Slice[], most: number): Slice[] {
  if (slices.length <= most) return slices;
  const rest = slices.slice(most - 1);
  const add = (key: "value" | "percent") => rest.reduce((sum, s) => sum + s[key], 0);
  return [...slices.slice(0, most - 1), { id: "others", name: "Others", value: add("value"), percent: add("percent"), holdings: rest.flatMap((s) => s.holdings) }];
}
