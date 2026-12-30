import { createApp } from './app.js';
import { getAlerts } from './alerts.js';
import { getSalaryBase, getWorld } from './economy.js';

// Render sets PORT by itself. 3055 is only for running on your own computer.
const PORT = process.env.PORT || 3055;

const server = createApp().listen(PORT, (err) => {
  if (err) {
    console.error(err.code === 'EADDRINUSE' ? `❌ Port ${PORT} is busy. Try: PORT=3056 npm start` : err);
    process.exit(1);
  }
  console.log(`🚀 MarketPulse on http://localhost:${PORT}`);
  // Start loading before the first visitor arrives.
  getAlerts(); // prices, news and interest rates
  getWorld();
  getSalaryBase();
});

// Finish open requests when Render or Docker stops the app.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
