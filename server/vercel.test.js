// @vitest-environment node
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('./sources.js', async (original) => ({ ...(await original()), getPage: async () => { throw new Error('offline'); }, getQuotes: async () => { throw new Error('offline'); } }));
const { default: handler } = await import('../api/index.js');
const { whenQuiet } = await import('./sources.js');
const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const CONTEXT = Symbol.for('@vercel/request-context');
const waiting = [];
let server;
let base;
beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  globalThis[CONTEXT] = { get: () => ({ waitUntil: (promise) => waiting.push(promise) }) };
  server = http.createServer(handler).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});
afterAll(() => { delete globalThis[CONTEXT]; server.close(); });

it('answers the API on Vercel, keeps loading after the answer, and leaves the pages to Vercel', async () => {
  const res = await fetch(`${base}/api/health`);
  expect(await res.json()).toEqual({ ok: true });
  expect(waiting).toHaveLength(1);
  await waiting[0]; // it must end by itself
  expect((await fetch(`${base}/`)).status).toBe(404);
  delete globalThis[CONTEXT];
  expect((await fetch(`${base}/api/nothing`)).status).toBe(404); // also works without Vercel
});

it('stops waiting when a source hangs', async () => {
  const start = Date.now();
  await whenQuiet(60, 10);
  expect(Date.now() - start).toBeLessThan(1000);
});

it('has the same security headers as our own server', async () => {
  const { headers } = await fetch(`${base}/api/health`);
  for (const { key, value } of config.headers[0].headers) expect([key, headers.get(key)]).toEqual([key, value]);
  expect(config.headers[0].headers).toHaveLength(4);
});

it('sends every page address to the app, but never the API or the files', () => {
  const [api, pages] = config.rewrites.map(({ source }) => new RegExp(`^${source}$`));
  expect(api.test('/api/stocks/news')).toBe(true);
  expect(pages.test('/anything')).toBe(true);
  for (const path of ['/api/health', '/assets/x.js']) expect(pages.test(path)).toBe(false);
});
