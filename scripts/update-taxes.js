// Writes src/data/taxes.json: the main tax rates of each country, from the tables of PwC Worldwide Tax Summaries.
// Usage: npm run update:taxes   (once or twice a year; then read the printed list of rates that need a human)
import { readFile, writeFile } from 'node:fs/promises';

const PAGES = { income: 'personal-income-tax-pit-rates', vat: 'value-added-tax-vat-rates', company: 'corporate-income-tax-cit-rates' };
const file = new URL('../src/data/taxes.json', import.meta.url);
const world = JSON.parse(await readFile(new URL('../src/data/world.json', import.meta.url), 'utf8'));

const NAMES = {
  'Bahamas, The': 'BHS', 'Brunei Darussalam': 'BRN', 'Cameroon, Republic of': 'CMR', "China, People's Republic of": 'CHN', 'Congo, Democratic Republic of the': 'COD', 'Congo, Republic of': 'COG',
  'Czech Republic': 'CZE', 'Hong Kong SAR': 'HKG', "Ivory Coast (Côte d'Ivoire)": 'CIV', 'Korea, Republic of': 'KOR', 'Lao PDR': 'LAO', 'Liberia, Republic of': 'LBR', 'Macau SAR': 'MAC',
  'Namibia, Republic of': 'NAM', 'Palestinian territories': 'PSE', 'Saint Lucia': 'LCA', 'Slovak Republic': 'SVK', 'Uzbekistan, Republic of': 'UZB',
};
// Read by a person, because the table has a sentence there. null: there is no single number for the country.
const BY_HAND = {
  income: { AGO: 25, BIH: 10, CAN: 33, CRI: 25, DNK: 60.5, FIN: 52, GHA: 35, GRL: null, HRV: 36, IND: 39, ISL: 46.3, LBN: 25, LBR: 25, MUS: 35, NOR: 39.8, OMN: 0, PAK: 35, POL: 36, PRT: 53, SEN: 43, SRB: 20, SWE: 52, CHE: null, TTO: 30, MOZ: 32, MEX: 35 },
  vat: { BRA: null, CAN: 5, CHN: 13, COG: 18.9, GHA: 20, GRL: 0, IND: 18, IRQ: null, LBR: 13, MMR: 5, MYS: 10, PAK: 18, PRI: 11.5, TZA: 18, USA: null },
  company: { BHR: 0, BGD: 25, BRA: 34, CAN: 26.5, CHE: null, CHL: 27, DEU: 30, ECU: 25, GTM: 25, IND: 25.2, IRL: 12.5, JAM: 25, JOR: 20, LUX: 23.9, NAM: 30, NGA: 30, USA: 21, BHS: 0, CYM: 0 },
};

const codeOf = new Map([...world.countries.map(([code, name]) => [name, code]), ...Object.entries(NAMES)]);
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&ocirc;/g, 'ô').replace(/&uuml;/g, 'ü').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const taxes = {};
for (const [kind, page] of Object.entries(PAGES)) {
  const res = await fetch(`https://taxsummaries.pwc.com/quick-charts/${page}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`${page}: HTTP ${res.status}`);
  let count = 0;
  for (const [, row] of (await res.text()).matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)) {
    const [first, second] = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((m) => text(m[1]));
    if (!first?.includes('(Last reviewed')) continue;
    const name = first.replace(/\s*\(Last reviewed.*/, '');
    const code = codeOf.get(name);
    if (!code || taxes[code]?.[kind] !== undefined) continue;
    const byHand = BY_HAND[kind][code];
    const number = /^NA\b/.test(second) ? 0 : /^\D{0,60}?(\d+(?:\.\d+)?)/.exec(second)?.[1];
    if (byHand === undefined && !/^(NA|[\d.]+%?)$/.test(second)) console.log(`${kind} ${code}: ${number ?? '?'} from "${second.slice(0, 110)}"`);
    (taxes[code] ??= {})[kind] = byHand !== undefined ? byHand : number === undefined ? null : Number(number);
    count++;
  }
  if (count < 120) throw new Error(`${page}: only ${count} countries. Did the page change?`);
}
const rows = Object.entries(taxes).sort(([a], [b]) => a.localeCompare(b)).map(([code, t]) => `    "${code}": ${JSON.stringify([t.income ?? null, t.vat ?? null, t.company ?? null])}`);
await writeFile(file, `{\n  "checked": "${new Date().toISOString().slice(0, 7)}",\n  "rates": {\n${rows.join(',\n')}\n  }\n}\n`);
console.log(`Saved ${rows.length} countries`);
