import assert from 'node:assert/strict';
import { X509Certificate } from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadCert, selfSigned } from '../src/lib/cert.js';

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
