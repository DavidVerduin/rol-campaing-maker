import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createAdminRouter } from './admin.js';
import { createAssets, usage } from './assets.js';
import { attachAttacks } from './attack.js';
import { createAuth } from './auth.js';
import { createCampaignsRouter, createInvitesRouter, newCode, validInvite } from './campaigns.js';
import { attachCombat } from './combat.js';
import { attachDice } from './dice.js';
import { attachMusic } from './music.js';
import { attachAmbient } from './realtime/ambient.js';
import { fail } from './lib/util.js';
import { createBackupRouter } from './backup.js';
import { createCharactersRouter } from './characters.js';
import { createHistory } from './history.js';
import { createHub } from './realtime/hub.js';
import { createScenesRouter } from './scenes.js';

const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version;

const policy = (over = {}) => Object.entries({
  'default-src': "'self'", 'script-src': "'self'", 'style-src': "'self' 'unsafe-inline'", 'img-src': "'self' data: blob:",
  'media-src': "'self' blob:", 'connect-src': "'self' ws: wss:", 'font-src': "'self' data:", 'frame-src': "'self' https://open.spotify.com",
  'object-src': "'none'", 'base-uri': "'self'", 'form-action': "'self'", 'frame-ancestors': "'none'", ...over,
}).map((x) => x.join(' ')).join('; ');
const CSP = policy();
// El script oficial de Spotify usa eval: solo se permite en su página auxiliar, nunca en la aplicación.
const CSP_SPOTIFY = policy({ 'script-src': "'self' 'unsafe-eval' https://open.spotify.com https://embed-cdn.spotifycdn.com", 'connect-src': 'https://open.spotify.com', 'frame-ancestors': "'self'" });

const RAW = /^\/api\/(assets|characters\/import-pdf|campaigns\/import)\/?$/;

/** Rechaza peticiones que modifican datos lanzadas desde otra web (además de la cookie SameSite=Strict). */
export function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}

export function createApp({ db, config, log = console }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use((req, res, next) => {
    res.set({ 'Content-Security-Policy': req.path === '/spotify.html' ? CSP_SPOTIFY : CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...(config.cookieSecure ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}) });
    next();
  });
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method) && !sameOrigin(req)) fail(403, 'Origen no permitido');
    next();
  });
  // Las subidas van sin interpretar: el cuerpo es el fichero.
  const json = express.json({ limit: '512kb' });
  app.use((req, res, next) => (req.method === 'POST' && RAW.test(req.path) ? next() : json(req, res, next)));
  app.use((req, _res, next) => { if (!req.body || typeof req.body !== 'object') req.body = {}; next(); });

  const events = new EventEmitter();
  const auth = createAuth(db, { ...config, validInvite: (code) => validInvite(db, code) });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', version: VERSION, httpsPort: config.httpsReady ? config.httpsPublicPort : null }));
  app.use('/api/auth', auth.router);
  app.use('/api', auth.requireUser);
  app.use('/api/admin', auth.requireAdmin, createAdminRouter({ db, config, auth, usage: (id) => usage(db, id), onUserChanged: (id) => events.emit('user:revoked', id) }));
  const assets = createAssets({ db, config });
  app.use('/api/assets', assets.router);
  app.get('/api/media/:id', assets.media);
  app.use('/api', createBackupRouter({ db, config, assets: { ...assets, newCode } }));
  app.use('/api/campaigns', createCampaignsRouter({ db, events }));
  app.use('/api/invites', createInvitesRouter({ db, events }));
  const history = createHistory({ db, events });
  app.use('/api', createCharactersRouter({ db, events, history }));
  app.use('/api', createScenesRouter({ db, events, history }));

  const combat = attachCombat({ db, events, history });
  app.use('/api', combat.router);
  const hub = createHub({ db, auth, events, history, log });
  hub.handlers.target = combat.aimed(hub);
  const dice = attachDice({ db, hub, history, initiative: combat.rolled });
  attachAttacks({ db, hub, events, history, dice }); history.attach({ hub, dice });
  attachAmbient({ hub, events });
  app.use('/api', attachMusic({ db, hub, events, config }));

  app.use('/api', () => fail(404, 'No existe'));

  if (fs.existsSync(config.staticDir)) {
    const root = path.resolve(config.staticDir);
    // Los ficheros con hash no cambian; index.html se revalida siempre.
    app.use(express.static(root, { setHeaders: (res, f) => res.set('Cache-Control', /-[\w-]{8}\.(js|css|woff2?)$/.test(f) ? 'public, max-age=31536000, immutable' : 'no-cache') }));
    app.get(/^\/(?!api\/)[^.]*$/, (_req, res) => res.sendFile('index.html', { root }));
  }

  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) log.error('[http]', err);
    const message = err.type === 'entity.parse.failed' ? 'JSON inválido' : err.type === 'entity.too.large' ? 'Demasiado grande' : err.message;
    if (res.headersSent) res.destroy(); // a medias de una descarga: que el navegador la dé por fallida
    else res.status(status).json({ error: status >= 500 ? 'Error interno' : message });
  });
  app.locals.attach = (server) => hub.attach(server);
  app.locals.hub = hub;
  return app;
}
