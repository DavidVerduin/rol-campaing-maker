import { Router } from 'express';
import { ownAsset, pickDetail, pickImage } from './assets.js';
import { dmAccess } from './campaigns.js';
import { detailRef, imageRef } from './icons.js';
import { need, newId, now, num, oneOf, text } from './lib/util.js';
import { parseDesign } from './design.js';
import { changeFog } from './fog.js';
import { storeSheet } from './characters.js';
import { applyBars, sheetBars } from './sheet.js';
import { DEFAULT_LIGHT, parseLight } from './vision.js';

const HEX = /^#[0-9a-f]{6}$/i;
export const DEFAULT_GRID = { type: 'square', size: 70, ox: 0, oy: 0, color: '#000000', opacity: 0.35, snap: true, unit: 1.5 };

export function parseGrid(v, base = DEFAULT_GRID) {
  if (v === undefined) return base;
  need(v && typeof v === 'object', 'Cuadrícula no válida');
  const g = { ...base, ...v };
  need(HEX.test(g.color), 'Color de cuadrícula no válido');
  return {
    type: oneOf(g.type, 'Tipo de cuadrícula', ['square', 'hex', 'none']), size: num(g.size, 'Tamaño de casilla', { min: 15, max: 500 }),
    ox: num(g.ox, 'Desplazamiento X', { min: -500, max: 500 }), oy: num(g.oy, 'Desplazamiento Y', { min: -500, max: 500 }),
    color: g.color, opacity: num(g.opacity, 'Opacidad', { min: 0, max: 1 }), snap: Boolean(g.snap), unit: num(g.unit, 'Metros por casilla', { min: 0.1, max: 1000 }),
  };
}
export function parseBars(v) {
  need(Array.isArray(v) && v.length <= 5, 'Contadores: máximo 5');
  return v.map((b) => {
    need(b && typeof b === 'object' && HEX.test(b.color ?? ''), 'Contador no válido');
    return { label: text(b.label, 'Nombre del contador', { min: 1, max: 20 }), value: num(b.value, 'Valor', { min: -9999, max: 99999, integer: true }),
      max: num(b.max, 'Máximo', { min: 0, max: 99999, integer: true }), color: b.color, visible: Boolean(b.visible) };
  });
}
export const parseConditions = (v) => {
  need(Array.isArray(v) && v.length <= 20, 'Estados no válidos');
  return [...new Set(v.map((c) => text(c, 'Estado', { min: 1, max: 30 })))];
};

export const sceneRow = (db, id) => db.get('SELECT * FROM scenes WHERE id=?', id);
const TOKENS = 'SELECT t.*, c.kind AS c_kind, c.name AS c_name, c.portrait_id AS c_portrait, c.icon AS c_icon, c.detail_id AS c_detail, c.detail_icon AS c_plate, c.owner_id AS c_owner, c.sheet AS c_sheet, s.kind AS s_kind FROM tokens t JOIN scenes s ON s.id=t.scene_id LEFT JOIN characters c ON c.id=t.character_id';
export const tokenById = (db, id) => db.get(`${TOKENS} WHERE t.id=?`, id);
export const tokensOf = (db, sceneId) => db.all(`${TOKENS} WHERE t.scene_id=? ORDER BY t.created_at, t.id`, sceneId);
/** La ficha de un personaje jugador toma nombre, imagen, vida y recursos de su hoja, sea cual sea el escenario. */
export const isLinked = (t) => t.c_kind === 'pc';
/** En un diálogo, también los PNJ y enemigos siguen a su hoja: ahí la ficha es el personaje, no una copia suya. */
const follows = (t) => isLinked(t) || (t.s_kind === 'talk' && Boolean(t.c_kind));
/**
 * Imagen de detalle: la puesta en la propia ficha; si no, la de su hoja. A una ficha con otra imagen que su hoja (alguien disfrazado)
 * no se le aplica la de la hoja: lo delataría.
 */
