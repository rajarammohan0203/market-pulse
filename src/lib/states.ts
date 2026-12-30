import data from "@/data/states.json";
import { BLUES } from "@/lib/economy";
import { Shape } from "@/lib/worldmap";

// Official numbers of the Indian states. They come out once a year, so they are a file and not live.
// How to make the file again: docs/README.md.

export interface State {
  name: string;
  path: string;
  /** Very small ones get a dot too, so that a finger can hit them. */
  dot?: number[];
  people: number;
  /** ₹ crore, prices of that year. The newest year is not the same for every state. */
  gdp?: number;
  gdpYear?: string;
  /** ₹ per person and year. */
  income?: number;
  incomeYear?: string;
  /** Loans of the state government, in % of the GDP of the state. */
  debt?: number;
  literacy: number;
  factories: number;
  /** Everything that the factories made in a year, ₹ crore. */
  output: number;
  /** Biggest factory industries: code and share of `output` in %. */
  top: [code: string, share: number][];
  /** Software sold to other countries, ₹ crore. */
  software?: number;
}

export const STATES = data.states as unknown as Record<string, State>;
export const INDIA_MAP = [0, 0, data.width, data.height] as const;
export const STATE_SHAPES: Shape[] = Object.entries(STATES).map(([code, s]) => ({ code, name: s.name, path: s.path, dot: s.dot ? [s.dot[0], s.dot[1]] : null }));

/** Only real codes: the code can come from the address of the page. */
export const stateOf = (code: string): State | null => (Object.prototype.hasOwnProperty.call(STATES, code) ? STATES[code] : null);

/** The whole country. GDP and income: National Statistics Office. */
export const INDIA = { people: 1_423_435_000, gdp: 34_635_638, gdpYear: "2025-26", income: 192_768, incomeYear: "2024-25", debt: 28.4, literacy: 80.9, factories: 212_990 };

const number = (value: number, digits: number) => value.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const formatPeople = (value: number) => (value >= 1e7 ? `${number(value / 1e7, value >= 1e8 ? 1 : 2)} crore` : `${number(value / 1e5, value >= 1e6 ? 0 : 1)} lakh`);
export const formatCrore = (value: number) => (value >= 1e5 ? `₹${number(value / 1e5, value >= 1e7 ? 0 : 2)} lakh crore` : `₹${number(value, 0)} crore`);
const rupees = (value: number) => (value >= 1e5 ? `₹${number(value / 1e5, 2)} lakh` : `₹${number(value, 0)}`);
export const formatIncome = rupees;
const percent = (value: number) => `${number(value, 1)}%`;

export interface StateMetric {
  id: string;
  name: string;
  /** The small title above the map and the list. */
  title: string;
  about: string;
  value: (state: State, code: string) => number | null | undefined;
  format: (value: number) => string;
  /** The year of the number, when it is not the same for all. */
  year?: (state: State) => string | undefined;
  stops: number[];
  colors: string[];
  labels: string[];
  missing: string;
  /** Page of Indian companies that do this. */
  sector?: [id: string, text: string];
}

