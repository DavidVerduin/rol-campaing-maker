import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { tarHeader, tarPad } from '../src/lib/tar.js';
import { start } from './helpers.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(700, 7)]), WAV = Buffer.concat([Buffer.from('RIFF\x24\0\0\0WAVEfmt ', 'latin1'), Buffer.alloc(1000, 1)]);
const tar = (files) => Buffer.concat([...Object.entries(files).flatMap(([n, b]) => [tarHeader(n, b.length), b, tarPad(b.length)]), Buffer.alloc(1024)]);
const json = (o) => Buffer.from(JSON.stringify(o));

test('exportar e importar conserva escenarios, fichas, música y medios', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana'), otro = await s.user('otro');
  const c = (await dm.post('/api/campaigns', { name: 'La mína', description: 'Hola' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const img = (await dm.req('POST', '/api/assets?kind=image&name=mapa', PNG)).body, aud = (await dm.req('POST', '/api/assets?kind=audio&name=lluvia', WAV)).body;
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Cripta', mapId: img.id })).body; await dm.patch(`/api/scenes/${sc.id}`, { notes: 'secreto', grid: { type: 'hex' } }); await dm.patch(`/api/scenes/${sc.id}/fog`, { on: true, add: { t: 'brush', p: [1, 2, 3, 4], r: 20 } });
  await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Charla', kind: 'talk' }); const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía', sheet: { level: 3 } })).body; await dm.post(`/api/scenes/${sc.id}/tokens`, { characterId: pc.id }); await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'enemy', name: 'Goblin', imageId: img.id, hidden: true }); await dm.patch(`/api/characters/${pc.id}`, { portraitId: 'ico:mago' }); await ana.patch(`/api/characters/${pc.id}`, { detailId: 'det:brujo' }); await dm.patch(`/api/tokens/${(await dm.get(`/api/scenes/${sc.id}`)).body.tokens.find((x) => x.name === 'Goblin').id}`, { detailId: img.id });
  await dm.post(`/api/campaigns/${c.id}/tracks`, { assetId: aud.id, sceneId: sc.id }); await dm.post(`/api/campaigns/${c.id}/tracks`, { url: 'spotify:album:1DFixLWuPkv3KT3TnV35m3' });
  assert.equal((await ana.get(`/api/campaigns/${c.id}/export`)).status, 403);
  const f = await dm.get(`/api/campaigns/${c.id}/export`); assert.equal(f.status, 200); assert.match(f.headers.get('content-disposition'), /la-mina\.tar/); assert.ok(!f.buf.includes(c.inviteCode));
  const r = await otro.req('POST', '/api/campaigns/import', f.buf); assert.equal(r.status, 201, JSON.stringify(r.body));
  const st = await (await s.socket(otro, r.body.id)).next('state'); assert.equal(st.campaign.name, 'La mína'); assert.equal(st.scene.notes, 'secreto'); assert.equal(st.scene.grid.type, 'hex'); assert.equal(st.scene.fog.ops.length, 1);
  assert.deepEqual(st.scene.tokens.map((x) => [x.name, x.hidden]).sort(), [['Goblin', true], ['Lía', false]]); assert.equal(st.characters[0].sheet.level, 3); assert.equal(st.characters[0].portraitId, 'ico:mago'); assert.equal(st.characters[0].ownerId ?? null, null);
  assert.equal(st.characters[0].detailId, 'det:brujo'); const gob = st.scene.tokens.find((x) => x.name === 'Goblin'); assert.ok(gob.detailSet); assert.equal(gob.detailId, gob.imageId); assert.notEqual(gob.detailId, img.id);
  assert.equal(st.scenes.length, 2); assert.equal(st.scenes[1].kind, 'talk'); assert.equal(st.tracks.length, 2); assert.equal(st.tracks.find((x) => x.assetId).sceneId, st.scene.id); assert.notEqual(st.scene.mapId, img.id);
  assert.deepEqual((await otro.get(`/api/media/${st.scene.mapId}`)).buf, PNG); assert.equal((await otro.get('/api/assets')).body.items.length, 2); assert.equal((await otro.get(`/api/media/${img.id}`)).status, 404);
});

test('una copia manipulada no deja nada a medias', async (t) => {
  const s = await start(t, { DEFAULT_QUOTA_MB: '1' }); const u = await s.user('marta'), imp = (b) => u.req('POST', '/api/campaigns/import', b), base = { format: 'rol-campaign', version: 1, name: 'X' };
  const files = () => fs.readdirSync(path.join(s.dir, 'media')).length + fs.readdirSync(path.join(s.dir, 'tmp')).length;
  for (const [n, b] of Object.entries({
    vacio: Buffer.alloc(0), basura: Buffer.alloc(3000, 65), sinjson: tar({ 'otro.txt': Buffer.from('x') }), malo: tar({ 'campana.json': Buffer.from('{') }), formato: tar({ 'campana.json': json({ name: 'x' }) }),
    lista: tar({ 'campana.json': json({ ...base, scenes: 'no' }) }), nulo: tar({ 'campana.json': json({ ...base, scenes: [null] }) }), html: tar({ 'campana.json': json({ ...base, media: [{ id: 'a', kind: 'image', name: 'a' }] }), 'media/a': Buffer.from('<html><script>') }),
    tarde: tar({ 'campana.json': json({ ...base, media: [{ id: 'a', kind: 'image', name: 'a' }], scenes: [{ name: 'E', width: 1, height: 1 }] }), 'media/a': PNG }),
  })) { const r = await imp(b); assert.equal(r.status, 400, `${n}: ${r.status} ${JSON.stringify(r.body)}`); }
  const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]); assert.equal((await imp(tar({ 'campana.json': json({ ...base, media: [{ id: 'a', kind: 'image', name: 'a' }] }), 'media/a': big }))).status, 413);
  assert.equal(files(), 0); assert.deepEqual((await u.get('/api/campaigns')).body, []); assert.equal((await u.get('/api/assets')).body.usedBytes, 0);
});

test('enseñar una imagen y ver como jugador', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`); const img = (await dm.req('POST', '/api/assets?kind=image&name=carta', PNG)).body;
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body; await dm.patch(`/api/scenes/${sc.id}`, { notes: 'NOTA' }); await dm.post(`/api/scenes/${sc.id}/tokens`, { kind: 'enemy', name: 'OCULTO', hidden: true });
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); assert.equal((await A.next('state')).handout, null); await D.next('state');
  assert.equal((await ana.put(`/api/campaigns/${c.id}/handout`, { imageId: img.id })).status, 403); await dm.put(`/api/campaigns/${c.id}/handout`, { imageId: img.id }); assert.equal((await A.next('handout')).handout.imageId, img.id);
  await dm.put(`/api/campaigns/${c.id}/handout`, { imageId: null }); assert.equal((await A.next('handout')).handout, null);
  D.send({ t: 'preview', on: true }); assert.ok(!/OCULTO|NOTA/.test(JSON.stringify(await D.next('scene')))); D.send({ t: 'preview', on: false }); assert.match(JSON.stringify(await D.next('scene')), /OCULTO/);
  A.send({ t: 'preview', on: false }); D.send({ t: 'point', x: 1, y: 1 }); await A.next('point'); assert.equal(A.seen.filter((m) => m.t === 'scene').length, 0);
});
