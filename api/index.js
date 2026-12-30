// Vercel starts this file for every address that begins with /api. Render, Docker and your computer use server/index.js.
import { createApp } from '../server/app.js';
import { whenQuiet } from '../server/sources.js';

const app = createApp({ hasPages: false }); // Vercel sends the pages itself

export default function handler(req, res) {
  // Vercel stops the program after each answer. This asks it to wait until prices that are still loading have arrived.
  const vercel = globalThis[Symbol.for('@vercel/request-context')]?.get?.();
  vercel?.waitUntil?.(new Promise((resolve) => res.once('close', resolve)).then(() => whenQuiet()));
  return app(req, res);
}