const FACTS: StateMetric[] = [
  {
    id: "gdp", name: "GDP", title: "GDP of each state", missing: "No data",
    about: "The value of everything a state makes in one year: farms, factories, shops and services. A state with many people often has a big GDP, so look at income per person too.",
    value: (s) => s.gdp, format: formatCrore, year: (s) => s.gdpYear, colors: BLUES, stops: [50_000, 300_000, 1_000_000, 1_700_000, 2_800_000],
    labels: ["Under ₹50,000 crore", "₹50,000 crore to 3 lakh crore", "₹3 to 10 lakh crore", "₹10 to 17 lakh crore", "₹17 to 28 lakh crore", "Over ₹28 lakh crore"],
  },
  {
    id: "people", name: "Population", title: "People in each state, 2026", missing: "No data",
    about: "The government's estimate for 1 March 2026. It is a calculation from the 2011 census, because the numbers of the new census are not out yet.",
    value: (s) => s.people, format: formatPeople, colors: BLUES, stops: [2e6, 1e7, 3.5e7, 6e7, 1e8],
    labels: ["Under 20 lakh", "20 lakh to 1 crore", "1 to 3.5 crore", "3.5 to 6 crore", "6 to 10 crore", "Over 10 crore"],
  },
  {
    id: "income", name: "Income per person", title: "Average income per person in a year", missing: "No data",
    about: "The income of the whole state divided by all its people, also children. It is an average: most people earn less than this. It shows how rich a state is better than GDP.",
    value: (s) => s.income, format: rupees, year: (s) => s.incomeYear, colors: BLUES, stops: [100_000, 160_000, 220_000, 300_000, 380_000],
    labels: ["Under ₹1 lakh", "₹1 to 1.6 lakh", "₹1.6 to 2.2 lakh", "₹2.2 to 3 lakh", "₹3 to 3.8 lakh", "Over ₹3.8 lakh"],
  },
  {
    id: "loans", name: "State loans", title: "Loans of the state government, March 2025", missing: "No data",
    about: "What the state government owes, compared with the GDP of the state. More loans mean more tax money goes to interest, and less to roads, schools and hospitals. Most union territories get their money from the central government.",
    value: (s) => s.debt, format: (v) => `${number(v, 1)}% of GDP`, colors: BLUES, stops: [20, 27, 32, 37, 42],
    labels: ["Under 20%", "20 to 27%", "27 to 32%", "32 to 37%", "37 to 42%", "Over 42%"],
  },
  {
    id: "literacy", name: "Literacy", title: "People who can read and write, 2023-24", missing: "No data",
    about: "Of all people aged 7 and older, how many can read and write a simple text. From the government's yearly survey of homes, so small states can be a little off.",
    value: (s) => s.literacy, format: percent, colors: BLUES, stops: [76, 80, 84, 88, 93],
    labels: ["Under 76%", "76 to 80%", "80 to 84%", "84 to 88%", "88 to 93%", "Over 93%"],
  },
  {
    id: "factories", name: "Factories", title: "Working factories, 2023-24", missing: "No data",
    about: "Registered factories that worked in 2023-24. Small workshops at home are not counted. The other buttons under \"Industries\" show what the factories make.",
    value: (s) => s.factories, format: (v) => number(v, 0), colors: BLUES, stops: [100, 1000, 5000, 10_000, 18_000],
    labels: ["Under 100", "100 to 1,000", "1,000 to 5,000", "5,000 to 10,000", "10,000 to 18,000", "Over 18,000"],
  },
];

/** Factory industries by their official number (NIC 2008). The ones that people know come first. */
const INDUSTRIES: [code: string, id: string, name: string, about: string, sector?: [string, string]][] = [
  ["29", "cars", "Cars & trucks", "Cars, buses, trucks and their parts.", ["auto", "car and bike companies"]],
  ["10", "food", "Food", "Rice, flour, sugar, milk, oil, tea, fish and packed food.", ["fmcg", "food and daily goods companies"]],
  ["21", "medicine", "Medicines", "Tablets, vaccines and what goes into them.", ["pharma", "medicine and health companies"]],
  ["14", "clothes", "Clothes", "Ready-made garments.", undefined],
  ["13", "textiles", "Textiles", "Yarn, cloth, towels and carpets.", undefined],
  ["15", "leather", "Leather & shoes", "Leather, bags and shoes, also shoes that are not leather.", undefined],
  ["23", "cement", "Cement & glass", "Cement, tiles, bricks, glass and ceramics. The official table has one number for all of them.", ["cement", "cement and property companies"]],
  ["24", "metals", "Steel & metals", "Steel, aluminium, copper and zinc.", ["metals", "metal and mining companies"]],
  ["26", "electronics", "Phones & electronics", "Phones, computers, TVs and electronic parts.", undefined],
  ["20", "chemicals", "Chemicals", "Fertiliser, paint, soap, plastic raw material and other chemicals.", ["chemicals", "chemical companies"]],
  ["19", "fuel", "Petrol & diesel", "Oil refineries. This is where petrol, diesel and gas are made from crude oil.", ["oil-gas", "oil and gas companies"]],
  ["30", "bikes", "Bikes, trains & ships", "Motorbikes, scooters, cycles, railway coaches, ships and aircraft.", ["auto", "car and bike companies"]],
  ["28", "machines", "Machines", "Machines for factories, farms and building, and air conditioners.", ["engineering", "engineering companies"]],
  ["27", "electrical", "Electrical goods", "Motors, cables, batteries, lamps, fans and home machines.", undefined],
  ["22", "plastic", "Plastic & tyres", "Tyres, pipes and plastic goods.", undefined],
  ["17", "paper", "Paper", "Paper and boxes.", undefined],
];

