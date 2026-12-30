// Checks a running MarketPulse server.
// Usage: node scripts/verify-deployment.js [url]     (default http://localhost:3055)
const BASE = (process.argv[2] || 'http://localhost:3055').replace(/\/$/, '');
const EXPECTED_ASSETS = 347;
let failed = false;

const ok = (msg) => console.log(`✅ ${msg}`);
const warn = (msg) => console.log(`⚠️  ${msg}`);
const fail = (msg) => { failed = true; console.log(`❌ ${msg}`); };
// 90 seconds, because a sleeping Render service needs time to wake up.
const get = (path) => fetch(BASE + path, { signal: AbortSignal.timeout(90_000) });

async function check(name, fn) {
  try { await fn(); } catch (err) { fail(`${name}: ${err.message}`); }
}

console.log(`\nChecking ${BASE}\n`);

await check('Dashboard', async () => {
  const res = await get('/');
  const html = await res.text();
  if (res.ok && html.includes('<title>')) ok('Dashboard page opens');
  else fail(`Dashboard returned HTTP ${res.status}`);
});

await check('Prices', async () => {
  let data;
  for (let i = 0; i < 15; i++) {
    const res = await get('/api/market-data');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    if (!data.refreshing) break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const assets = Object.entries(data.assets);
  const bad = assets.filter(([, a]) => !(a.price > 0)).map(([id]) => id);
  const old = assets.filter(([, a]) => a.stale).map(([id]) => id);
  if (!assets.length) fail('No prices at all');
  else if (assets.length < EXPECTED_ASSETS) warn(`${assets.length} of ${EXPECTED_ASSETS} prices loaded`);
  else ok(`All ${assets.length} prices loaded`);
  if (bad.length) fail(`Wrong price: ${bad.join(', ')}`);
  if (old.length) warn(`Old price: ${old.join(', ')}`);
});

await check('Interest rates and bonds', async () => {
  const { india, us } = await (await get('/api/economy')).json();
  if (!india) fail('No repo rate');
  else ok(`Repo rate ${india.repo}% (${india.source}), ${india.bonds.length} Indian bonds`);
  if (india && !india.bonds.length) warn('No Indian bond yields');
  if (!us) warn('No US yields');
});

await check('World economy', async () => {
  const { year, countries } = await (await get('/api/world')).json();
  const all = Object.values(countries);
  const count = (key) => all.filter((c) => c[key] !== undefined).length;
  if (count('gdp') < 150 || count('gold') < 80) warn(`World: ${count('gdp')} countries with GDP, ${count('gold')} with gold`);
  else ok(`World ${year}: ${count('gdp')} countries with GDP, ${count('gold')} with gold`);
});

await check('Salaries', async () => {
  const { countries, year } = await (await get('/api/salary')).json();
  const list = Object.values(countries);
  const live = list.filter((c) => c.rate).length;
  if (list.length < 150 || live < 120) warn(`Salaries: ${list.length} countries, ${live} with a live exchange rate`);
  else ok(`Salaries ${year}: ${list.length} countries, ${live} with a live exchange rate`);
});

await check('News', async () => {
  const { items } = await (await get('/api/news')).json();
  const topics = new Set(items.flatMap((i) => i.topics));
  const sources = new Set(items.map((i) => i.source));
  if (items.length) ok(`${items.length} news headlines, ${topics.size} topics, ${sources.size} publishers`);
  else warn('No news right now');
  if (items.some((i) => !i.link.startsWith('https://'))) fail('News: a link is not https');
});

await check('Important news', async () => {
  const { alerts } = await (await get('/api/alerts')).json();
  ok(`${alerts.length} important news for the bell`);
  for (const a of alerts) console.log(`     ${a.kind}: ${a.title} (${a.source})`);
});

await Promise.all(['xau', 'xag', 'platinum', 'nifty50', 'usd-inr', 'rub-inr', 'petrol', 'reliance', 'btc', 'us-aapl', 'us-qqq', 'us-asml', 'samsung', 'krw-inr'].map((id) =>
  check(`${id} chart`, async () => {
    const res = await get(`/api/chart-data/${id}?range=1Y`);
    const data = await res.json();
    if (!res.ok) fail(`${id} chart: ${data.error}`);
    else ok(`${id} chart: ${data.points.length} points`);
  })));

await check('Mutual funds', async () => {
  let data;
  for (let i = 0; i < 45; i++) {
    data = await (await get('/api/funds')).json();
    if (!data.refreshing) break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const funds = Object.values(data.funds);
  const noHistory = funds.filter((f) => !f.isComplete).length;
  if (funds.length < data.expected || noHistory) warn(`${funds.length} of ${data.expected} funds have a price, ${noHistory} without older prices`);
  else ok(`All ${funds.length} listed mutual funds loaded`);
  const res = await get('/api/funds/chart?codes=122639,118955,118989&range=5Y');
  const chart = await res.json();
  if (!res.ok) fail(`Fund comparison: ${chart.error}`);
  else ok(`Fund comparison: ${chart.rows.length} points`);
  const { items } = await (await get('/api/funds/search?q=parag%20parik%20flexi')).json();
  if (items.length) ok(`Fund search: ${items[0].name}`);
  else warn('Fund search found nothing');
});

console.log(failed ? '\n❌ Some checks failed\n' : '\n✅ Everything important works\n');
process.exitCode = failed ? 1 : 0;
