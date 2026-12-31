import { charactersFor } from '../characters.js';
import { membersOf } from '../campaigns.js';
import { combatView } from '../combat.js';
import { playerDesign } from '../design.js';
import { historyOf } from '../history.js';
import { sceneRow, sceneView } from '../scenes.js';
import { sightFor, viewersOf } from '../vision.js';

/** El recorte por la niebla es igual para todos los jugadores: se calcula una vez por cambio. */
const cache = new Map();
function designFor(row, s) {
  if (!row.design) return null;
  const c = cache.get(row.id); if (c && c.design === row.design && c.fog === row.fog) return c.out;
  const out = playerDesign(s.design, s.fog);
  if (cache.size > 50) cache.clear();
  cache.set(row.id, { design: row.design, fog: row.fog, out }); return out;
}

/**
 * Lo que ve cada uno. Todo lo que sale por el WebSocket hacia un jugador pasa por aquí:
 * sin notas del DM, sin fichas ocultas o bajo la niebla, sin contadores privados y sin enlaces a hojas de enemigos.
 */
export function sceneFor(db, sceneId, user, isDM) {
  const row = sceneId && sceneRow(db, sceneId);
  if (!row) return null;
  const s = sceneView(db, row);
  if (isDM) return { ...s, combat: combatView(s), ...(s.combat ? { history: historyOf(db, s.id) } : {}) };
  const sees = sightFor(s, user.id);
  s.combat = combatView(s, sees); if (!s.tokens.some((t) => t.id === s.speakerId && sees(t))) s.speakerId = null; // si habla alguien oculto, no se dice
  const { notes: _n, ...pub } = s;
  return { ...pub, design: designFor(row, s), fog: s.fog.on ? s.fog : { on: false, ops: [] }, viewers: s.light.on ? viewersOf(s, user.id).map((t) => t.id) : [], tokens: s.tokens.filter((t) => sees(t)).map(({ detailSet: _d, ...t }) => ({ ...t, characterId: t.linked ? t.characterId : null, bars: t.bars.filter((b) => b.visible) })) };
}
const saveFor = ({ ab, dice, luck, ok, pc, mod, total }) => ({ ab, ...(dice ? { dice } : {}), ...(luck ? { luck } : {}), ok, ...(pc ? { pc, mod, total } : {}) });
/**
 * Una tirada, según quién la mira. De un ataque, el jugador sabe si acierta y cuánto daño hace, pero no la CA, ni la vida que se ha restado,
 * ni a quién iba si entonces no veía al objetivo. De una salvación sabe el dado y si se supera; el bono y el total, solo de los personajes. En un combate fácil (`steps`), tampoco quién ataca si no lo veía; de los que sí, sabe cuál es su ficha.
 */
export function rollFor(r, user, isDM) {
  if (isDM) return r;
  if (r.secret) return null;
  if (!r.hits) return r;
  const { from, fromSeen, ...q } = r, on = (l) => !l || l.includes(user.id);
  return { ...q, ...(from && on(fromSeen) ? { from } : {}), ...(on(fromSeen) ? {} : { name: 'Alguien que no ves' }), hits: r.hits.map(({ ac: _a, tid, life: _l, took: _k, skip: _s, asked: _q, seen, who, save, ...h }) => ({ ...h, who: on(seen) ? who : '', ...(save ? { save: saveFor(save) } : {}), ...(r.steps && on(seen) ? { tid } : {}) })) };
}
/** Los dados de iniciativa de quienes ve cada uno. Sin los demás: contar los dados delataría a los ocultos. */
export function initiativeFor(db, sceneId, dice, user, isDM) {
  if (isDM) return dice;
  const s = sceneView(db, sceneRow(db, sceneId)), sees = sightFor(s, user.id), on = new Set(s.tokens.filter((t) => sees(t)).map((t) => t.id)); return dice.filter((d) => on.has(d.id));
}
export const sceneList = (db, cid) => db.all('SELECT s.id, s.kind, s.name, s.map_id AS mapId, (SELECT COUNT(*) FROM tokens WHERE scene_id=s.id) AS tokens FROM scenes s WHERE campaign_id=? ORDER BY sort, created_at', cid);

export function stateFor(db, campaign, user, isDM, sceneId) {
  return {
    campaign: { id: campaign.id, name: campaign.name, isDM, dm: db.get('SELECT id, display_name AS displayName FROM users WHERE id=?', campaign.owner_id), members: membersOf(db, campaign.id) },
    activeId: campaign.active_scene_id, scenes: isDM ? sceneList(db, campaign.id) : [],
    characters: charactersFor(db, campaign.id, user, isDM), scene: sceneFor(db, sceneId, user, isDM),
  };
}
