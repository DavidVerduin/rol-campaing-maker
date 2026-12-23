import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { parseSpotify } from '../src/music.js';
import { start } from './helpers.js';

const ID = '1DFixLWuPkv3KT3TnV35m3', WAV = Buffer.concat([Buffer.from('RIFF\x24\0\0\0WAVEfmt ', 'latin1'), Buffer.alloc(40)]);

test('enlaces de Spotify', () => {
  for (const u of [`https://open.spotify.com/album/${ID}?si=abc`, `https://open.spotify.com/intl-es/album/${ID}`, `spotify:album:${ID}`]) assert.equal(parseSpotify(u), `spotify:album:${ID}`);
  for (const u of ['', null, 'https://evil.com/track/' + ID, `https://open.spotify.com.evil.com/track/${ID}`, `https://open.spotify.com/user/${ID}`, `javascript:track:${ID}`, `https://open.spotify.com/track/corto`]) assert.throws(() => parseSpotify(u), { status: 400 }, String(u));
});

test('la música se sincroniza y cada escenario trae la suya', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const s1 = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, s2 = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Dos' })).body;
  const a = (await dm.req('POST', '/api/assets?kind=audio&name=taberna', WAV)).body, T = `/api/campaigns/${c.id}/tracks`, M = `/api/campaigns/${c.id}/music`;
  const D = await s.socket(dm, c.id), A = await s.socket(ana, c.id); assert.deepEqual((await D.next('state')).tracks, []); const st = await A.next('state'); assert.equal(st.music, null); assert.equal('tracks' in st, false);
  assert.equal((await ana.post(T, { assetId: a.id })).status, 403);
  const anaAsset = (await ana.req('POST', '/api/assets?kind=audio&name=x', WAV)).body; assert.equal((await dm.post(T, { assetId: anaAsset.id })).status, 400);
  const t1 = (await dm.post(T, { assetId: a.id })).body, t2 = (await dm.post(T, { url: `https://open.spotify.com/playlist/${ID}`, sceneId: s2.id })).body;
  assert.equal(t1.title, 'taberna'); assert.equal(t2.title, 'Título de playlist'); assert.equal((await D.next('tracks', (m) => m.tracks.length === 2)).tracks[1].sceneId, s2.id);
  assert.equal((await ana.put(M, { trackId: t1.id })).status, 403);
  await dm.put(M, { trackId: t1.id }); const m1 = (await A.next('music')).music; assert.equal(m1.track.assetId, a.id); assert.equal(m1.playing, true); assert.ok(m1.pos < 1);
  assert.equal((await ana.get(`/api/media/${a.id}`)).status, 200);
  await new Promise((r) => setTimeout(r, 120)); await dm.put(M, { playing: false }); const m2 = (await A.next('music')).music; assert.equal(m2.playing, false); assert.ok(m2.pos >= 0.1 && m2.pos < 2);
  await dm.put(M, { playing: true }); assert.ok((await A.next('music')).music.pos >= 0.1);
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: s2.id }); assert.equal((await A.next('music')).music.track.uri, `spotify:playlist:${ID}`);
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: s1.id }); assert.equal((await (await s.socket(ana, c.id)).next('state')).music.track.id, t2.id);
  const copy = (await dm.post(`/api/scenes/${s2.id}/duplicate`)).body; assert.equal((await (await s.socket(dm, c.id)).next('state')).tracks.filter((x) => x.sceneId === copy.id).length, 1);
  await dm.delete(`/api/tracks/${t2.id}`); assert.equal((await A.next('music', (m) => !m.music)).music, null);
  assert.equal((await ana.delete(`/api/tracks/${t1.id}`)).status, 403);
});

test('solo la página auxiliar de Spotify permite scripts de fuera', async (t) => {
  const STATIC_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rcm-web-')); t.after(() => fs.rmSync(STATIC_DIR, { recursive: true, force: true }));
  for (const f of ['index.html', 'spotify.html']) fs.writeFileSync(path.join(STATIC_DIR, f), 'x');
  const s = await start(t, { STATIC_DIR }), csp = async (u) => (await s.client().get(u)).headers.get('content-security-policy');
  assert.match(await csp('/'), /script-src 'self';/); assert.doesNotMatch(await csp('/'), /unsafe-eval/); assert.match(await csp('/'), /frame-ancestors 'none'/);
  assert.match(await csp('/spotify.html'), /'unsafe-eval' https:\/\/open\.spotify\.com/); assert.match(await csp('/spotify.html'), /frame-ancestors 'self'/);
});