const SHORT = new Map<string, string>(INDUSTRIES.map(([code, , name]) => [code, name]));
const REST: Record<string, string> = { "11": "Drinks", "12": "Tobacco", "16": "Wood", "18": "Printing", "25": "Metal parts", "31": "Furniture", "32": "Jewellery, toys & others" };
export const industryName = (code: string) => SHORT.get(code) ?? REST[code] ?? "Other goods";

const SHARE = { format: (v: number) => (v > 0 && v < 0.1 ? "Under 0.1%" : percent(v)), colors: BLUES, stops: [3, 6, 10, 15, 22], labels: ["Under 3%", "3 to 6%", "6 to 10%", "10 to 15%", "15 to 22%", "Over 22%"] };

const industry = data.industries as unknown as Record<string, { output: number; states: [string, number][] }>;

const MADE: StateMetric[] = [
  {
    id: "software", name: "Software (IT)", title: "Share of India's software exports, 2023-24", missing: "None reported", sector: ["it", "IT companies"],
    about: `Software and IT services sold to other countries by companies in the government's STPI list: ${formatCrore(data.software)} in all. Companies in special economic zones (SEZ) are not in this list, so the real share of Tamil Nadu, Telangana and Maharashtra is bigger.`,
    value: (s) => (s.software === undefined ? null : (s.software / data.software) * 100), ...SHARE,
  },
  ...INDUSTRIES.map(([code, id, name, about, sector]): StateMetric => {
    const shares = new Map(industry[code].states);
    return {
      id, name, sector, title: `${name}: share of what India makes, 2023-24`, missing: "Smaller share",
      about: `${about} All factories of India together made ${formatCrore(industry[code].output)} of it. The official table names only the biggest states, which make 80% or more. The others are grey.`,
      value: (_, state) => shares.get(state), ...SHARE,
    };
  }),
];

export const STATE_GROUPS = [
  { id: "facts", name: "The states", metrics: FACTS },
  { id: "industries", name: "Industries", metrics: MADE },
] as const;
export type StateGroup = (typeof STATE_GROUPS)[number]["id"];

/** From the address of the page. Unknown text opens the first map. */
export function findMetric(id: string): { group: (typeof STATE_GROUPS)[number]; metric: StateMetric } {
  for (const group of STATE_GROUPS) {
    const metric = group.metrics.find((m) => m.id === id);
    if (metric) return { group, metric };
  }
  return { group: STATE_GROUPS[0], metric: FACTS[0] };
}

export const rankStates = (metric: StateMetric) =>
  Object.entries(STATES).map(([code, state]) => ({ code, name: state.name, value: metric.value(state, code) }))
    .filter((row): row is { code: string; name: string; value: number } => row.value !== null && row.value !== undefined)
    .sort((a, b) => b.value - a.value)
    .map((row, i) => ({ ...row, place: i + 1 }));
