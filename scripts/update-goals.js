// Writes src/data/goals.json: what monthly investing really gave in the past, for the Goal Planner.
// Shares: UTI Nifty 50 Index Fund (after its yearly fee). Calm part: HDFC Liquid Fund. Prices since April 2006.
// Usage: npm run update:goals
import { writeFile } from 'node:fs/promises';

const SHARES = 100822;
const CALM = 100868;
const MIXES = [0, 20, 40, 60, 80]; // % in shares
const MOST_YEARS = 10; // longer periods overlap too much to say something new

/** The first price of every month: "2006-04" -> price */
async function monthly(code) {
  const res = await fetch(`https://api.mfapi.in/mf/${code}`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`mfapi.in answered HTTP ${res.status} for ${code}`);
  const months = new Map();
  for (const { date, nav } of (await res.json()).data.reverse()) {
    const [, month, year] = date.split('-');
    if (!months.has(`${year}-${month}`) && Number(nav) > 0) months.set(`${year}-${month}`, Number(nav));
  }
  return months;
}

/** HDFC made one unit out of 100 in August 2015, so its price jumped 100 times without any profit. */
const UNIT_CHANGE = 100;
const fairStep = (step) => (step > UNIT_CHANGE * 0.9 ? step / UNIT_CHANGE : step);

/** The return per year that turns 1 rupee a month into this value. */
function yearlyReturn(value, months) {
  let low = -0.2;
  let high = 0.2;
  for (let i = 0; i < 60; i++) {
    const rate = (low + high) / 2;
    const result = Math.abs(rate) < 1e-12 ? months : (((1 + rate) ** months - 1) / rate) * (1 + rate);
    if (result < value) low = rate; else high = rate;
  }
  return ((1 + low) ** 12 - 1) * 100;
}

const [shares, calm] = await Promise.all([monthly(SHARES), monthly(CALM)]);
const months = [...shares.keys()].filter((m) => calm.has(m));
const steps = months.slice(1).map((m, i) => ({ shares: shares.get(m) / shares.get(months[i]), calm: fairStep(calm.get(m) / calm.get(months[i])) }));
const number = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
if (months.length < 240 || number(months.at(-1)) - number(months[0]) !== months.length - 1) throw new Error('A month is missing. Nothing was changed.');
if (steps.some((s) => s.shares < 0.6 || s.shares > 1.4 || s.calm < 0.99 || s.calm > 1.03)) throw new Error('A price jumped in a strange way. Nothing was changed.');

const returns = {};
for (const mix of MIXES) {
  returns[mix] = Array.from({ length: MOST_YEARS }, (_, y) => {
    const length = (y + 1) * 12;
    const results = [];
    for (let start = 0; start + length <= steps.length; start++) {
      let value = 0;
      for (const step of steps.slice(start, start + length)) value = (value + 1) * ((mix * step.shares + (100 - mix) * step.calm) / 100);
      results.push(yearlyReturn(value, length));
    }
    results.sort((a, b) => a - b);
    const at = (part) => Number(results[Math.round(part * (results.length - 1))].toFixed(1));
    return [at(0), at(0.5), at(0.9)];
  });
}
await writeFile(new URL('../src/data/goals.json', import.meta.url), `${JSON.stringify({ from: months[0], to: months.at(-1), returns })}\n`);
console.log(`✅ Saved ${months[0]} to ${months.at(-1)}`);
