import { Router } from 'express';
import { ownAsset } from './assets.js';
import { dmAccess } from './campaigns.js';
import { need, newId, now, num, text } from './lib/util.js';

/** Admite el enlace de «Compartir» o la URI. Devuelve spotify:tipo:id. */
export function parseSpotify(v) {
  const s = typeof v === 'string' ? v.trim() : '';
  const m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(?:embed\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})(?:[/?#].*)?$/.exec(s) ?? /^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]{22})$/.exec(s);
  need(m, 'Pega el enlace de una canción, álbum o lista de Spotify');
  return `spotify:${m[1]}:${m[2]}`;
}
const KIND = { track: 'Canción', album: 'Álbum', playlist: 'Lista', artist: 'Artista', episode: 'Episodio', show: 'Pódcast' };
/** Título público, sin claves. Solo se consulta a Spotify y solo con el identificador ya validado. */
export async function spotifyTitle(uri) {
  const [, type, id] = uri.split(':');
  try {
    const r = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/${type}/${id}`, { signal: AbortSignal.timeout(4000), redirect: 'error' });
    const t = r.ok && (await r.json()).title; if (typeof t === 'string' && t.trim()) return t.trim().slice(0, 120);
  } catch { /* sin red o sin respuesta */ }
  return `${KIND[type]} de Spotify`;
}

export function attachMusic({ db, hub, events, config }) {
  const title = config.spotifyTitle ?? spotifyTitle, clock = () => Date.now();
  const trackView = (t) => ({ id: t.id, sceneId: t.scene_id, assetId: t.asset_id, uri: t.uri, title: t.title });
  const tracks = (cid) => db.all('SELECT * FROM tracks WHERE campaign_id=? ORDER BY created_at, id', cid).map(trackView);
  const saved = (cid) => JSON.parse(hub.campaignRow(cid)?.music ?? 'null');
  /** Lo que suena, con la posición en este momento. El jugador no recibe la lista de pistas. */
  const playing = (cid) => {
    const m = saved(cid), t = m && db.get('SELECT * FROM tracks WHERE id=?', m.trackId);
    return t ? { track: { id: t.id, assetId: t.asset_id, uri: t.uri, title: t.title }, playing: m.playing, pos: m.playing ? m.pos + (clock() - m.at) / 1000 : m.pos } : null;
  };
  const push = (cid) => hub.each(cid, (c) => hub.send(c, { t: 'music', music: playing(cid) }));
  const pushTracks = (cid) => hub.each(cid, (c) => { if (c.isDM) hub.send(c, { t: 'tracks', tracks: tracks(cid) }); });
  const set = (cid, m) => { db.run('UPDATE campaigns SET music=? WHERE id=?', m && JSON.stringify({ ...m, at: clock() }), cid); push(cid); };
  hub.extras.push((cid, c) => ({ music: playing(cid), ...(c.isDM ? { tracks: tracks(cid) } : {}) }));

  // Al enseñar un escenario con música propia empieza la suya; si no tiene, sigue lo que sonaba.
  events.on('scene:active', (cid, sid) => {
    const l = tracks(cid).filter((t) => t.sceneId === sid), m = saved(cid);
    if (l.length && !(m?.playing && l.some((t) => t.id === m.trackId))) set(cid, { trackId: l[0].id, playing: true, pos: 0 });
  });

  const r = Router();
  const sceneId = (v, cid) => { if (v == null) return null; need(db.get('SELECT 1 FROM scenes WHERE id=? AND campaign_id=?', String(v), cid), 'El escenario no existe', 404); return v; };
  r.post('/campaigns/:id/tracks', async (req, res) => {
    const c = dmAccess(db, req.params.id, req.user), b = req.body, scene = sceneId(b.sceneId, c.id), room = () => need(db.get('SELECT COUNT(*) AS n FROM tracks WHERE campaign_id=?', c.id).n < 200, 'Máximo 200 pistas por campaña');
    room();
    let asset = null, uri = null, name;
    if (b.url !== undefined) { uri = parseSpotify(b.url); name = await title(uri); } else { need(b.assetId, 'Elige una pista'); asset = ownAsset(db, b.assetId, req.user, 'audio'); name = db.get('SELECT name FROM assets WHERE id=?', asset).name; }
    dmAccess(db, c.id, req.user); room(); // pudo cambiar mientras respondía Spotify
    const id = newId(); db.run('INSERT INTO tracks VALUES (?,?,?,?,?,?,?)', id, c.id, scene, asset, uri, name, now());
    pushTracks(c.id); res.status(201).json(trackView(db.get('SELECT * FROM tracks WHERE id=?', id)));
  });
  const own = (req) => { const t = db.get('SELECT * FROM tracks WHERE id=?', req.params.id); need(t, 'La pista no existe', 404); dmAccess(db, t.campaign_id, req.user); return t; };
  r.patch('/tracks/:id', (req, res) => {
    const t = own(req), b = req.body;
    db.run('UPDATE tracks SET title=?, scene_id=? WHERE id=?', text(b.title, 'Título', { min: 1, max: 120, def: t.title }), b.sceneId === undefined ? t.scene_id : sceneId(b.sceneId, t.campaign_id), t.id);
    pushTracks(t.campaign_id); res.json({ ok: true });
  });
  r.delete('/tracks/:id', (req, res) => { const t = own(req); db.run('DELETE FROM tracks WHERE id=?', t.id); pushTracks(t.campaign_id); push(t.campaign_id); res.json({ ok: true }); });
  r.put('/campaigns/:id/music', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user), b = req.body, cur = playing(c.id);
    if (b.trackId === null) { set(c.id, null); return res.json({ ok: true }); }
    const id = b.trackId ?? cur?.track.id; need(typeof id === 'string' && db.get('SELECT 1 FROM tracks WHERE id=? AND campaign_id=?', id, c.id), 'La pista no existe', 404);
    set(c.id, { trackId: id, playing: b.playing !== false, pos: num(b.pos, 'Posición', { min: 0, max: 86400, def: id === cur?.track.id ? cur.pos : 0 }) });
    res.json({ ok: true });
  });
  return r;
}
