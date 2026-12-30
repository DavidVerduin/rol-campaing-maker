import crypto from 'node:crypto';
import { Router } from 'express';
import { ownAsset } from './assets.js';
import { createLimiter } from './lib/ratelimit.js';
import { fail, need, newId, now, oneOf, text } from './lib/util.js';

export const newCode = () => crypto.randomBytes(12).toString('base64url');

/** Paletas de color y fondos. Los valores están en `themes.ts` y `backdrops.ts`, en `frontend/src/app/core/`. */
export const THEMES = ['tapete', 'taberna', 'cripta', 'feerico', 'infierno', 'abismo', 'pergamino', 'oceano', 'corte', 'forja', 'desierto', 'tinta', 'nieve'];
export const BACKDROPS = ['liso', 'piedra', 'panal', 'escamas', 'rombos', 'trenza', 'olas', 'madera', 'estrellas', 'runas', 'dados'];

/** Campaña y papel del usuario. Un ajeno recibe 404: no se revela que existe. */
export function access(db, campaignId, user) {
  const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
  const isDM = c?.owner_id === user.id;
  need(c && (isDM || db.get('SELECT 1 FROM members WHERE campaign_id=? AND user_id=?', campaignId, user.id)), 'La campaña no existe', 404);
  return { campaign: c, isDM };
}
export function dmAccess(db, campaignId, user) {
  const a = access(db, campaignId, user);
  need(a.isDM, 'Solo el Dungeon Master puede hacer esto', 403);
  return a.campaign;
}
export const membersOf = (db, campaignId) => db.all(
  `SELECT u.id, u.display_name AS displayName, m.joined_at AS joinedAt FROM members m JOIN users u ON u.id=m.user_id WHERE m.campaign_id=? ORDER BY m.joined_at`, campaignId);

export const validInvite = (db, code) => typeof code === 'string' && Boolean(db.get('SELECT 1 FROM campaigns WHERE invite_code=?', code));

export function createCampaignsRouter({ db, events }) {
  const r = Router();
  const detail = (c, isDM) => ({
    id: c.id, name: c.name, description: c.description, isDM, coverId: c.cover_id, theme: c.theme, backdrop: c.backdrop,
    dm: db.get('SELECT id, display_name AS displayName FROM users WHERE id=?', c.owner_id),
    members: membersOf(db, c.id),
    ...(isDM ? { inviteCode: c.invite_code } : {}),
  });

  r.get('/', (req, res) => {
    const rows = db.all(`SELECT c.*, u.display_name AS dm_name, (SELECT COUNT(*) FROM members m WHERE m.campaign_id=c.id) AS players
      FROM campaigns c JOIN users u ON u.id=c.owner_id
      WHERE c.owner_id=?1 OR c.id IN (SELECT campaign_id FROM members WHERE user_id=?1) ORDER BY c.created_at DESC`, req.user.id);
    res.json(rows.map((c) => ({ id: c.id, name: c.name, description: c.description, coverId: c.cover_id, isDM: c.owner_id === req.user.id, dmName: c.dm_name, players: c.players })));
  });

  r.post('/', (req, res) => {
    need(db.get('SELECT COUNT(*) AS n FROM campaigns WHERE owner_id=?', req.user.id).n < 50, 'Has llegado al máximo de 50 campañas');
    const id = newId();
    db.run('INSERT INTO campaigns(id,owner_id,name,description,invite_code,created_at) VALUES (?,?,?,?,?,?)', id, req.user.id,
      text(req.body.name, 'Nombre', { min: 1, max: 80 }), text(req.body.description, 'Descripción', { max: 2000, def: '' }), newCode(), now());
    res.status(201).json(detail(db.get('SELECT * FROM campaigns WHERE id=?', id), true));
  });

  r.get('/:id', (req, res) => { const { campaign, isDM } = access(db, req.params.id, req.user); res.json(detail(campaign, isDM)); });

  r.patch('/:id', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user);
    db.run('UPDATE campaigns SET name=?, description=?, cover_id=?, theme=?, backdrop=? WHERE id=?', text(req.body.name, 'Nombre', { min: 1, max: 80, def: c.name }),
      text(req.body.description, 'Descripción', { max: 2000, def: c.description }),
      req.body.coverId === undefined ? c.cover_id : ownAsset(db, req.body.coverId, req.user, 'image'), oneOf(req.body.theme, 'Paleta', THEMES, c.theme), oneOf(req.body.backdrop, 'Fondo', BACKDROPS, c.backdrop), c.id);
    if (req.body.theme !== undefined || req.body.backdrop !== undefined) events.emit('theme', c.id);
    res.json(detail(db.get('SELECT * FROM campaigns WHERE id=?', c.id), true));
  });

  r.delete('/:id', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user);
    db.run('DELETE FROM campaigns WHERE id=?', c.id);
    events.emit('campaign:deleted', c.id);
    res.json({ ok: true });
  });

  /** Enseñar una imagen a toda la mesa. */
  r.put('/:id/handout', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user), id = ownAsset(db, req.body.imageId ?? null, req.user, 'image');
    db.run('UPDATE campaigns SET handout=? WHERE id=?', id && JSON.stringify({ imageId: id }), c.id);
    events.emit('handout', c.id); res.json({ ok: true });
  });

  r.post('/:id/invite', (req, res) => {
    const c = dmAccess(db, req.params.id, req.user);
    const code = newCode();
    db.run('UPDATE campaigns SET invite_code=? WHERE id=?', code, c.id);
    res.json({ inviteCode: code });
  });

  r.delete('/:id/members/:userId', (req, res) => {
    const { campaign, isDM } = access(db, req.params.id, req.user);
    need(isDM || req.params.userId === req.user.id, 'Solo el Dungeon Master puede expulsar jugadores', 403);
    need(db.run('DELETE FROM members WHERE campaign_id=? AND user_id=?', campaign.id, req.params.userId).changes, 'No es jugador de la campaña', 404);
    if (isDM && req.params.userId !== req.user.id) db.run('UPDATE campaigns SET invite_code=? WHERE id=?', newCode(), campaign.id); // con el enlace anterior podría volver
    events.emit('member:removed', campaign.id, req.params.userId);
    res.json({ ok: true });
  });
  return r;
}

export function createInvitesRouter({ db, events }) {
  const r = Router();
  const misses = createLimiter({ max: 20, windowMs: 15 * 60_000 });
  const find = (req) => {
    need(!misses.blocked(req.ip), 'Demasiados intentos. Espera unos minutos', 429);
    const c = db.get('SELECT * FROM campaigns WHERE invite_code=?', req.params.code);
    if (!c) { misses.hit(req.ip); fail(404, 'La invitación no es válida o ha caducado'); }
    return c;
  };
  r.get('/:code', (req, res) => {
    const c = find(req);
    const joined = c.owner_id === req.user.id || Boolean(db.get('SELECT 1 FROM members WHERE campaign_id=? AND user_id=?', c.id, req.user.id));
    res.json({ name: c.name, description: c.description, dmName: db.get('SELECT display_name AS n FROM users WHERE id=?', c.owner_id).n, joined, id: joined ? c.id : undefined });
  });
  r.post('/:code', (req, res) => {
    const c = find(req);
    if (c.owner_id !== req.user.id) {
      need(db.get('SELECT COUNT(*) AS n FROM members WHERE campaign_id=?', c.id).n < 20, 'La campaña está completa');
      db.run('INSERT OR IGNORE INTO members VALUES (?,?,?)', c.id, req.user.id, now());
      events.emit('member:joined', c.id, req.user.id);
    }
    res.json({ id: c.id });
  });
  return r;
}
