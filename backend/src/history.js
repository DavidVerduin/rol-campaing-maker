import { need } from './lib/util.js';
import { isLinked, sceneRow, tokensOf } from './scenes.js';

const KEEP = 50, J = JSON.parse;
const last = (db, sid) => db.get('SELECT * FROM history WHERE scene_id=? AND undone=0 ORDER BY id DESC LIMIT 1', sid);
const next = (db, sid) => db.get('SELECT * FROM history WHERE scene_id=? AND undone=1 ORDER BY id LIMIT 1', sid);
/** Lo que harían los tres botones del DM, o null si no hay nada que hacer. Relanzar solo se ofrece si hay dados. */
export function historyOf(db, sid) {
  const u = last(db, sid), r = next(db, sid), dice = (e) => (e && J(e.data).again ? e.label : null);
  return { undo: u && !J(u.data).fixed ? u.label : null, redo: r?.label ?? null, again: dice(r ?? u) };
}

/** Lo que cuenta una ficha, como [clave, nombre, valor]: en una enlazada, la vida y los recursos de su hoja; en las demás, sus contadores. */
const counts = (t) => {
  if (!isLinked(t)) return J(t.bars).map((b, i) => [String(i), b.label.toLowerCase(), b.value]);
  const s = J(t.c_sheet); return [['hp', 'vida', s.hp.value], ['temp', 'vida temporal', s.hp.temp], ...s.resources.map((r) => [`r:${r.label}`, r.label.toLowerCase(), r.value])];
};
const add = (a, b) => { for (const [k, v] of Object.entries(b)) if (!(a[k] = (a[k] ?? 0) + v)) delete a[k]; return a; };
/** Suma dos cambios de estados: lo que uno pone y el otro quita no cuenta. */
const marks = ([p, q], [r, s]) => { const less = (a, b) => a.filter((c) => !b.includes(c)); return [[...new Set([...less(p, s), ...less(r, q)])], [...new Set([...less(q, r), ...less(s, p)])]]; };
const list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]);

/**
 * Historial del combate de un escenario. Las acciones no se apuntan a mano: `act` mira el estado antes y después y guarda la diferencia.
 * Guardar diferencias y no copias permite deshacer sin pisar lo que un jugador haya cambiado en su hoja mientras tanto.
 */
