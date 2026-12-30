import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { once } from 'node:events';
import { Router } from 'express';
import { dmAccess } from './campaigns.js';
import { parseDesign } from './design.js';
import { parseOp } from './fog.js';
import { ICONS } from './icons.js';
import { sniff } from './lib/sniff.js';
import { tarHeader, tarIndex, tarPad } from './lib/tar.js';
import { fail, HttpError, need, newId, now, num, oneOf, text } from './lib/util.js';
import { parseSpotify } from './music.js';
import { parseBars, parseConditions, parseGrid } from './scenes.js';
import { parseSheet } from './sheet.js';
import { parseLight } from './vision.js';

const MB = 1024 * 1024, KINDS = ['pc', 'npc', 'enemy'];
const list = (v, max, name) => { need(v === undefined || (Array.isArray(v) && v.length <= max && v.every((x) => x && typeof x === 'object')), `${name}: lista no válida`); return v ?? []; };

/** Copia de una campaña: un .tar con campana.json y sus medios. Al importar se crean identificadores nuevos y todo se valida como si se escribiera a mano. */
export function createBackupRouter({ db, assets, config }) {
  const r = Router();

  r.get('/campaigns/:id/export', async (req, res) => {
    const c = dmAccess(db, req.params.id, req.user), media = new Map();
    const ref = (id) => { if (id && !media.has(id)) { const a = db.get('SELECT * FROM assets WHERE id=?', id); if (a && fs.existsSync(assets.file(id))) media.set(id, a); } return id && media.has(id) ? id : null; };
    const characters = db.all('SELECT * FROM characters WHERE campaign_id=? ORDER BY created_at', c.id).map((x) => ({ id: x.id, kind: x.kind, name: x.name, portraitId: ref(x.portrait_id), icon: x.icon, detailId: ref(x.detail_id), detailIcon: x.detail_icon, sheet: JSON.parse(x.sheet) }));
    const scenes = db.all('SELECT * FROM scenes WHERE campaign_id=? ORDER BY sort, created_at', c.id).map((s) => ({
      id: s.id, kind: s.kind, name: s.name, notes: s.notes, mapId: ref(s.map_id), width: s.width, height: s.height, grid: JSON.parse(s.grid), fog: JSON.parse(s.fog), design: s.design ? JSON.parse(s.design) : null, light: s.light ? JSON.parse(s.light) : null,
      tokens: db.all('SELECT * FROM tokens WHERE scene_id=? ORDER BY created_at', s.id).map((t) => ({ characterId: t.character_id, kind: t.kind, name: t.name, imageId: ref(t.image_id), icon: t.icon, detailId: ref(t.detail_id), detailIcon: t.detail_icon, x: t.x, y: t.y, size: t.size, hidden: !!t.hidden, bars: JSON.parse(t.bars), conditions: JSON.parse(t.conditions), light: t.light })),
    }));
    const tracks = db.all('SELECT * FROM tracks WHERE campaign_id=? ORDER BY created_at', c.id).map((t) => ({ sceneId: t.scene_id, assetId: ref(t.asset_id), uri: t.uri, title: t.title })).filter((t) => t.assetId || t.uri);
    const doc = { format: 'rol-campaign', version: 1, name: c.name, description: c.description, coverId: ref(c.cover_id), easy: !!c.easy, scenes, characters, tracks };
    doc.media = [...media.values()].map((a) => ({ id: a.id, kind: a.kind, name: a.name }));
    const json = Buffer.from(JSON.stringify(doc, null, 1));
    const file = c.name.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'campana';
    res.set({ 'Content-Type': 'application/x-tar', 'Content-Disposition': `attachment; filename="${file}.tar"` });
    const put = async (b) => { if (b.length && !res.write(b)) await Promise.race([once(res, 'drain'), once(res, 'close')]); };
    await put(tarHeader('campana.json', json.length)); await put(json); await put(tarPad(json.length));
    for (const a of media.values()) {
      if (res.destroyed) return;
      await put(tarHeader(`media/${a.id}`, a.size)); for await (const b of fs.createReadStream(assets.file(a.id))) { if (res.destroyed) return; await put(b); } await put(tarPad(a.size));
    }
    res.end(Buffer.alloc(1024));
  });

  r.post('/campaigns/import', async (req, res) => {
    need(db.get('SELECT COUNT(*) AS n FROM campaigns WHERE owner_id=?', req.user.id).n < 50, 'Has llegado al máximo de 50 campañas');
    const tmp = await assets.spool(req, req.user), saved = []; let fd;
    try {
      const total = fs.statSync(tmp).size; fd = fs.openSync(tmp, 'r');
      const idx = tarIndex(fd, total), bad = 'Este fichero no es una copia de campaña', at = (n, max) => { const e = idx.get(n); need(e && e.size <= max, bad); const b = Buffer.alloc(e.size); fs.readSync(fd, b, 0, e.size, e.at); return b; };
      need(idx, bad); let d; try { d = JSON.parse(at('campana.json', 20 * MB)); } catch { fail(400, bad); }
      need(d?.format === 'rol-campaign' && d.version === 1, bad);
      const medias = new Map(); let size = 0;
      for (const m of list(d.media, 1500, 'Medios')) {
        const e = idx.get(`media/${m.id}`); if (!e || medias.has(m.id)) continue;
        const kind = oneOf(m.kind, 'Medio', ['image', 'audio']); need(e.size > 0 && e.size <= (kind === 'image' ? config.maxImageMb : config.maxAudioMb) * MB, 'Un medio de la copia es demasiado grande');
        const head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, e.at); const type = sniff(head); need(type?.[0] === kind, 'La copia contiene un medio con formato no admitido');
        medias.set(m.id, { id: newId(), kind, mime: type[1], name: text(m.name, 'Nombre', { min: 1, max: 120 }), ...e }); size += e.size;
      }
      const room = () => { if (size > assets.free(req.user)) throw new HttpError(413, 'No tienes espacio para los medios de esta copia: borra alguno de tu biblioteca'); };
      room();
      for (const m of medias.values()) { saved.push(m.id); await pipeline(fs.createReadStream(tmp, { start: m.at, end: m.at + m.size - 1 }), fs.createWriteStream(assets.file(m.id))); }
      const media = (id, kind) => { const m = medias.get(id); return m?.kind === kind ? m.id : null; }, icon = (v) => (ICONS.has(v) ? v : null), cid = newId(), t0 = now();
      db.tx(() => {
        room();
        for (const m of medias.values()) db.run('INSERT INTO assets VALUES (?,?,?,?,?,?,?)', m.id, req.user.id, m.kind, m.name, m.mime, m.size, t0);
        db.run('INSERT INTO campaigns(id,owner_id,name,description,invite_code,cover_id,created_at,easy) VALUES (?,?,?,?,?,?,?,?)', cid, req.user.id, text(d.name, 'Nombre', { min: 1, max: 80 }), text(d.description, 'Descripción', { max: 2000, def: '' }), assets.newCode(), media(d.coverId, 'image'), t0, d.easy === true ? 1 : 0);
        const chars = new Map(), scenes = new Map(); let n = 0;
        for (const x of list(d.characters, 500, 'Personajes')) { const id = newId(), kind = oneOf(x.kind, 'Tipo', KINDS); chars.set(x.id, { id, kind }); db.run('INSERT INTO characters(id,campaign_id,owner_id,kind,name,portrait_id,icon,detail_id,detail_icon,sheet,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', id, cid, null, kind, text(x.name, 'Nombre', { min: 1, max: 60 }), media(x.portraitId, 'image'), icon(x.icon), media(x.detailId, 'image'), icon(x.detailIcon), JSON.stringify(parseSheet(x.sheet ?? {})), t0); }
        for (const s of list(d.scenes, 200, 'Escenarios')) {
          const id = newId(), w = num(s.width, 'Ancho', { min: 200, max: 12000, integer: true }), h = num(s.height, 'Alto', { min: 200, max: 12000, integer: true }), pcs = new Set(); scenes.set(s.id, id);
          db.run('INSERT INTO scenes(id,campaign_id,kind,name,notes,map_id,width,height,grid,fog,design,light,sort,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id, cid, oneOf(s.kind, 'Tipo', ['map', 'talk'], 'map'), text(s.name, 'Nombre', { min: 1, max: 80 }), text(s.notes, 'Notas', { max: 20000, def: '' }), media(s.mapId, 'image'), w, h, JSON.stringify(parseGrid(s.grid)), JSON.stringify({ on: s.fog?.on === true, ops: list(s.fog?.ops, 600, 'Niebla').map(parseOp) }), s.design ? JSON.stringify(parseDesign(s.design)) : null, JSON.stringify(parseLight(s.light)), n++, t0);
          for (const t of list(s.tokens, 200, 'Fichas')) {
            const c = chars.get(t.characterId); if (c?.kind === 'pc') { if (pcs.has(c.id)) continue; pcs.add(c.id); }
            db.run('INSERT INTO tokens(id,scene_id,character_id,kind,name,image_id,icon,detail_id,detail_icon,x,y,size,hidden,bars,conditions,light,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', newId(), id, c?.id ?? null, oneOf(t.kind, 'Tipo', KINDS), text(t.name, 'Nombre', { min: 1, max: 60 }), media(t.imageId, 'image'), icon(t.icon), media(t.detailId, 'image'), icon(t.detailIcon),
              Math.min(w, num(t.x, 'x', { min: 0 })), Math.min(h, num(t.y, 'y', { min: 0 })), num(t.size, 'Tamaño', { min: 0.5, max: 8 }), t.hidden ? 1 : 0, JSON.stringify(parseBars(t.bars ?? [])), JSON.stringify(parseConditions(t.conditions ?? [])), num(t.light, 'Luz', { min: 0, max: 40, def: 0 }), t0);
          }
        }
        if (scenes.size) db.run('UPDATE campaigns SET active_scene_id=? WHERE id=?', [...scenes.values()][0], cid);
        for (const t of list(d.tracks, 200, 'Pistas')) { const asset = media(t.assetId, 'audio'), uri = asset ? null : t.uri ? parseSpotify(t.uri) : null; if (asset || uri) db.run('INSERT INTO tracks VALUES (?,?,?,?,?,?,?)', newId(), cid, scenes.get(t.sceneId) ?? null, asset, uri, text(t.title, 'Título', { min: 1, max: 120 }), t0); }
      });
      res.status(201).json({ id: cid });
    } catch (e) { for (const id of saved) fs.rmSync(assets.file(id), { force: true }); throw e; }
    finally { if (fd !== undefined) fs.closeSync(fd); fs.rmSync(tmp, { force: true }); }
  });
  return r;
}
