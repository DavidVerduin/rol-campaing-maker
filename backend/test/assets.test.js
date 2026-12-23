import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { start } from './helpers.js';

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const big = (n) => Buffer.concat([PNG, Buffer.alloc(n)]);
const up = (c, buf, kind = 'image') => c.post(`/api/assets?kind=${kind}&name=mapa`, buf, { 'content-type': 'image/png' });

test('sube una imagen, la lista y la descarga', async (t) => {
  const s = await start(t); const a = await s.user('ana');
  const r = await up(a, PNG);
  assert.equal(r.status, 201);
  const l = (await a.get('/api/assets')).body;
  assert.equal(l.usedBytes, PNG.length);
  const m = await a.get(`/api/media/${r.body.id}`);
  assert.deepEqual(m.buf, PNG);
  assert.equal(m.headers.get('content-type'), 'image/png');
  assert.equal((await a.get(`/api/media/${r.body.id}`, undefined, { range: 'bytes=0-3' })).status, 206);
  await a.delete(`/api/assets/${r.body.id}`);
  assert.equal(fs.readdirSync(path.join(s.dir, 'media')).length, 0);
});

test('comprueba el contenido real, no la cabecera', async (t) => {
  const s = await start(t); const a = await s.user('ana');
  assert.equal((await up(a, Buffer.from('<svg onload="alert(1)"/>'))).status, 415);
  assert.equal((await up(a, PNG, 'audio')).status, 415);
  assert.equal(fs.readdirSync(path.join(s.dir, 'tmp')).length, 0);
});

test('la cuota rechaza la subida y no deja restos', async (t) => {
  const s = await start(t, { DEFAULT_QUOTA_MB: '1' }); const a = await s.user('ana');
  assert.equal((await up(a, big(700_000))).status, 201);
  assert.equal((await up(a, big(700_000))).status, 413);
  // Sin Content-Length el límite se aplica mientras llega el cuerpo.
  const r = await fetch(`${s.base}/api/assets?kind=image&name=x`, { method: 'POST', headers: { cookie: a.cookie }, duplex: 'half',
    body: new ReadableStream({ start(c) { c.enqueue(big(500_000)); c.enqueue(Buffer.alloc(500_000)); c.close(); } }) });
  assert.equal(r.status, 413);
  assert.equal(fs.readdirSync(path.join(s.dir, 'tmp')).length, 0);
  assert.equal(fs.readdirSync(path.join(s.dir, 'media')).length, 1);
  // Dos subidas a la vez no superan la cuota.
  await a.delete(`/api/assets/${(await a.get('/api/assets')).body.items[0].id}`);
  const both = await Promise.all([up(a, big(700_000)), up(a, big(700_000))]);
  assert.deepEqual(both.map((x) => x.status).sort(), [201, 413]);
});

test('solo descarga quien comparte campaña con el dueño', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana'), otro = await s.user('otro');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body;
  const id = (await up(dm, PNG)).body.id;
  assert.equal((await dm.patch(`/api/campaigns/${c.id}`, { coverId: id })).body.coverId, id);
  await ana.post(`/api/invites/${c.inviteCode}`);
  assert.equal((await ana.get(`/api/media/${id}`)).status, 200);
  assert.equal((await otro.get(`/api/media/${id}`)).status, 404);
  assert.equal((await s.client().get(`/api/media/${id}`)).status, 401);
  assert.equal((await ana.delete(`/api/assets/${id}`)).status, 404);
});
