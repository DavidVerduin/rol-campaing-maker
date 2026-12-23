import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createApp } from '../src/app.js';
import { ensureAdmin } from '../src/auth.js';
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db.js';

/** Servidor real en un puerto libre con base temporal. Cada cliente guarda su cookie. */
export async function start(t, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rcm-'));
  const config = loadConfig({ ADMIN_PASSWORD: 'admin-pass-1', DATA_DIR: dir, STATIC_DIR: '/nonexistent', ...env });
  config.spotifyTitle = async (uri) => `Título de ${uri.split(':')[1]}`; // los tests no salen a la red
  const db = openDb(path.join(dir, 'rol.db'));
  await ensureAdmin(db, config);
  const app = createApp({ db, config, log: { error() {} } });
  const server = http.createServer(app);
  app.locals.attach?.(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { app.locals.hub.stop(); server.closeAllConnections(); server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const client = () => {
    const c = {
      cookie: '',
      async req(method, url, body, headers = {}) {
        const raw = Buffer.isBuffer(body);
        const r = await fetch(base + url, {
          method,
          headers: { ...(body !== undefined && !raw ? { 'content-type': 'application/json' } : {}), cookie: c.cookie, ...headers },
          body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
        });
        const sc = r.headers.get('set-cookie');
        if (sc) c.cookie = sc.split(';')[0];
        const buf = Buffer.from(await r.arrayBuffer());
        let json = null;
        try { json = JSON.parse(buf.toString()); } catch { /* binario */ }
        return { status: r.status, body: json, buf, headers: r.headers };
      },
    };
    for (const m of ['get', 'post', 'patch', 'put', 'delete']) c[m] = (u, b, h) => c.req(m.toUpperCase(), u, b, h);
    return c;
  };
  const user = async (username, extra = {}) => {
    const c = client();
    const r = await c.post('/api/auth/register', { username, password: 'password-1', ...extra });
    if (r.status !== 201) throw new Error(`registro: ${r.status} ${JSON.stringify(r.body)}`);
    c.user = r.body.user;
    return c;
  };
  /** Cliente de tiempo real: next(tipo) espera el siguiente mensaje de ese tipo. */
  const socket = (c, campaignId, headers = {}) => new Promise((ok, ko) => {
    const ws = new WebSocket(`${base.replace('http', 'ws')}/ws?c=${campaignId}`, { headers: { cookie: c.cookie, ...headers } });
    const seen = [], waits = [];
    ws.on('message', (d) => { const m = JSON.parse(d); const i = waits.findIndex((w) => w.t === m.t && w.f(m)); if (i >= 0) waits.splice(i, 1)[0].ok(m); else seen.push(m); });
    ws.on('unexpected-response', (_q, r) => ko(new Error(`ws ${r.statusCode}`))); ws.on('error', ko);
    const s = { ws, seen, send: (m) => ws.send(JSON.stringify(m)), closed: new Promise((r) => ws.on('close', r)),
      next: (t, f = () => true, ms = 2000) => new Promise((r, x) => { const i = seen.findIndex((m) => m.t === t && f(m)); if (i >= 0) return r(seen.splice(i, 1)[0]); const w = { t, f, ok: r }; waits.push(w); setTimeout(() => { if (waits.includes(w)) { waits.splice(waits.indexOf(w), 1); x(new Error(`sin mensaje ${t}`)); } }, ms).unref(); }) };
    ws.on('open', () => ok(s));
  });
  const admin = async () => {
    const c = client();
    await c.post('/api/auth/login', { username: 'admin', password: 'admin-pass-1' });
    return c;
  };
  return { base, db, dir, config, client, user, admin, server, socket };
}