export function createHistory({ db, events }) {
  const h = { replay: {}, publish: () => {} };
  const snap = (s) => ({
    combat: s.combat, rolls: new Map(db.all('SELECT id, data FROM rolls WHERE campaign_id=?', s.campaign_id).map((r) => [r.id, r.data])),
    tokens: new Map(tokensOf(db, s.id).map((t) => [t.id, { name: isLinked(t) ? t.c_name : t.name, at: [t.x, t.y], cond: J(t.conditions), n: counts(t) }])),
  });
  function diff(a, b) {
    const d = { t: {}, made: [], r: [] }, said = [];
    if (a.combat !== b.combat) d.c = [a.combat, b.combat];
    for (const [id, y] of b.tokens) {
      const x = a.tokens.get(id); if (!x) continue; const o = {};
      if (x.at[0] !== y.at[0] || x.at[1] !== y.at[1]) { o.at = [x.at, y.at]; said.push(`mover a ${y.name}`); }
      const more = y.cond.filter((c) => !x.cond.includes(c)), less = x.cond.filter((c) => !y.cond.includes(c));
      if (more.length || less.length) { o.cond = [more, less]; said.push(`estados de ${y.name}`); }
      const was = new Map(x.n.map(([k, , v]) => [k, v])), n = y.n.filter(([k, , v]) => was.has(k) && v !== was.get(k)).map(([k, name, v]) => [k, v - was.get(k), name]);
      if (n.length) { const [, v, name] = n[0]; o.n = Object.fromEntries(n); said.push(`${name} de ${y.name} ${v < 0 ? '−' : '+'}${Math.abs(v)}`); }
      if (Object.keys(o).length) d.t[id] = o;
    }
    for (const [id, data] of b.rolls) { if (!a.rolls.has(id)) d.made.push(id); else if (a.rolls.get(id) !== data) d.r.push([id, a.rolls.get(id), data]); }
    return { d, said: list(said), any: !!d.c || Object.keys(d.t).length > 0 || d.r.length > 0 };
  }
  /** El daño que el DM confirma después forma parte del ataque que lo causó. */
  function merge(e, d) {
    const data = J(e.data);
    for (const [id, o] of Object.entries(d.t)) { const p = (data.d.t[id] ??= {}); if (o.n) p.n = add(p.n ?? {}, o.n); if (o.cond) p.cond = marks(p.cond ?? [[], []], o.cond); }
    db.run('UPDATE history SET data=? WHERE id=?', JSON.stringify(data), e.id);
  }
  const push = (sid, label, data) => {
    db.run('INSERT INTO history (scene_id, label, data) VALUES (?,?,?)', sid, label.slice(0, 160), JSON.stringify(data));
    db.run('DELETE FROM history WHERE scene_id=?1 AND id <= (SELECT id FROM history WHERE scene_id=?1 ORDER BY id DESC LIMIT 1 OFFSET ?2)', sid, KEEP);
  };

  /** Hace algo y, si el escenario está en combate, lo apunta. `again` es lo necesario para volver a tirarlo; `force` lo apunta aunque solo haya dados. */
  h.act = (sid, { label, again, force } = {}, fn) => {
    const s = sid && sceneRow(db, sid); if (!s?.combat) return fn();
    const a = snap(s), out = fn(), z = sceneRow(db, sid); if (!z?.combat) return out;
    const { d, said, any } = diff(a, snap(z)); if (!any && !(force && d.made.length)) return out;
    db.run('DELETE FROM history WHERE scene_id=? AND undone=1', sid);
    const from = d.r.length && !d.c ? db.all('SELECT * FROM history WHERE scene_id=? ORDER BY id DESC', sid).find((e) => d.r.every(([id]) => J(e.data).d.made.includes(id))) : null;
    if (from) merge(from, d); else push(sid, label ?? said ?? 'cambio', { d, ...(again ? { again } : {}) });
    events.emit('scene', s.campaign_id, sid); return out;
  };
  h.clear = (sid) => db.run('DELETE FROM history WHERE scene_id=?', sid);
  /** El combate empieza de cero: su primera tirada se puede repetir, pero no deshacer (para eso está terminarlo). */
  h.begin = (sid, label, again) => { h.clear(sid); push(sid, label, { d: { t: {}, made: [], r: [] }, again, fixed: true }); };

  function apply(sid, { d }, way) {
    const s = sceneRow(db, sid), back = way < 0, touched = new Set(), clamp = (v, max) => Math.max(0, max ? Math.min(max, v) : v);
    if (d.c) db.run('UPDATE scenes SET combat=? WHERE id=?', d.c[back ? 0 : 1], sid);
    for (const t of tokensOf(db, sid)) {
      const o = d.t[t.id]; if (!o) continue;
      if (o.at) db.run('UPDATE tokens SET x=?, y=? WHERE id=?', ...o.at[back ? 0 : 1], t.id);
      if (o.cond) { const [plus, minus] = back ? [o.cond[1], o.cond[0]] : o.cond; db.run('UPDATE tokens SET conditions=? WHERE id=?', JSON.stringify([...new Set([...J(t.conditions).filter((c) => !minus.includes(c)), ...plus])]), t.id); }
      if (!o.n) continue; const n = (k) => way * (o.n[k] ?? 0);
      // Se escribe directamente: los rasgos que saltan al perder vida ya están contados en la diferencia.
      if (isLinked(t)) { const c = J(t.c_sheet); db.run('UPDATE characters SET sheet=? WHERE id=?', JSON.stringify({ ...c, hp: { ...c.hp, value: clamp(c.hp.value + n('hp'), c.hp.max), temp: clamp(c.hp.temp + n('temp')) }, resources: c.resources.map((r) => ({ ...r, value: clamp(r.value + n(`r:${r.label}`), r.max) })) }), t.character_id); touched.add(t.character_id); }
      else db.run('UPDATE tokens SET bars=? WHERE id=?', JSON.stringify(J(t.bars).map((b, i) => (n(i) ? { ...b, value: clamp(b.value + n(i), b.max) } : b))), t.id);
    }
    const roll = (id, fn) => { const r = db.get('SELECT id, secret, data FROM rolls WHERE id=?', id); if (!r) return; const v = fn(J(r.data)); db.run('UPDATE rolls SET data=? WHERE id=?', JSON.stringify(v), id); h.publish(s.campaign_id, 'rolled', { ...v, id, secret: !!r.secret }); };
    for (const id of d.made) roll(id, ({ undone: _u, ...r }) => (back ? { ...r, undone: true } : r));
    for (const [id, before, after] of d.r) roll(id, () => J(back ? before : after));
    for (const id of touched) events.emit('character', s.campaign_id, id);
    events.emit('scene', s.campaign_id, sid);
  }
  const mark = (sid, e, undone) => { apply(sid, J(e.data), undone ? -1 : 1); db.run('UPDATE history SET undone=? WHERE id=?', undone ? 1 : 0, e.id); };
  h.undo = (sid) => { const e = last(db, sid); need(e && !J(e.data).fixed, 'No hay nada que deshacer'); mark(sid, e, true); };
  h.redo = (sid) => { const e = next(db, sid); need(e, 'No hay nada que rehacer'); mark(sid, e, false); };
  /** Repite lo deshecho con dados nuevos. Sin nada deshecho, deshace la última acción y la vuelve a tirar. */
  h.again = (sid) => {
    let e = next(db, sid); if (!e) { e = last(db, sid); need(e && J(e.data).again, 'La última acción no tiene dados'); if (!J(e.data).fixed) mark(sid, e, true); }
    const { again } = J(e.data); if (!again) return h.redo(sid);
    h.replay[again.t](again, sid);
  };
  /** Quien hizo la acción, para repetirla en su nombre aunque ya no esté conectado. */
  h.actor = (again, sid) => { const user = db.get('SELECT * FROM users WHERE id=?', again.uid); need(user, 'Quien lo hizo ya no está en la campaña'); return { cid: sceneRow(db, sid).campaign_id, user, isDM: again.dm }; };
  h.attach = ({ hub, dice }) => {
    h.publish = dice.publish;
    hub.handlers.history = dice.told((c, m) => { if (c.isDM && ['undo', 'redo', 'again'].includes(m.op)) h[m.op](hub.viewing(c)); });
  };
  return h;
}
