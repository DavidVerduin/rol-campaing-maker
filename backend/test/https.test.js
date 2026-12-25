import assert from 'node:assert/strict';
import { X509Certificate } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import WebSocket, { WebSocketServer } from 'ws';
import { loadCert, selfSigned } from '../src/lib/cert.js';
import { createHttpsFront } from '../src/lib/https-front.js';

const tmp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rcm-tls-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

test('el certificado propio es válido y sirve una web', async (t) => {
  const { cert, key } = selfSigned(['localhost', '127.0.0.1', '::1', 'mesa.lan']), x = new X509Certificate(cert);
  assert.ok(x.verify(x.publicKey)); assert.equal(x.ca, false);
  assert.ok(x.checkHost('mesa.lan')); assert.ok(x.checkIP('127.0.0.1')); assert.ok(x.checkIP('::1')); assert.equal(x.checkHost('otra.lan'), undefined);
  const s = https.createServer({ cert, key }, (_q, r) => r.end('hola')); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => s.close());
  // Con comprobación completa: cadena, fechas y nombre
  const body = await new Promise((ok, ko) => https.get({ host: '127.0.0.1', port: s.address().port, ca: cert, agent: false }, (r) => { r.on('data', (d) => ok(String(d))); }).on('error', ko));
  assert.equal(body, 'hola');
});

test('se conserva entre arranques, se renueva y no toca uno ajeno', (t) => {
  const dir = tmp(t), a = loadCert(dir);
  assert.equal(fs.statSync(path.join(dir, 'https/key.pem')).mode & 0o777, 0o600);
  assert.equal(loadCert(dir).cert, a.cert);
  const b = loadCert(dir, ['192.0.2.7']); assert.notEqual(b.cert, a.cert); assert.ok(new X509Certificate(b.cert).checkIP('192.0.2.7'));
  assert.notEqual(loadCert(dir, ['192.0.2.7'], new Date(Date.now() + 780 * 86_400_000)).cert, b.cert);
  // Uno que no hemos hecho nosotros se respeta aunque no cubra los nombres
  const other = selfSigned(['x.example']), f = path.join(dir, 'https/cert.pem');
  const der = Buffer.from(other.cert.replace(/-----[^-]+-----|\s/g, ''), 'base64'); // mismo tamaño, otro nombre
  let i; while ((i = der.indexOf('Rol Campaign')) >= 0) der.write('Mi Dominio  ', i);
  const mine = `-----BEGIN CERTIFICATE-----\n${der.toString('base64')}\n-----END CERTIFICATE-----\n`;
  fs.writeFileSync(f, mine); fs.writeFileSync(path.join(dir, 'https/key.pem'), other.key);
  assert.equal(loadCert(dir, ['192.0.2.7']).cert, mine);
  fs.writeFileSync(path.join(dir, 'https/key.pem'), a.key); assert.throws(() => loadCert(dir), /no se corresponden/);
});

test('el puerto seguro redirige a quien entra sin https y sigue sirviendo el resto', async (t) => {
  const { cert, key } = selfSigned(['127.0.0.1']), s = createHttpsFront({ cert, key }, (q, r) => { let n = 0; q.on('data', (d) => { n += d.length; }); q.on('end', () => r.end(`${q.socket.remoteAddress} ${n}`)); });
  const wss = new WebSocketServer({ server: s.secure }); wss.on('connection', (w) => w.send('hola'));
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); const port = s.address().port, base = { host: '127.0.0.1', port }; t.after(() => { wss.close(); s.close(); s.closeAllConnections(); });
  const get = (headers = {}, p = '/mesa/x?a=1') => new Promise((ok, ko) => http.get({ ...base, path: p, headers, agent: false }, (r) => { r.resume(); ok([r.statusCode, r.headers.location]); }).on('error', ko));
  assert.deepEqual(await get(), [302, `https://127.0.0.1:${port}/mesa/x?a=1`]); assert.deepEqual(await get({ host: 'mesa.lan:4301' }), [302, 'https://mesa.lan:4301/mesa/x?a=1']); assert.equal((await get({ host: 'a/b@c' }))[0], 400);
  const big = Buffer.alloc(3 * 1024 * 1024, 1), sent = await new Promise((ok, ko) => { const q = https.request({ ...base, method: 'POST', ca: cert, agent: false }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => ok(b)); }); q.on('error', ko); q.end(big); });
  assert.equal(sent, `127.0.0.1 ${big.length}`); // la IP real llega: de ella dependen los límites de intentos
  const w = new WebSocket(`wss://127.0.0.1:${port}`, { ca: cert }); assert.equal(String((await new Promise((ok, ko) => { w.on('message', ok); w.on('error', ko); }))), 'hola'); w.close();
  // Una conexión muda no bloquea el cierre
  const mute = net.connect(port, '127.0.0.1'); await new Promise((r) => mute.on('connect', r)); await new Promise((r) => setTimeout(r, 50)); const gone = new Promise((r) => mute.on('close', r)); mute.on('error', () => {}); s.closeAllConnections(); await gone;
});
