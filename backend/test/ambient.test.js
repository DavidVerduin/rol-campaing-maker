import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openDb } from '../src/db.js';
import { tarHeader, tarPad } from '../src/lib/tar.js';
import { start } from './helpers.js';

const cone = { t: 'area', shape: 'cone', x: 100, y: 100, a: 0.5, n: 3 };
async function mesa(t) {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana'), leo = await s.user('leo');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; for (const u of [ana, leo]) await u.post(`/api/invites/${c.inviteCode}`);
  const one = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, two = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Dos' })).body;
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: one.id });
  return { s, dm, ana, leo, c, one, two };
}

test('la paleta y el fondo son de cada cuenta', async (t) => {
  const { s, dm, ana, leo, c } = await mesa(t), me = async (u) => { const { theme, backdrop } = (await u.get('/api/auth/session')).body.user; return [theme, backdrop]; };
  assert.deepEqual(await me(ana), ['tapete', 'liso']); assert.equal((await ana.patch('/api/auth/me', { theme: 'x' })).status, 400); assert.equal((await ana.patch('/api/auth/me', { backdrop: 'x' })).status, 400);
  assert.equal((await ana.patch('/api/auth/me', { theme: 'cripta' })).body.user.theme, 'cripta'); assert.equal((await ana.patch('/api/auth/me', { backdrop: 'runas' })).body.user.theme, 'cripta');
  await ana.patch('/api/auth/me', { displayName: 'Ana' }); assert.deepEqual(await me(ana), ['cripta', 'runas']); assert.deepEqual(await me(dm), ['tapete', 'liso']);
  // La campaña ya no lo lleva: ni al abrirla, ni en la mesa, ni en la copia. Las copias antiguas se importan igual.
  assert.equal((await dm.patch(`/api/campaigns/${c.id}`, { theme: 'nieve' })).body.theme, undefined); const A = await s.socket(ana, c.id); assert.equal((await A.next('state')).campaign.theme, undefined);
  const f = (await dm.get(`/api/campaigns/${c.id}/export`)).buf; assert.ok(!f.includes('"theme"'));
  const json = Buffer.from(JSON.stringify({ format: 'rol-campaign', version: 1, name: 'Vieja', theme: 'cripta', backdrop: 'ya-no-existe' })), old = Buffer.concat([tarHeader('campana.json', json.length), json, tarPad(json.length), Buffer.alloc(1024)]);
  for (const b of [f, old]) assert.equal((await leo.req('POST', '/api/campaigns/import', b)).status, 201); assert.deepEqual(await me(leo), ['tapete', 'liso']);
});

test('al actualizar, cada uno conserva el aspecto de su campaña más reciente', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rol-')), file = path.join(dir, 'a.db'), M = new URL('../migrations/', import.meta.url); t.after(() => fs.rmSync(dir, { recursive: true }));
  const raw = new DatabaseSync(file); raw.exec('CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  for (const f of fs.readdirSync(M).sort().filter((x) => x < '018')) { raw.exec(fs.readFileSync(new URL(f, M), 'utf8')); raw.prepare('INSERT INTO schema_migrations VALUES (?,?)').run(f, ''); }
  for (const u of ['dm', 'ana', 'sola']) raw.exec(`INSERT INTO users(id,username,display_name,password_hash,created_at) VALUES ('${u}','${u}','${u}','','')`);
  raw.exec("INSERT INTO campaigns(id,owner_id,name,invite_code,created_at,theme,backdrop) VALUES ('a','dm','A','a','2026-01-01','cripta','runas'),('b','ana','B','b','2026-01-02','nieve','olas'),('c','dm','C','c','2026-01-03','forja','dados')");
  raw.exec("INSERT INTO members VALUES ('a','ana','')"); raw.close();
  const db = openDb(file); t.after(() => db.close());
  assert.deepEqual(db.all('SELECT id, theme, backdrop FROM users ORDER BY id').map((u) => `${u.id} ${u.theme} ${u.backdrop}`), ['ana nieve olas', 'dm forja dados', 'sola tapete liso']);
});

test('plantillas de área: una por persona, solo en el escenario que se ve', async (t) => {
  const { s, dm, ana, leo, c, one, two } = await mesa(t), A = await s.socket(ana, c.id), D = await s.socket(dm, c.id), L = await s.socket(leo, c.id);
  for (const x of [A, D, L]) assert.deepEqual((await x.next('state')).areas, []);
  A.send(cone); for (const x of [A, D, L]) { const [a] = (await x.next('areas')).areas; assert.equal(a.by, ana.user.id); assert.equal(a.shape, 'cone'); assert.equal(a.dm, false); }
  A.send({ ...cone, shape: 'sphere', n: 999 }); const [b, ...rest] = (await L.next('areas')).areas; assert.equal(rest.length, 0); assert.equal(b.shape, 'sphere'); assert.equal(b.n, 60);
  for (const bad of [{ shape: 'x' }, { x: null }, { n: 'a' }, { a: undefined }]) A.send({ ...cone, ...bad }); await assert.rejects(L.next('areas', undefined, 200));
  // Quien entra tarde la ve; otro jugador no puede quitarla
  const L2 = await s.socket(leo, c.id); assert.equal((await L2.next('state')).areas.length, 1); L.send({ t: 'area', off: 'all' }); await assert.rejects(L.next('areas', undefined, 200));
  // Lo que el DM prepara en otro escenario no llega a los jugadores
  D.seen.length = 0; D.send({ t: 'view', id: two.id }); assert.deepEqual((await D.next('areas')).areas, []); D.send(cone); assert.equal((await D.next('areas')).areas.length, 1); await assert.rejects(L.next('areas', undefined, 200));
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: two.id }); assert.equal((await L.next('areas')).areas[0].dm, true);
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: one.id }); assert.equal((await L.next('areas')).areas[0].by, ana.user.id);
  D.send({ t: 'view', id: one.id }); await D.next('areas'); D.send({ t: 'area', off: 'all' }); assert.deepEqual((await L.next('areas')).areas, []);
  // Al expulsar a alguien desaparece la suya
  A.send(cone); assert.equal((await L.next('areas')).areas.length, 1); await dm.delete(`/api/campaigns/${c.id}/members/${ana.user.id}`); assert.deepEqual((await L.next('areas')).areas, []);
});

test('los efectos de sonido solo los lanza el DM', async (t) => {
  const { s, dm, ana, c } = await mesa(t), A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); await A.next('state'); await D.next('state');
  A.send({ t: 'effect', id: 'trueno' }); D.send({ t: 'effect', id: 'nada' }); await assert.rejects(D.next('effect', undefined, 200));
  D.send({ t: 'effect', id: 'trueno' }); assert.equal((await A.next('effect')).id, 'trueno'); await D.next('effect');
});