const tokenDetail = (t) => {
  if (follows(t)) { const [image, icon] = t.c_portrait || t.c_icon ? [t.c_portrait, t.c_icon] : [t.image_id, t.icon]; return detailRef({ detail_id: t.c_detail, detail_icon: t.c_plate, image, icon }, JSON.parse(t.c_sheet)); }
  const own = t.detail_id ?? t.detail_icon, same = t.character_id && t.image_id === t.c_portrait && t.icon === t.c_icon;
  return detailRef({ detail_id: own || !same ? t.detail_id : t.c_detail, detail_icon: own || !same ? t.detail_icon : t.c_plate, image: t.image_id, icon: t.icon });
};
export const tokenView = (t) => ({ id: t.id, sceneId: t.scene_id, characterId: t.character_id, ownerId: t.c_owner ?? null, linked: isLinked(t), kind: t.kind, name: follows(t) ? t.c_name : t.name, imageId: (follows(t) ? imageRef(t.c_portrait, t.c_icon, 'pc') : null) ?? imageRef(t.image_id, t.icon, t.kind), detailId: tokenDetail(t), detailSet: !isLinked(t) && Boolean(t.detail_id ?? t.detail_icon), x: t.x, y: t.y, size: t.size, hidden: Boolean(t.hidden), bars: isLinked(t) ? sheetBars(JSON.parse(t.c_sheet)) : JSON.parse(t.bars), conditions: JSON.parse(t.conditions), light: t.light, darkM: isLinked(t) ? JSON.parse(t.c_sheet).darkvision ?? 0 : 0 });
export const sceneView = (db, s) => ({
  id: s.id, campaignId: s.campaign_id, kind: s.kind, speakerId: s.speaker, name: s.name, notes: s.notes, mapId: s.map_id, width: s.width, height: s.height, grid: JSON.parse(s.grid), fog: JSON.parse(s.fog), combat: s.combat ? JSON.parse(s.combat) : null, design: s.design ? JSON.parse(s.design) : null,
  light: s.light ? JSON.parse(s.light) : DEFAULT_LIGHT, tokens: tokensOf(db, s.id).map(tokenView).map(({ darkM, ...t }) => ({ ...t, dark: darkM / JSON.parse(s.grid).unit })),
});

