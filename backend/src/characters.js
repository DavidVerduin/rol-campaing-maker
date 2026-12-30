import express, { Router } from 'express';
import { pickDetail, pickImage } from './assets.js';
import { access } from './campaigns.js';
import { detailRef, imageRef } from './icons.js';
import { createLimiter } from './lib/ratelimit.js';
import { fail, need, newId, now, oneOf, text } from './lib/util.js';
import { importPdf } from './pdf/import.js';
import { endure, parseSheet } from './sheet.js';

/**
 * Ficha según quién mira: DM y dueño, completa; los compañeros, un resumen de los personajes jugadores;
 * las de PNJ y enemigos no existen para los jugadores.
 */
export function characterFor(c, user, isDM, ownerName) {
  const mine = c.owner_id === user.id && c.kind === 'pc';
  if (!isDM && !mine && c.kind !== 'pc') return null;
  const s = JSON.parse(c.sheet), full = isDM || mine;
  return { id: c.id, campaignId: c.campaign_id, kind: c.kind, name: c.name, portraitId: imageRef(c.portrait_id, c.icon, c.kind), detailId: detailRef({ ...c, image: c.portrait_id }, s), detailSet: Boolean(c.detail_id ?? c.detail_icon), ownerId: c.owner_id, ownerName: ownerName ?? null, canEdit: full,
    summary: { className: s.className, race: s.race, level: s.level, cr: s.cr, hp: { value: s.hp.value, max: s.hp.max } }, sheet: full ? s : null };
}
const Q = 'SELECT c.*, u.display_name AS owner_name FROM characters c LEFT JOIN users u ON u.id=c.owner_id';
export const charactersFor = (db, campaignId, user, isDM) => db.all(`${Q} WHERE c.campaign_id=? ORDER BY c.kind='pc' DESC, c.name COLLATE NOCASE`, campaignId).map((c) => characterFor(c, user, isDM, c.owner_name)).filter(Boolean);

/** Guarda la hoja aplicando los rasgos que reaccionan a perder vida, venga el cambio de la hoja o de la ficha del tablero. */
export function storeSheet({ db, events }, id, next) {
  const c = db.get('SELECT campaign_id, name, kind, sheet FROM characters WHERE id=?', id), saved = endure(JSON.parse(c.sheet), next);
  db.run('UPDATE characters SET sheet=? WHERE id=?', JSON.stringify(saved ?? next), id);
  if (saved && c.kind === 'pc') events.emit('notice', c.campaign_id, `${c.name} aguanta en pie con 1 de vida`);
}

