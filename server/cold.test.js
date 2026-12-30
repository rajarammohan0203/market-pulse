// @vitest-environment node
import { expect, it, vi } from 'vitest';

const DAY = 24 * 3600_000;
const calls = vi.hoisted(() => ({ pages: 0 }));
const days = (price) => [2, 1, 0].map((ago) => ({ time: Date.now() - ago * DAY, price }));
vi.mock('./sources.js', () => ({
  PAGE_SOURCES: [
    { name: 'fuel', load: async () => { calls.pages++; await new Promise((resolve) => setTimeout(resolve, 20)); return { petrol: { price: 100, history: days(100) }, xau: { price: 9000, history: days(9000) } }; } },
    { name: 'diesel', load: async () => { throw new Error('offline'); } },
  ],
  getHistory: async () => ({ gmtOffset: 0, points: [40, 20, 0].map((ago) => ({ time: Date.now() - ago * DAY, price: 90 })) }),
}));
const { getChart } = await import('./charts.js');

// Vercel starts new servers all the time. The first question to one of them can be a chart.
it('loads the prices by itself when a new server is first asked for a chart', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const [petrol, gold] = await Promise.all([getChart('petrol', '1M'), getChart('xau', '1M')]);
  expect(petrol.points.at(-1).price).toBe(100);
  expect(gold.points.at(-1).price).toBe(9000);
  await expect(getChart('diesel', '1M')).rejects.toThrow('Price not loaded yet'); // its page is down
  expect(calls.pages).toBe(1); // one update for everybody
});
