import { SECTOR_NAMES, SectorId } from "@/lib/portfolio";

// Fund Overlap: how much of two funds is really the same shares.

export interface Share { id: string; name: string; industry: string; isForeign: boolean; weight: number }
export interface FundShares {
  code: number;
  name: string;
  plan: string;
  category: string;
  /** Null: this fund is not in the collection. */
  holdings: { month: string; source: string | null; hedged: number; shares: Share[] } | null;
}

/** For every share the smaller of the two weights counts: 8% and 5% have 5% in common. */
export function overlapOf(a: Share[], b: Share[]) {
  const weights = new Map(b.map((s) => [s.id, s.weight]));
  let percent = 0;
  let count = 0;
  for (const share of a) {
    const other = weights.get(share.id);
    if (other === undefined) continue;
    percent += Math.min(share.weight, other);
    count++;
  }
  return { percent, count };
}

export interface CommonShare { id: string; name: string; weights: number[]; common: number }

/** Shares that are in at least two of the funds, the biggest common part first. */
export function commonShares(funds: Share[][]): CommonShare[] {
  const all = new Map<string, CommonShare>();
  funds.forEach((shares, i) => {
    for (const share of shares) {
      const row = all.get(share.id) ?? { id: share.id, name: share.name, weights: funds.map(() => 0), common: 0 };
      row.weights[i] = share.weight;
      all.set(share.id, row);
    }
  });
  return [...all.values()]
    .map((row) => ({ ...row, common: [...row.weights].sort((a, b) => b - a)[1] ?? 0 })) // the second biggest: at least two funds have this much
    .filter((row) => row.common > 0)
    .sort((a, b) => b.common - a.common);
}

/** What you really own when the same money goes into every fund. */
export function together(funds: Share[][]) {
  const all = new Map<string, { id: string; name: string; weight: number }>();
  for (const shares of funds) for (const { id, name, weight } of shares) all.set(id, { id, name: all.get(id)?.name ?? name, weight: (all.get(id)?.weight ?? 0) + weight / funds.length });
  return [...all.values()].sort((a, b) => b.weight - a.weight);
}

// The industry names in the files of the fund houses (from AMFI) -> the sector names of our app. The order matters.
const INDUSTRIES: [RegExp, SectorId][] = [
  [/\bbanks\b/, "banks"], [/pharma|health/, "health"], [/\bauto|commercial & construction vehicles/, "auto"], [/^it\b|software/, "tech"],
  [/finance|financial|capital markets|insurance/, "finance"], [/retail|leisure|consumer services/, "retail"], [/consumer durables/, "durables"],
  [/transport|commercial services/, "transport"], [/petroleum|^oil|^gas|fuels/, "energy"], [/power|utilities/, "power"],
  [/telecom|entertainment|media|printing/, "telecom"], [/realty/, "property"], [/cement/, "cement"], [/chemical|fertili/, "chemicals"],
  [/metal|mining/, "metals"], [/food|beverage|fmcg|personal|household|tobacco/, "daily"], [/textile/, "textiles"],
  [/industrial|electrical|aerospace|construction/, "industry"], [/diversified|paper/, "misc"],
];
const WORLD = "Companies outside India";

export function sectorName(share: Pick<Share, "industry" | "isForeign">) {
  if (share.isForeign) return WORLD;
  const industry = share.industry.toLowerCase().replace(/ and /g, " & ");
  return SECTOR_NAMES[INDUSTRIES.find(([pattern]) => pattern.test(industry))?.[1] ?? "unknown"];
}

/** The part of each fund in each sector, the biggest sector first. */
export function sectorRows(funds: Share[][]) {
  const rows = new Map<string, number[]>();
  funds.forEach((shares, i) => {
    for (const share of shares) {
      const name = sectorName(share);
      if (!rows.has(name)) rows.set(name, funds.map(() => 0));
      rows.get(name)![i] += share.weight;
    }
  });
  return [...rows].map(([name, weights]) => ({ name, weights })).sort((a, b) => Math.max(...b.weights) - Math.max(...a.weights));
}

/** Our own words. There is no official limit. */
export function verdictOf(percent: number) {
  if (percent < 20) return { level: "low", title: "Very different", text: "These funds own mostly different shares. Together they spread your money well." } as const;
  if (percent < 40) return { level: "some", title: "Some of the same", text: "That is common for Indian funds, because all of them like the big banks. The second fund still adds new companies." } as const;
  if (percent < 60) return { level: "much", title: "A lot of the same", text: "About half of the second fund is a copy of the first. It adds only a little safety." } as const;
  return { level: "high", title: "Almost the same fund", text: "You own nearly the same shares twice. When one falls, the other falls too, so the second fund hardly helps." } as const;
}
