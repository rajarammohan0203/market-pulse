// Yearly take-home pay of a single employee without children. Every rule was read from an official page or from
// PwC Worldwide Tax Summaries in December 2026. Update by hand when a country starts a new tax year.

export interface Pay {
  /** Money taken out, by name. Zero lines are left out. */
  lines: { name: string; amount: number }[];
  net: number;
}

export interface TaxRules {
  /** The tax year of these rules. */
  year: string;
  /** From this day the rules may be old. */
  until: string;
  /** What is counted, and what is not. */
  note: string;
  link: string;
  lines: (gross: number, options: Options) => [name: string, amount: number][];
}

export interface Options {
  /** India: the company takes provident fund out of the salary. */
  pf?: boolean;
}

type Bands = [upTo: number, percent: number][];

/** Each part of the income is taxed with the rate of its own band. */
export function bandTax(income: number, bands: Bands) {
  let from = 0;
  let tax = 0;
  for (const [upTo, percent] of bands) {
    if (income <= from) break;
    tax += ((Math.min(income, upTo) - from) * percent) / 100;
    from = upTo;
  }
  return tax;
}
const over = (value: number, limit: number) => Math.max(0, value - limit);
const up = Infinity;

// ── India, new regime ───────────────────────────────────────

const INDIA: Bands = [[4e5, 0], [8e5, 5], [12e5, 10], [16e5, 15], [20e5, 20], [24e5, 25], [up, 30]];
const SURCHARGES: [above: number, percent: number][] = [[2e7, 25], [1e7, 15], [5e6, 10]];

function indiaTax(gross: number) {
  const income = over(gross, 75_000);
  const slab = bandTax(income, INDIA);
  // No tax up to ₹12 lakh. Just above it, the tax is never more than the part above ₹12 lakh.
  if (income <= 12e5) return 0;
  const base = Math.min(slab, income - 12e5);
  const at = SURCHARGES.findIndex(([above]) => income > above);
  let tax = base;
  if (at >= 0) {
    const [above, percent] = SURCHARGES[at];
    const before = SURCHARGES[at + 1]?.[1] ?? 0;
    const atLimit = bandTax(above, INDIA) * (1 + before / 100);
    tax = Math.min(base * (1 + percent / 100), atLimit + income - above);
  }
  return tax * 1.04; // health and education cess
}

// ── Germany: the formula of the income tax law (§ 32a, 2026) ─

export function germanTax(income: number) {
  const x = Math.floor(income);
  if (x <= 12_348) return 0;
  if (x <= 17_799) { const y = (x - 12_348) / 10_000; return Math.floor((914.51 * y + 1400) * y); }
  if (x <= 69_878) { const z = (x - 17_799) / 10_000; return Math.floor((173.1 * z + 2397) * z + 1034.87); }
  return Math.floor(x <= 277_825 ? 0.42 * x - 11_135.63 : 0.45 * x - 19_470.38);
}

// ── Canada: federal and Ontario ─────────────────────────────

function canada(gross: number): [string, number][] {
  const pension = (Math.min(over(gross, 3500), 71_100) * 5.95) / 100;
  const pension2 = (Math.min(over(gross, 74_600), 10_400) * 4) / 100;
  const jobInsurance = (Math.min(gross, 68_900) * 1.63) / 100;
  const basePension = (pension * 4.95) / 5.95;
  const income = over(gross, pension - basePension + pension2);
  const personal = 16_452 - (Math.min(over(income, 181_440), 77_042) / 77_042) * (16_452 - 14_829);
  const federal = over(bandTax(income, [[58_523, 14], [117_045, 20.5], [181_440, 26], [258_482, 29], [up, 33]]), 0.14 * (personal + Math.min(gross, 1501) + basePension + jobInsurance));
  const basic = over(bandTax(income, [[53_891, 5.05], [107_785, 9.15], [150_000, 11.16], [220_000, 12.16], [up, 13.16]]), 0.0505 * (12_989 + basePension + jobInsurance));
  const health = income <= 20_000 ? 0 : income <= 36_000 ? Math.min(300, 0.06 * (income - 20_000)) : income <= 48_000 ? Math.min(450, 300 + 0.06 * (income - 36_000))
    : income <= 72_000 ? Math.min(600, 450 + 0.25 * (income - 48_000)) : income <= 200_000 ? Math.min(750, 600 + 0.25 * (income - 72_000)) : Math.min(900, 750 + 0.25 * (income - 200_000));
  const ontario = basic + 0.2 * over(basic, 5818) + 0.36 * over(basic, 7446) + health;
  return [["Federal income tax", federal], ["Ontario tax", ontario], ["Pension and job insurance", pension + pension2 + jobInsurance]];
}

