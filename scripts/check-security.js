// Tries simple attacks on a running MarketPulse. It only reads, and sends about 30 requests.
// Usage: node scripts/check-security.js [url]     (default http://localhost:3055). Use it only on your own website.
import http from 'node:http';
import https from 'node:https';

const BASE = new URL(process.argv[2] || 'http://localhost:3055');
let failed = false;
const report = (name, isOk, note = '') => { if (!isOk) failed = true; console.log(`${isOk ? '✅' : '❌'} ${name} ${note}`); };

/** Sends the address exactly as written. fetch() would clean "/../" away. */
const ask = (path, { method = 'GET', headers = {} } = {}) => new Promise((resolve, reject) => {
  const { request } = BASE.protocol === 'https:' ? https : http;
  const req = request({ hostname: BASE.hostname, port: BASE.port, path, method, headers, timeout: 60_000 }, (res) => {
    let body = '';
    res.setEncoding('utf8').on('data', (part) => { body += part; }).on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
  });
  req.on('timeout', () => req.destroy(new Error('no answer'))).on('error', reject).end();
});

async function check(name, fn) {
  try { await fn(); } catch (err) { report(name, false, err.message); }
}

console.log(`\nChecking the security of ${BASE.origin}\n`);

await check('Page', async () => {
  const { status, headers } = await ask('/');
  const api = await ask('/api/health', { headers: { Origin: 'https://evil.example' } });
  report('Page opens', status === 200, status);
  for (const name of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy']) report(`Header ${name}`, Boolean(headers[name]));
  report('No other website may read our answers', api.status === 200 && !api.headers['access-control-allow-origin']);
  report('Server software is hidden', !headers['x-powered-by'] && !api.headers['x-powered-by']);
  if (BASE.protocol === 'https:') report('Browsers must use https', Boolean(headers['strict-transport-security']));
});

// The normal page is a correct answer here. The content of the file is not.
const PRIVATE = /"dependencies"|createApp|repositoryformatversion|root:x:|^[A-Z_]+=/m;
for (const path of ['/../package.json', '/%2e%2e/package.json', '/assets/..%2f..%2fserver/app.js', '/..%5c..%5cpackage.json', '/.env', '/.git/config', '/package.json', '/server/app.js', '/../../etc/passwd']) {
  await check(path, async () => {
    const { status, body } = await ask(path);
    report(`Private file ${path}`, status < 500 && !PRIVATE.test(body), status);
  });
}

for (const path of ['/api/stocks?symbols=__proto__,constructor', '/api/stocks/news?symbols=../../etc/passwd', '/api/stocks/search?q=%3Cscript%3Ealert(1)%3C/script%3E', '/api/chart-data/__proto__', '/api/funds/chart?codes=1%27%20OR%201=1', '/api/funds/holdings?codes[]=x', `/api/stocks?symbols=${'x,'.repeat(1500)}`, '/api/%E0%A4%A']) {
  await check(path.slice(0, 60), async () => {
    const { status, body } = await ask(path);
    report(`Strange request ${path.slice(0, 60)}`, status < 500 && !/<script>alert|node_modules|at .+\.js:\d/.test(body), status);
  });
}

for (const method of ['POST', 'PUT', 'DELETE']) {
  await check(method, async () => {
    const { status } = await ask('/api/market-data', { method });
    report(`${method} is refused`, status >= 400 && status < 500, status);
  });
}

console.log(failed ? '\n❌ A security check failed\n' : '\n✅ All security checks passed\n');
process.exitCode = failed ? 1 : 0;