export function createScenesRouter({ db, events, history }) {
  const r = Router();
  const changed = (s) => events.emit('scene', s.campaign_id, s.id);
  const sceneOf = (req) => { const s = sceneRow(db, req.params.id); need(s, 'El escenario no existe', 404); dmAccess(db, s.campaign_id, req.user); return s; };
  const mapOf = (req) => { const s = sceneOf(req); need(s.kind === 'map', 'Un diálogo no tiene mapa'); return s; };
  const tokenOf = (req) => {
    const t = tokenById(db, req.params.id);
    need(t, 'La ficha no existe', 404);
    const s = sceneRow(db, t.scene_id); dmAccess(db, s.campaign_id, req.user);
    return { t, s };
  };
  const list = (cid) => db.all('SELECT s.*, (SELECT COUNT(*) FROM tokens WHERE scene_id=s.id) AS n FROM scenes s WHERE campaign_id=? ORDER BY sort, created_at', cid)
    .map((s) => ({ id: s.id, kind: s.kind, name: s.name, mapId: s.map_id, tokens: s.n, design: s.design ? JSON.parse(s.design) : null }));

  r.get('/campaigns/:id/scenes', (req, res) => { const c = dmAccess(db, req.params.id, req.user); res.json({ activeId: c.active_scene_id, scenes: list(c.id) }); });

  r.post('/campaigns/:id/scenes', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user);
    const { n, m } = db.get('SELECT COUNT(*) AS n, COALESCE(MAX(sort),0) AS m FROM scenes WHERE campaign_id=?', c.id);
    need(n < 200, 'Máximo 200 escenarios por campaña');
    const id = newId();
    db.run('INSERT INTO scenes(id,campaign_id,kind,name,notes,map_id,width,height,grid,light,sort,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', id, c.id, oneOf(req.body.kind, 'Tipo', ['map', 'talk'], 'map'), text(req.body.name, 'Nombre', { min: 1, max: 80 }), '',
      ownAsset(db, req.body.mapId ?? null, req.user, 'image'), num(req.body.width, 'Ancho', { min: 200, max: 12000, def: 1400, integer: true }),
      num(req.body.height, 'Alto', { min: 200, max: 12000, def: 1050, integer: true }), JSON.stringify(parseGrid(req.body.grid)), JSON.stringify(parseLight(req.body.light)), m + 1, now());
    if (!c.active_scene_id) db.run('UPDATE campaigns SET active_scene_id=? WHERE id=?', id, c.id);
    events.emit('scenes', c.id);
    res.status(201).json(sceneView(db, sceneRow(db, id)));
  });

  r.put('/campaigns/:id/scenes/order', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user), ids = req.body.ids;
    need(Array.isArray(ids) && ids.length <= 200 && ids.every((x) => typeof x === 'string'), 'Orden no válido');
    db.tx(() => ids.forEach((id, i) => db.run('UPDATE scenes SET sort=? WHERE id=? AND campaign_id=?', i, id, c.id)));
    events.emit('scenes', c.id);
    res.json({ ok: true });
  });

  r.put('/campaigns/:id/active-scene', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user), s = sceneRow(db, String(req.body.id));
    need(s?.campaign_id === c.id, 'El escenario no existe', 404);
    db.run('UPDATE campaigns SET active_scene_id=? WHERE id=?', s.id, c.id);
    events.emit('scene:active', c.id, s.id);
    res.json({ ok: true });
  });

  r.get('/scenes/:id', (req, res) => res.json(sceneView(db, sceneOf(req))));

  r.patch('/scenes/:id', (req, res) => {
    const s = sceneOf(req), b = req.body, talk = s.kind === 'talk';
    need(b.speakerId == null || (talk && db.get('SELECT 1 FROM tokens WHERE id=? AND scene_id=?', String(b.speakerId), s.id)), 'Ese personaje no está en la conversación');
    db.run('UPDATE scenes SET name=?, notes=?, map_id=?, width=?, height=?, grid=?, light=?, speaker=? WHERE id=?', text(b.name, 'Nombre', { min: 1, max: 80, def: s.name }),
      text(b.notes, 'Notas', { max: 20000, def: s.notes }), b.mapId === undefined ? s.map_id : ownAsset(db, b.mapId, req.user, 'image'),
      num(b.width, 'Ancho', { min: 200, max: 12000, def: s.width, integer: true }), num(b.height, 'Alto', { min: 200, max: 12000, def: s.height, integer: true }),
      JSON.stringify(parseGrid(b.grid, JSON.parse(s.grid))), b.light === undefined || talk ? s.light : JSON.stringify(parseLight(b.light)), b.speakerId === undefined ? s.speaker : b.speakerId, s.id);
    changed(s); events.emit('scenes', s.campaign_id);
    res.json(sceneView(db, sceneRow(db, s.id)));
  });

  r.patch('/scenes/:id/fog', (req, res) => {
    const s = mapOf(req), fog = changeFog(JSON.parse(s.fog), req.body, s);
    db.run('UPDATE scenes SET fog=? WHERE id=?', JSON.stringify(fog), s.id);
    changed(s); res.json(fog);
  });

  /** Guarda el mapa dibujado entero. Sin imagen de fondo, el dibujo manda en el tamaño del escenario. */
  r.put('/scenes/:id/design', (req, res) => {
    const s = mapOf(req), d = parseDesign(req.body.design), own = d && !s.map_id;
    const grid = JSON.parse(s.grid); if (own && !s.design) Object.assign(grid, { size: d.cell, ox: 0, oy: 0 });
    db.run('UPDATE scenes SET design=?, width=?, height=?, grid=? WHERE id=?', d && JSON.stringify(d), own ? Math.max(200, Math.round(d.cols * d.cell)) : s.width, own ? Math.max(200, Math.round(d.rows * d.cell)) : s.height, JSON.stringify(grid), s.id);
    if (own) db.run('UPDATE tokens SET x=MIN(x,?), y=MIN(y,?) WHERE scene_id=?', d.cols * d.cell, d.rows * d.cell, s.id);
    changed(s); res.json({ ok: true });
  });

  r.delete('/scenes/:id', (req, res) => {
    const s = sceneOf(req);
    db.run('DELETE FROM scenes WHERE id=?', s.id);
    changed(s); events.emit('scenes', s.campaign_id);
    res.json({ ok: true });
  });

  /** Copia todas las columnas salvo las indicadas: así las columnas de migraciones futuras se copian solas. */
  const copyRow = (table, row, over) => {
    const o = { ...row, ...over }, k = Object.keys(o);
    db.run(`INSERT INTO ${table}(${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`, ...Object.values(o));
  };
  r.post('/scenes/:id/duplicate', (req, res) => {
    const s = sceneOf(req), id = newId();
    db.tx(() => {
      copyRow('scenes', s, { id, combat: null, speaker: null, name: `${s.name} (copia)`.slice(0, 80), created_at: now() });
      for (const t of db.all('SELECT * FROM tokens WHERE scene_id=?', s.id)) copyRow('tokens', t, { id: newId(), scene_id: id });
      for (const t of db.all('SELECT * FROM tracks WHERE scene_id=?', s.id)) copyRow('tracks', t, { id: newId(), scene_id: id });
    });
    events.emit('scenes', s.campaign_id);
    res.status(201).json(sceneView(db, sceneRow(db, id)));
  });

  const glow = (v, def) => num(v, 'Luz', { min: 0, max: 40, def });
  const pos = (v, name, max, def) => Math.min(max, Math.max(0, num(v, name, { def })));
  r.post('/scenes/:id/tokens', (req, res) => {
    const s = sceneOf(req), b = req.body;
    need(db.get('SELECT COUNT(*) AS n FROM tokens WHERE scene_id=?', s.id).n < 200, 'Máximo 200 fichas por escenario');
    const id = newId(), c = b.characterId == null ? null : db.get('SELECT * FROM characters WHERE id=? AND campaign_id=?', String(b.characterId), s.campaign_id);
    need(b.characterId == null || c, 'El personaje no existe', 404);
    need((c?.kind !== 'pc' && !(c && s.kind === 'talk')) || !db.get('SELECT 1 FROM tokens WHERE scene_id=? AND character_id=?', s.id, c.id), s.kind === 'talk' ? 'Ese personaje ya está en la conversación' : 'Ese personaje ya está en el escenario');
    need(s.kind === 'map' || db.get('SELECT COUNT(*) AS n FROM tokens WHERE scene_id=?', s.id).n < 12, 'Máximo 12 participantes en una conversación');
    // Los enemigos copian la vida de su hoja: varios goblins comparten hoja pero no heridas.
    const bars = b.bars ?? (c && c.kind !== 'pc' ? sheetBars(JSON.parse(c.sheet)).map((x) => ({ ...x, value: x.max, visible: false })) : []);
    const [image, icon] = b.imageId === undefined && c ? [c.portrait_id, c.icon] : pickImage(db, b.imageId, req.user), detail = pickDetail(db, b.detailId, req.user);
    db.run('INSERT INTO tokens(id,scene_id,character_id,kind,name,image_id,icon,detail_id,detail_icon,x,y,size,hidden,bars,light,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id, s.id, c?.id ?? null,
      oneOf(b.kind, 'Tipo', ['pc', 'npc', 'enemy'], c?.kind), text(b.name, 'Nombre', { min: 1, max: 60, def: c?.name }), image, icon, ...detail,
      pos(b.x, 'x', s.width, s.width / 2), pos(b.y, 'y', s.height, s.height / 2), num(b.size, 'Tamaño', { min: 0.5, max: 8, def: 1 }), b.hidden ? 1 : 0,
      JSON.stringify(parseBars(bars)), glow(b.light, 0), now());
    changed(s);
    res.status(201).json(tokenView(tokenById(db, id)));
  });

  r.patch('/tokens/:id', (req, res) => {
    const { t, s } = tokenOf(req), b = { ...req.body };
    history.act(s.id, {}, () => editToken(t, s, b, req.user));
    changed(s);
    res.json(tokenView(tokenById(db, t.id)));
  });
  function editToken(t, s, b, user) {
    if (isLinked(t)) {
      if (b.bars !== undefined) {
        storeSheet({ db, events }, t.character_id, applyBars(JSON.parse(t.c_sheet), parseBars(b.bars)));
        events.emit('character', s.campaign_id, t.character_id);
      }
      for (const k of ['bars', 'name', 'imageId', 'detailId', 'kind']) delete b[k]; // se editan en la hoja
    }
    const [image, icon] = b.imageId === undefined || (t.image_id && b.imageId === t.image_id) ? [t.image_id, t.icon] : pickImage(db, b.imageId, user);
    const detail = b.detailId === undefined || (t.detail_id && b.detailId === t.detail_id) ? [t.detail_id, t.detail_icon] : pickDetail(db, b.detailId, user);
    db.run('UPDATE tokens SET kind=?, name=?, image_id=?, icon=?, detail_id=?, detail_icon=?, x=?, y=?, size=?, hidden=?, bars=?, conditions=?, light=? WHERE id=?', oneOf(b.kind, 'Tipo', ['pc', 'npc', 'enemy'], t.kind),
      text(b.name, 'Nombre', { min: 1, max: 60, def: t.name }), image, icon, ...detail,
      pos(b.x, 'x', s.width, t.x), pos(b.y, 'y', s.height, t.y), num(b.size, 'Tamaño', { min: 0.5, max: 8, def: t.size }),
      b.hidden === undefined ? t.hidden : b.hidden ? 1 : 0, b.bars === undefined ? t.bars : JSON.stringify(parseBars(b.bars)),
      b.conditions === undefined ? t.conditions : JSON.stringify(parseConditions(b.conditions)), glow(b.light, t.light), t.id);
  }

  r.delete('/tokens/:id', (req, res) => { const { t, s } = tokenOf(req); db.run('DELETE FROM tokens WHERE id=?', t.id); changed(s); res.json({ ok: true }); });
  return r;
}