// ── Netherlands: box 1 and the two tax credits (Belastingdienst, 2026) ─

function dutchTax(gross: number) {
  const general = gross <= 29_736 ? 3115 : over(3115, 0.06398 * (gross - 29_736));
  const labour = gross <= 11_965 ? 0.08324 * gross : gross <= 25_845 ? 996 + 0.31009 * (gross - 11_965)
    : gross <= 45_592 ? 5300 + 0.0195 * (gross - 25_845) : over(5685, 0.0651 * (gross - 45_592));
  return over(bandTax(gross, [[38_883, 35.75], [78_426, 37.56], [up, 49.5]]), general + labour);
}

const pwc = (country: string) => `https://taxsummaries.pwc.com/${country}/individual/taxes-on-personal-income`;
const NO_TAX = { year: "2026", until: "2028-01-01", lines: () => [] as [string, number][] };

export const TAX_RULES: Record<string, TaxRules> = {
  IND: {
    year: "April 2026 to March 2027", until: "2027-04-01", link: pwc("india"),
    note: "New tax regime, with the ₹75,000 standard deduction, the ₹12 lakh rebate, surcharge and 4% cess. State professional tax (up to ₹2,500 a year) is not counted.",
    lines: (gross, { pf }) => [["Income tax", indiaTax(gross)], ["Provident fund (your savings)", pf ? gross * 0.5 * 0.12 : 0]],
  },
  USA: {
    year: "2026", until: "2027-01-01", link: pwc("united-states"),
    note: "Federal tax only, as in Texas or Florida. Many other states take more: California up to 13.3%. Health insurance is also extra.",
    lines: (gross) => [
      ["Federal income tax", bandTax(over(gross, 16_100), [[12_400, 10], [50_400, 12], [105_700, 22], [201_775, 24], [256_225, 32], [640_600, 35], [up, 37]])],
      ["Social Security and Medicare", Math.min(gross, 184_500) * 0.062 + gross * 0.0145 + over(gross, 200_000) * 0.009],
    ],
  },
  GBR: {
    year: "April 2026 to April 2027", until: "2027-04-06", link: pwc("united-kingdom"), note: "England, Wales and Northern Ireland. Scotland has other rates. A company pension is not counted.",
    lines: (gross) => [
      ["Income tax", bandTax(over(gross, over(12_570, over(gross, 100_000) / 2)), [[37_700, 20], [125_140, 40], [up, 45]])],
      ["National Insurance", bandTax(gross, [[12_570, 0], [50_270, 8], [up, 2]])],
    ],
  },
  CAN: { year: "2026", until: "2027-01-01", link: pwc("canada"), note: "For Ontario (Toronto). Other provinces have other rates.", lines: canada },
  AUS: {
    year: "July 2026 to June 2027", until: "2027-07-01", link: pwc("australia"), note: "For residents. The company pays the pension (super) on top.",
    lines: (gross) => {
      const offset = over(over(700 - 0.05 * Math.min(over(gross, 37_500), 7500), 0.015 * over(gross, 45_000)), 0);
      return [
        ["Income tax", over(bandTax(gross, [[18_200, 0], [45_000, 15], [135_000, 30], [190_000, 37], [up, 45]]), offset)],
        ["Medicare levy", Math.min(gross * 0.02, over(gross, 28_011) * 0.1)],
      ];
    },
  },
  NZL: {
    year: "April 2026 to March 2027", until: "2027-04-01", link: pwc("new-zealand"), note: "KiwiSaver (your own pension savings, from 3%) is not counted.",
    lines: (gross) => [["Income tax", bandTax(gross, [[15_600, 10.5], [53_500, 17.5], [78_100, 30], [180_000, 33], [up, 39]])], ["Accident insurance (ACC)", Math.min(gross, 156_641) * 0.0175]],
  },
  IRL: {
    year: "2026", until: "2027-01-01", link: pwc("ireland"), note: "With the personal and employee tax credits (€4,000 together).",
    lines: (gross) => [
      ["Income tax", over(bandTax(gross, [[44_000, 20], [up, 40]]), 4000)],
      ["Universal Social Charge", gross <= 13_000 ? 0 : bandTax(gross, [[12_012, 0.5], [28_700, 2], [70_044, 3], [up, 8]])],
      ["Social insurance (PRSI)", gross < 352 * 52 ? 0 : gross * 0.042375],
    ],
  },
  DEU: {
    year: "2026", until: "2027-01-01", link: pwc("germany"), note: "Single, no children, public health insurance, no church tax.",
    lines: (gross) => {
      const pension = Math.min(gross, 101_400);
      const health = Math.min(gross, 69_750);
      const income = gross - 1230 - 36 - pension * 0.093 - health * ((0.073 + 0.0145) * 0.96 + 0.024);
      const tax = germanTax(over(income, 0));
      return [
        ["Income tax", tax + Math.min(tax * 0.055, over(tax, 20_350) * 0.119)],
        ["Pension and job insurance", pension * 0.106],
        ["Health and care insurance", health * (0.073 + 0.0145 + 0.024)],
      ];
    },
  },
  NLD: {
    year: "2026", until: "2027-01-01", link: "https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/boxen_en_tarieven/box_1/box_1",
    note: "With the general and the labour tax credit. Health insurance (about €2,000 a year) and a company pension are extra. The lower tax for some workers from abroad (the 30% ruling) is not counted.",
    lines: (gross) => [["Income tax and social insurance", dutchTax(gross)]],
  },
  SGP: {
    year: "2026", until: "2027-01-01", link: pwc("singapore"), note: "For people with a work pass, who live there all year. Citizens and permanent residents also save up to 20% in CPF.",
    lines: (gross) => [["Income tax", bandTax(over(gross, 1000), [[20_000, 0], [30_000, 2], [40_000, 3.5], [80_000, 7], [120_000, 11.5], [160_000, 15], [200_000, 18], [240_000, 19], [280_000, 19.5], [320_000, 20], [500_000, 22], [1e6, 23], [up, 24]])]],
  },
  HKG: {
    year: "April 2026 to March 2027", until: "2027-04-01", link: pwc("hong-kong-sar"), note: "With the basic allowance of HK$145,000.",
    lines: (gross) => {
      const savings = gross < 7100 * 12 ? 0 : Math.min(gross * 0.05, 18_000);
      const income = gross - savings;
      const steps = bandTax(over(income, 145_000), [[50_000, 2], [100_000, 6], [150_000, 10], [200_000, 14], [up, 17]]);
      return [["Salaries tax", Math.min(steps, bandTax(income, [[5e6, 15], [up, 16]]))], ["Pension savings (MPF)", savings]];
    },
  },
  MYS: {
    year: "2026", until: "2027-01-01", link: pwc("malaysia"), note: "For people from other countries, who live there all year and save 2% in EPF. Malaysians save 11%. Small social insurance (up to RM30 a month) is not counted.",
    lines: (gross) => {
      const savings = gross * 0.02;
      const income = over(gross, 9000 + Math.min(savings, 4000));
      const tax = bandTax(income, [[5000, 0], [20_000, 1], [35_000, 3], [50_000, 6], [70_000, 11], [100_000, 19], [400_000, 25], [600_000, 26], [2e6, 28], [up, 30]]);
      return [["Income tax", over(tax, income <= 35_000 ? 400 : 0)], ["Pension savings (EPF)", savings]];
    },
  },
  ARE: { ...NO_TAX, link: pwc("united-arab-emirates"), note: "No income tax. Workers from other countries pay no social insurance." },
  SAU: { ...NO_TAX, link: pwc("saudi-arabia"), note: "No income tax on salaries. Workers from other countries pay no social insurance." },
  QAT: { ...NO_TAX, link: pwc("qatar"), note: "No income tax on salaries." },
  KWT: { ...NO_TAX, link: pwc("kuwait"), note: "No income tax on salaries. Workers from other countries pay no social insurance." },
  OMN: { ...NO_TAX, link: pwc("oman"), note: "No income tax now. From 2028 there is 5% on the part of the income above OMR 42,000." },
  BHR: { ...NO_TAX, link: pwc("bahrain"), note: "No income tax. Workers from other countries pay 1% social insurance.", lines: (gross) => [["Social insurance", gross * 0.01]] },
};

/** Take-home pay for one year, or null for a country without rules here. */
export function takeHome(country: string, gross: number, options: Options = {}): Pay | null {
  const rules = Object.prototype.hasOwnProperty.call(TAX_RULES, country) ? TAX_RULES[country] : null;
  if (!rules || !(gross >= 0) || !Number.isFinite(gross)) return null;
  const lines = rules.lines(gross, options).filter(([, amount]) => amount > 0).map(([name, amount]) => ({ name, amount }));
  return { lines, net: gross - lines.reduce((sum, line) => sum + line.amount, 0) };
}
