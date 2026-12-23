import http from 'node:http';
import path from 'node:path';
import { createApp } from './app.js';
import { ensureAdmin } from './auth.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';

const config = loadConfig();
const db = openDb(path.join(config.dataDir, 'rol.db'));
await ensureAdmin(db, config);
const server = http.createServer(createApp({ db, config }));
server.listen(config.port, () => console.log(`[server] escuchando en el puerto ${config.port}`));

for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => {
  server.close(() => { db.close(); process.exit(0); });
  server.closeAllConnections();
});
