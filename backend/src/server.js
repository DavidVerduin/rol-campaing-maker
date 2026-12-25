import http from 'node:http';
import path from 'node:path';
import { createApp } from './app.js';
import { ensureAdmin } from './auth.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { loadCert } from './lib/cert.js';
import { createHttpsFront } from './lib/https-front.js';

const config = loadConfig();
const db = openDb(path.join(config.dataDir, 'rol.db'));
await ensureAdmin(db, config);
const app = createApp({ db, config });
const server = http.createServer(app);
app.locals.attach(server);
server.listen(config.port, () => console.log(`[server] escuchando en el puerto ${config.port}`));
const servers = [server];
// Si el HTTPS falla (certificado estropeado, puerto ocupado), la web normal sigue funcionando.
if (config.httpsPort) try {
  const secure = createHttpsFront(loadCert(config.dataDir, config.httpsHosts), app);
  app.locals.attach(secure.secure);
  secure.on('error', (e) => { config.httpsReady = false; console.error('[https]', e.message); });
  secure.listen(config.httpsPort, () => { config.httpsReady = true; console.log(`[https] escuchando en el puerto ${config.httpsPort}`); });
  servers.push(secure);
} catch (e) { console.error('[https] desactivado:', e.message); }

for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => {
  app.locals.hub.closeAll(); // los navegadores se reconectan solos
  let open = servers.length;
  const done = () => { if (!--open) { db.close(); process.exit(0); } };
  for (const x of servers) { x.close(done); x.closeAllConnections(); }
  setTimeout(() => app.locals.hub.stop(), 1500).unref(); // quien no haya cerrado ya
});
