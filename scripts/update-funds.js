// Writes server/topfunds.js: the largest mutual funds of each type, from AMFI's official sizes.
// AMFI publishes new sizes every three months. Usage: npm run update:funds
import net from 'node:net';
import { writeFile } from 'node:fs/promises';
import { parseNavs } from '../server/lib.js';

// Node waits only 250 ms per address by default, which is too short for this website on slower networks.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

const PER_GROUP = 6;
const URL_SIZES = 'https://www.amfiindia.com/api/average-aum-schemewise?strType=Categorywise&fyId=1&periodId=1&MF_ID=0';
const URL_NAVS = 'https://portal.amfiindia.com/spages/NAVAll.txt';

const isSector = (c) => /Sectoral|Thematic/i.test(c);
const isDomesticFof = (c) => /FoF Domestic|Fund of Funds Scheme \(Domestic\)/i.test(c);
const isIndex = (c) => /Index Funds/i.test(c) && !/Debt|Hybrid/i.test(c);

// A fund goes to the first group that fits. [group, (category, name) => true or false]
const GROUPS = [
  ['world', (c, n) => /Overseas/i.test(c) || ((isDomesticFof(c) || isSector(c) || isIndex(c)) && /nasdaq|fang|s&p 500|\bUS\b|taiwan|china|global|world/i.test(n))],
  ['gold', (c, n) => isDomesticFof(c) && /gold|silver/i.test(n)],
  ['flexi', (c) => /Flexi Cap/i.test(c)],
  ['large', (c) => /- Large Cap/i.test(c)],
  ['largemid', (c) => /Large & Mid Cap/i.test(c)],
  ['mid', (c) => /- Mid Cap/i.test(c)],
  ['small', (c) => /Small Cap/i.test(c)],
  ['multi', (c) => /Multi Cap/i.test(c)],
  ['elss', (c) => /- ELSS/i.test(c)],
  ['index', (c, n) => isIndex(c) && /nifty|sensex|bse/i.test(n) && !/sdl|ibx|g-sec|gilt|bond|debt/i.test(n)],
  ['banks', (c, n) => isSector(c) && /bank|financial/i.test(n)],
  ['tech', (c, n) => isSector(c) && /technolog|digital/i.test(n)],
  ['health', (c, n) => isSector(c) && /pharma|health/i.test(n)],
  ['infra', (c, n) => isSector(c) && /infra|power|energy|t\.i\.g\.e\.r|build india/i.test(n)],
  ['factory', (c, n) => isSector(c) && /manufactur|defence/i.test(n)],
  ['consumer', (c, n) => isSector(c) && /consum/i.test(n)],
  ['auto', (c, n) => isSector(c) && /transport|automotive/i.test(n)],
  ['hybrid', (c) => /Aggressive Hybrid|Balanced Advantage|Multi Asset/i.test(c)],
  ['arbitrage', (c) => /Arbitrage/i.test(c)],
  ['liquid', (c) => /Liquid Fund|Money Market/i.test(c)],
  ['bonds', (c) => /Corporate Bond|Short Term Fund|Short Duration|Banking and PSU|Gilt/i.test(c) && !/Ultra/i.test(c)],
];

const get = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  return res.text();
};
const [sizes, navs] = await Promise.all([get(URL_SIZES).then(JSON.parse), get(URL_NAVS)]);

// The price file does not say the plan of some funds. AMFI's size list has it inside the full name.
const lines = navs.split(/\r?\n/).map((line) => line.split(';').map((p) => p.trim())).filter((p) => p.length === 8);
const fullName = new Map(sizes.data.flatMap((s) => s.schemes.map((x) => [x.AMFI_Code, x.SchemeNAVName])));
const plans = {};
for (const [code, , , , plan, option] of lines) {
  const full = fullName.get(Number(code)) ?? '';
  if ((plan && option) || !/growth/i.test(full) || /idcw|bonus|unclaimed|eco plan|plan [a-z]\b|retail|institutional|defunct|pf plan/i.test(full)) continue;
  plans[code] = /direct/i.test(full) ? 'Direct' : 'Regular';
}

// Names and plans of every code. The size of a fund is the sum of all its plans.
const nameOf = new Map(lines.map((p) => [Number(p[0]), p[3].replace(/\s+/g, ' ')]));
const direct = new Map();
for (const fund of parseNavs(navs, plans)) if (fund.plan === 'Direct' && !direct.has(nameOf.get(fund.code))) direct.set(nameOf.get(fund.code), fund);

const found = new Map();
for (const { SchemeCat_Desc: category, schemes } of sizes.data) {
  for (const { AMFI_Code: code, AverageAumForTheMonth: size } of schemes) {
    const name = nameOf.get(code);
    const fund = direct.get(name);
    if (!fund) continue;
    const entry = found.get(name) ?? { ...fund, size: 0, group: GROUPS.find(([, fits]) => fits(category, fund.name))?.[0] };
    entry.size += (size.ExcludingFundOfFundsDomesticButIncludingFundOfFundsOverseas + size.FundOfFundsDomestic) / 100; // lakh -> crore
    found.set(name, entry);
  }
}

const rows = GROUPS.flatMap(([group]) => {
  const best = [...found.values()].filter((f) => f.group === group).sort((a, b) => b.size - a.size).slice(0, PER_GROUP);
  if (best.length < 3) throw new Error(`Only ${best.length} funds for "${group}". AMFI may have changed its names. Nothing was changed.`);
  return best.map((f) => [f.code, f.name, group, Math.round(f.size), f.house, f.category]);
});

await writeFile(new URL('../server/topfunds.js', import.meta.url), `// Made by scripts/update-funds.js from AMFI's official fund sizes. Do not edit by hand.
export const TOP_FUNDS_PERIOD = '${sizes.selectedPeriod}';

/** [AMFI code of the Direct Growth plan, name, group, average size in crore rupees, fund company, official category] */
export const TOP_FUNDS = [
${rows.map((row) => `  ${JSON.stringify(row)},`).join('\n')}
];

/** The plan of funds where AMFI's daily price file does not say it. */
export const GROWTH_PLANS = ${JSON.stringify(plans)};
`);
console.log(`Saved ${rows.length} funds, sizes of ${sizes.selectedPeriod}.`);
