import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getAlerts } from './alerts.js';
import { getCompanyNews } from './companynews.js';
import { compressedFiles, compressJson } from './compress.js';
import { getMarketData } from './market.js';
import { getChart, getReturns } from './charts.js';
import { findFunds, getFundChart, getFunds } from './funds.js';
import { getEconomy, getSalaryBase, getWorld } from './economy.js';
import { getHoldings } from './holdings.js';
import { getNews } from './news.js';
import { getStocks, searchStocks } from './stocks.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Browsers ask again each time, but get only "nothing changed" (304) when the answer is the same.
 * On Vercel, visitors also share one answer for some seconds, so pages open faster and the server works less.
 */
const share = (seconds) => (req, res, next) => {
  const { json } = res;
  res.json = (body) => {
    if (res.statusCode === 200 && !body.refreshing) {
      res.set({ 'Cache-Control': 'public, max-age=0, must-revalidate', 'Vercel-CDN-Cache-Control': `max-age=${seconds}, stale-while-revalidate=${seconds}` });
    }
    return json.call(res, body);
  };
  next();
};

/** hasPages: false when somebody else sends the pages, such as Vercel. */
export function createApp({ hasPages = true } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': CONTENT_SECURITY_POLICY,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    next();
  });

  // No CORS headers on purpose: only our own page may read this API from a browser.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, compressJson);

  // For Render and Docker: quick, and never calls other websites.
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/market-data', share(20), async (req, res) => res.json(await getMarketData()));
  app.get('/api/market-data/refresh', async (req, res) => res.json(await getMarketData({ force: true })));
  app.get('/api/news', share(60), async (req, res) => res.json(await getNews()));
  app.get('/api/alerts', share(30), async (req, res) => res.json(await getAlerts()));
  app.get('/api/economy', share(60), async (req, res) => res.json(await getEconomy()));
  app.get('/api/salary', share(60), async (req, res) => res.json(await getSalaryBase()));
  app.get('/api/world', share(300), async (req, res) => res.json(await getWorld()));
  app.get('/api/stocks', async (req, res) => {
    const symbols = typeof req.query.symbols === 'string' ? req.query.symbols.split(',') : [];
    res.json(await getStocks(symbols));
  });
  // Not shared: these two addresses show which companies somebody follows.
  app.get('/api/stocks/news', async (req, res) => {
    res.json(await getCompanyNews(typeof req.query.symbols === 'string' ? req.query.symbols.split(',') : []));
  });
  app.get('/api/stocks/search', share(3600), async (req, res) => {
    res.json(await searchStocks(typeof req.query.q === 'string' ? req.query.q : '', req.query.market === 'US' ? 'US' : 'IN'));
  });
  app.get('/api/chart-data/:assetId', share(120), async (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : '1M';
    res.json(await getChart(req.params.assetId, range));
  });
  app.get('/api/returns/:assetId', share(600), async (req, res) => res.json(await getReturns(req.params.assetId)));
  app.get('/api/funds', share(120), async (req, res) => res.json(await getFunds()));
  app.get('/api/funds/search', share(600), async (req, res) => res.json(await findFunds(typeof req.query.q === 'string' ? req.query.q : '')));
  app.get('/api/funds/chart', share(600), async (req, res) => {
    const codes = typeof req.query.codes === 'string' ? req.query.codes.split(',') : [];
    res.json(await getFundChart(codes, typeof req.query.range === 'string' ? req.query.range : '1Y'));
  });
  app.get('/api/funds/holdings', share(3600), async (req, res) => {
    res.json(await getHoldings(typeof req.query.codes === 'string' ? req.query.codes.split(',') : []));
  });
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  if (hasPages && existsSync(dist)) {
    // These file names change on every build, so browsers can keep them for a year.
    const assets = path.join(dist, 'assets');
    if (existsSync(assets)) app.use('/assets', compressedFiles(assets));
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.get(/.*/, (req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status ?? 500;
    if (status === 500) console.error('❌', err);
    return res.status(status).json({ error: status === 500 ? 'Something went wrong' : err.message });
  });

  return app;
}
