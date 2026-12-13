import http from 'node:http';
import { config } from './config.js';
import { createApp } from './app.js';
import { attachSignaling } from './realtime/signaling.js';
import { migrate } from './db/migrate.js';
import { ensureAdmin } from './db/admin.js';
import { expireStaleHolds } from './lib/payments.js';
import { pool } from './db/pool.js';

async function main() {
  await migrate();
  await ensureAdmin();
  const app = createApp();
  const server = http.createServer(app);
  attachSignaling(server);

  const sweeper = setInterval(() => {
    expireStaleHolds().catch((err) => console.error('hold sweeper failed', err));
  }, 60_000);

  server.listen(config.PORT, () => {
    console.log(`Aetheria API listening on :${config.PORT} (payments: ${config.PAYMENTS_MODE})`);
  });

  const shutdown = () => {
    clearInterval(sweeper);
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