export function createCharactersRouter({ db, events, history }) {
  const r = Router();
  const load = (req, edit) => {
    const c = db.get(`${Q} WHERE c.id=?`, req.params.id);
    need(c, 'El personaje no existe', 404);
    const { isDM } = access(db, c.campaign_id, req.user), v = characterFor(c, req.user, isDM, c.owner_name) ?? fail(404, 'El personaje no existe');
    need(!edit || v.canEdit, 'Solo puedes editar tu propio personaje', 403);
    return { c, isDM, v };
  };
  const owner = (campaign, id) => {
    if (id === null) return null;
    need(id === campaign.owner_id || db.get('SELECT 1 FROM members WHERE campaign_id=? AND user_id=?', campaign.id, String(id)), 'Ese jugador no está en la campaña');
    return id;
  };

  /** Escenario en combate donde está este personaje; si hay varios, el de la mesa. */
  const fighting = (c) => db.get('SELECT s.id FROM tokens t JOIN scenes s ON s.id=t.scene_id JOIN campaigns k ON k.id=s.campaign_id WHERE t.character_id=? AND s.combat IS NOT NULL ORDER BY s.id=k.active_scene_id DESC LIMIT 1', c.id)?.id;

  const pdfs = createLimiter({ max: 20, windowMs: 10 * 60_000 });
  r.post('/characters/import-pdf', express.raw({ type: () => true, limit: '10mb' }), async (req, res) => {
    need(!pdfs.blocked(req.user.id), 'Demasiados PDF seguidos. Espera unos minutos', 429);
    pdfs.hit(req.user.id);
    need(Buffer.isBuffer(req.body) && req.body.length, 'El fichero está vacío');
    res.json(await importPdf(req.body));
  });

  r.get('/campaigns/:id/characters', (req, res) => { const { campaign, isDM } = access(db, req.params.id, req.user); res.json(charactersFor(db, campaign.id, req.user, isDM)); });

  r.post('/campaigns/:id/characters', (req, res) => {
    const { campaign, isDM } = access(db, req.params.id, req.user), b = req.body;
    const kind = isDM ? oneOf(b.kind, 'Tipo', ['pc', 'npc', 'enemy'], 'pc') : 'pc';
    need(db.get('SELECT COUNT(*) AS n FROM characters WHERE campaign_id=?', campaign.id).n < 500, 'Máximo 500 fichas por campaña');
    need(isDM || db.get('SELECT COUNT(*) AS n FROM characters WHERE campaign_id=? AND owner_id=?', campaign.id, req.user.id).n < 5, 'Máximo 5 personajes por jugador');
    const id = newId(), [portrait, icon] = pickImage(db, b.portraitId, req.user), detail = pickDetail(db, b.detailId, req.user);
    db.run('INSERT INTO characters(id,campaign_id,owner_id,kind,name,portrait_id,icon,detail_id,detail_icon,sheet,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', id, campaign.id, isDM ? (kind === 'pc' ? owner(campaign, b.ownerId ?? null) : null) : req.user.id, kind,
      text(b.name, 'Nombre', { min: 1, max: 60 }), portrait, icon, ...detail, JSON.stringify(parseSheet(b.sheet ?? {})), now());
    events.emit('character', campaign.id, id);
    req.params.id = id; res.status(201).json(load(req).v);
  });

  r.get('/characters/:id', (req, res) => res.json(load(req).v));

  r.patch('/characters/:id', (req, res) => {
    const { c, isDM } = load(req, true), b = req.body;
    if (b.ownerId !== undefined) { need(isDM, 'Solo el Dungeon Master asigna personajes', 403); need(c.kind === 'pc', 'Solo se asignan personajes jugadores'); }
    const sheet = b.sheet === undefined ? null : parseSheet(b.sheet, JSON.parse(c.sheet)); // antes de escribir nada, por si no es válida
    const [portrait, icon] = b.portraitId === undefined ? [c.portrait_id, c.icon] : pickImage(db, b.portraitId, req.user);
    const detail = b.detailId === undefined ? [c.detail_id, c.detail_icon] : pickDetail(db, b.detailId, req.user);
    db.run('UPDATE characters SET name=?, portrait_id=?, icon=?, detail_id=?, detail_icon=?, owner_id=? WHERE id=?', text(b.name, 'Nombre', { min: 1, max: 60, def: c.name }),
      portrait, icon, ...detail, b.ownerId === undefined ? c.owner_id : owner(db.get('SELECT * FROM campaigns WHERE id=?', c.campaign_id), b.ownerId), c.id);
    // Lo que el DM cambia en la hoja durante un combate se puede deshacer; lo que cambia el jugador en la suya, es cosa suya.
    if (sheet) history.act(isDM ? fighting(c) : null, {}, () => storeSheet({ db, events }, c.id, sheet));
    events.emit('character', c.campaign_id, c.id);
    res.json(load(req).v);
  });

  r.delete('/characters/:id', (req, res) => {
    const { c } = load(req, true);
    db.tx(() => { if (c.kind === 'pc') db.run('DELETE FROM tokens WHERE character_id=?', c.id); db.run('DELETE FROM characters WHERE id=?', c.id); });
    events.emit('character', c.campaign_id, c.id);
    res.json({ ok: true });
  });
  return r;
}
