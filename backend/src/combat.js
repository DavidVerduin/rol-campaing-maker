import crypto from 'node:crypto';
import { Router } from 'express';
import { access, dmAccess } from './campaigns.js';
import { rollDice } from './dice.js';
import { sceneRow, sceneView, tokensOf } from './scenes.js';
import { fail, need, num } from './lib/util.js';
import { sightFor } from './vision.js';

/**
 * Combate de un escenario: {round, current, order:[{id, init, mod}]}. `init` null = aún no ha tirado.
 * `easy`: combate fácil, según el ajuste de la campaña al empezarlo. `wait`: falta que el DM tire la iniciativa de todos.
 * `aim`: a quién apunta quien tiene el turno.
 */
const bonus = (t) => { if (!t.c_sheet) return 0; const s = JSON.parse(t.c_sheet); return Math.floor(((s.abilities?.dex ?? 10) - 10) / 2) + (s.initBonus ?? 0); };
const sorted = (o) => [...o].sort((a, b) => (b.init ?? -99) - (a.init ?? -99) || b.mod - a.mod);
const d20 = () => crypto.randomInt(1, 21);

/** Un jugador no ve a los ocultos ni a los que están bajo la niebla; si es su turno, no se dice de quién es ni a quién apunta. */
export function combatView(scene, sees = () => true) {
  const c = scene.combat; if (!c) return null;
  const by = new Map(scene.tokens.map((t) => [t.id, t])), order = sorted(c.order).filter((o) => by.has(o.id) && sees(by.get(o.id))).map((o) => ({ id: o.id, init: o.init }));
  const current = order.some((o) => o.id === c.current) ? c.current : null, aim = current ? (c.aim ?? []).filter((id) => by.has(id) && sees(by.get(id))) : [];
  return { ...(c.easy ? { easy: true } : {}), ...(c.wait ? { wait: true } : {}), round: c.round, current, order, ...(aim.length ? { aim } : {}) };
}

export function attachCombat({ db, events, history }) {
  const r = Router();
  const save = (s, c) => { db.run('UPDATE scenes SET combat=? WHERE id=?', c && JSON.stringify(c), s.id); events.emit('scene', s.campaign_id, s.id); };
  const load = (req) => { const s = sceneRow(db, req.params.id); need(s, 'El escenario no existe', 404); dmAccess(db, s.campaign_id, req.user); return { s, c: s.combat ? JSON.parse(s.combat) : null, tokens: tokensOf(db, s.id) }; };
  // Los jugadores tiran la suya; la del resto sale sola.
  const entry = (t) => { const mod = bonus(t); return { id: t.id, mod, init: t.c_kind === 'pc' && t.c_owner ? null : d20() + mod }; };

  const nameOf = (t) => (t.c_kind === 'pc' ? t.c_name : t.name);
  const start = (s, tokens) => {
    // En el combate fácil nadie tira la suya: entran todos y el DM tira por la mesa entera.
    if (db.get('SELECT easy FROM campaigns WHERE id=?', s.campaign_id).easy) { history.clear(s.id); return save(s, { easy: true, wait: true, round: 1, current: null, started: false, order: tokens.map((t) => ({ id: t.id, mod: bonus(t), init: null })) }); }
    const order = tokens.map(entry); save(s, { round: 1, current: sorted(order)[0].id, started: false, order }); history.begin(s.id, 'tirar la iniciativa', { t: 'start' });
  };
  history.replay.start = (_e, sid) => start(sceneRow(db, sid), tokensOf(db, sid));
  /** La iniciativa de todos a la vez, cada uno con su bono y sus rasgos. Cada cual recibe solo los dados de quienes ve. */
  const everyone = (s, c, tokens) => {
    const by = new Map(tokens.map((t) => [t.id, t])), dice = []; c.order = c.order.filter((o) => by.has(o.id));
    for (const o of c.order) {
      const t = by.get(o.id), mod = bonus(t), r = rollDice(`1d20${mod < 0 ? '' : '+'}${mod}`, '', undefined, !!t.c_sheet && !!JSON.parse(t.c_sheet).traits?.includes('lucky'));
      o.mod = mod; o.init = r.total; dice.push({ id: t.id, name: nameOf(t), v: r.dice.find((d) => !d.drop).v, mod, total: r.total, ...(r.luck ? { luck: true } : {}), ...(t.c_kind === 'pc' && t.c_owner ? { by: t.c_owner } : {}) });
    }
    delete c.wait; delete c.aim; c.round = 1; c.started = false; c.current = sorted(c.order)[0]?.id ?? null;
    events.emit('initiative', s.campaign_id, s.id, dice); save(s, c); history.begin(s.id, 'tirar la iniciativa', { t: 'everyone' });
  };
  history.replay.everyone = (_e, sid) => { const s = sceneRow(db, sid); everyone(s, JSON.parse(s.combat), tokensOf(db, sid)); };
  r.post('/scenes/:id/combat', (req, res) => {
    const { s, tokens } = load(req); need(s.kind === 'map', 'En un diálogo no se combate'); need(tokens.length, 'Coloca alguna ficha antes de empezar');
    start(s, tokens); res.status(201).json({ ok: true });
  });
  r.patch('/scenes/:id/combat', (req, res) => {
    const { s, c, tokens } = load(req), b = req.body; need(c, 'No hay ningún combate', 409);
    if (b.roll) { need(c.wait, 'La iniciativa ya está tirada', 409); everyone(s, c, tokens); return res.json({ ok: true }); }
    need(!c.wait || b.add || b.remove, 'Primero hay que tirar la iniciativa', 409);
    const who = (id) => { const t = tokens.find((x) => x.id === id); return t ? nameOf(t) : ''; };
    const label = b.add ? `añadir a ${who(b.add)} al combate` : b.set ? `iniciativa de ${who(b.set.id)}` : b.remove ? `sacar a ${who(b.remove)} del combate` : b.next > 0 ? 'pasar turno' : 'volver al turno anterior';
    history.act(s.id, { label, ...(b.add ? { again: { t: 'add', id: b.add } } : {}) }, () => change(s, c, tokens, b)); res.json({ ok: true });
  });
  history.replay.add = (e, sid) => { const s = sceneRow(db, sid), tokens = tokensOf(db, sid), t = tokens.find((x) => x.id === e.id); need(t, 'La ficha ya no está en el escenario'); history.act(sid, { label: `añadir a ${nameOf(t)} al combate`, again: e }, () => change(s, JSON.parse(s.combat), tokens, { add: e.id })); };
  function change(s, c, tokens, b) {
    const ids = new Set(tokens.map((t) => t.id)), was = c.current; c.order = c.order.filter((o) => ids.has(o.id));
    if (b.add) { const t = tokens.find((x) => x.id === b.add) ?? fail(404, 'La ficha no existe'); if (!c.order.some((o) => o.id === t.id)) c.order.push(c.wait ? { ...entry(t), init: null } : entry(t)); }
    if (b.set) { const o = c.order.find((x) => x.id === b.set.id) ?? fail(404, 'Esa ficha no está en el combate'); o.init = num(b.set.init, 'Iniciativa', { min: -20, max: 99, integer: true }); if (!c.started) c.current = sorted(c.order)[0].id; }
    if (b.next) {
      const l = sorted(c.order); need(l.length, 'No queda nadie en el combate'); let i = l.findIndex((o) => o.id === c.current);
      i += b.next > 0 ? 1 : -1; c.started = true; if (i >= l.length) { i = 0; c.round++; } else if (i < 0) { if (c.round > 1) { c.round--; i = l.length - 1; } else i = 0; } c.current = l[i].id;
    }
    if (b.remove) { const l = sorted(c.order), i = l.findIndex((o) => o.id === b.remove); if (c.current === b.remove && l.length > 1) { c.current = l[(i + 1) % l.length].id; if (i === l.length - 1) c.round++; } c.order = c.order.filter((o) => o.id !== b.remove); }
    if (c.current !== was) delete c.aim;
    if (!c.order.length) history.clear(s.id);
    save(s, c.order.length ? c : null);
  }
  /** «Fin del turno»: el DM, siempre; un jugador, solo en el suyo. `turn` evita que dos pulsaciones pasen dos turnos. */
  r.post('/scenes/:id/combat/end-turn', (req, res) => {
    const s = sceneRow(db, req.params.id); need(s, 'El escenario no existe', 404); const { isDM } = access(db, s.campaign_id, req.user), c = s.combat && JSON.parse(s.combat), tokens = tokensOf(db, s.id), t = c && tokens.find((x) => x.id === c.current);
    need(isDM || (c?.easy && t?.c_kind === 'pc' && t.c_owner === req.user.id), 'No es tu turno', 403); need(c && !c.wait && req.body.turn === c.current, 'Ese turno ya ha terminado', 409);
    history.act(s.id, { label: 'pasar turno' }, () => change(s, c, tokens, { next: 1 })); res.json({ ok: true });
  });
  /** A quién apunta quien tiene el turno, para enseñarlo a toda la mesa. No es una acción: no va al historial. */
  const aimed = (hub) => (u, m) => {
    const s = sceneRow(db, hub.viewing(u)), c = s?.combat && JSON.parse(s.combat); if (!c?.easy || c.wait || !Array.isArray(m.ids) || m.ids.length > 20) return;
    const v = sceneView(db, s), t = tokensOf(db, s.id).find((x) => x.id === c.current); if (!t || !(u.isDM || (t.c_kind === 'pc' && t.c_owner === u.user.id))) return;
    const sees = u.isDM ? () => true : sightFor(v, u.user.id), aim = [...new Set(m.ids)].filter((id) => v.tokens.some((x) => x.id === id && sees(x)));
    if (JSON.stringify(aim) !== JSON.stringify(c.aim ?? [])) save(s, { ...c, aim });
  };
  r.delete('/scenes/:id/combat', (req, res) => { const { s } = load(req); history.clear(s.id); save(s, null); res.json({ ok: true }); });

  /** La tirada de iniciativa hecha desde la hoja se apunta sola en el combate de la mesa. */
  const rolled = (campaign, characterId, total) => {
    const s = campaign.active_scene_id && sceneRow(db, campaign.active_scene_id), c = s?.combat && JSON.parse(s.combat); if (!c || c.wait) return;
    const t = tokensOf(db, s.id).find((x) => x.character_id === characterId && x.c_kind === 'pc'), o = t && c.order.find((x) => x.id === t.id);
    if (o && o.init === null) { o.init = total; if (!c.started) c.current = sorted(c.order)[0].id; save(s, c); }
  };
  return { router: r, rolled, aimed };
}
