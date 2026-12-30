import crypto from 'node:crypto';
import { need, now, oneOf, text } from './lib/util.js';
import { rollFor } from './realtime/view.js';

export const SIDES = [4, 6, 8, 10, 12, 20, 100];
const MAX_DICE = 40, KEEP = 60;

/**
 * Lee «2d6+3», «d20 - 1» o el daño tal y como se escribe en una hoja: «1d8+3 perforante + 1d6 fuego».
 * El texto se ignora, igual que los números sueltos sin signo («alcance 6/18»).
 */
export function parseDice(expr) {
  const terms = []; let mod = 0, found = false;
  for (const m of expr.matchAll(/([+\-−]?)\s*(?:(?<![\p{L}\d])(\d{0,3})d(\d{1,3})(?![\p{L}\d])|(?<![\p{L}\d/])(\d{1,4})(?![\p{L}\d/]))/giu)) {
    const sign = m[1] && m[1] !== '+' ? -1 : 1;
    if (m[3]) { const n = m[2] === '' ? 1 : Number(m[2]), d = Number(m[3]); need(SIDES.includes(d), `No hay dado de ${d} caras`); need(n >= 1, 'Falta el número de dados'); terms.push({ n, d, sign }); found = true; }
    else if (m[1] || !expr.slice(0, m.index).trim()) { mod += sign * Number(m[4]); found = true; }
  }
  need(found, 'No entiendo esa tirada. Ejemplo: 2d6+3');
  need(terms.reduce((a, t) => a + t.n, 0) <= MAX_DICE, `Máximo ${MAX_DICE} dados por tirada`);
  return { terms, mod };
}

/** Crítico: se doblan los dados, no los números. Ataques salvajes añade uno más del arma. */
export function critical(expr, savage = false) {
  const { terms, mod } = parseDice(expr);
  const out = terms.map((t, i) => `${t.sign < 0 ? '-' : i ? '+' : ''}${t.n * 2 + (savage && !i ? 1 : 0)}d${t.d}`).join('');
  return out + (mod ? `${mod < 0 ? '' : '+'}${mod}` : '');
}

/** Tira en el servidor. Con ventaja o desventaja se repite el primer d20 y se descarta uno. Con Suerte, un 1 en ese d20 se repite una vez. */
export function rollDice(expr, mode = '', rand = (d) => crypto.randomInt(1, d + 1), lucky = false) {
  const { terms, mod } = parseDice(expr); const dice = []; let done = false, luck = lucky;
  const d20 = (die) => { dice.push(die); if (luck && die.v === 1) { luck = false; die.drop = die.luck = true; die = { ...die, v: rand(20), drop: undefined, luck: undefined }; dice.push(die); } return die; };
  for (const t of terms) for (let i = 0; i < t.n; i++) {
    const die = { d: t.d, v: rand(t.d), ...(t.sign < 0 ? { neg: true } : {}) };
    if (done || t.d !== 20) { dice.push(die); continue; }
    done = true; const a = d20(die); if (!mode) continue;
    const b = d20({ ...die, drop: undefined, luck: undefined, v: rand(20) });
    ((mode === 'adv' ? a.v >= b.v : a.v <= b.v) ? b : a).drop = true;
  }
  const kept20 = dice.filter((x) => x.d === 20 && !x.drop);
  const nat = kept20.length === 1 && dice.every((x) => x.d === 20) ? kept20[0].v : 0;
  return { dice, mod, total: dice.reduce((a, x) => a + (x.drop ? 0 : x.neg ? -x.v : x.v), mod), ...(nat === 20 ? { nat: 'max' } : nat === 1 ? { nat: 'min' } : {}), ...(dice.some((x) => x.luck) ? { luck: true } : {}) };
}

/**
 * De un daño escrito en la hoja, lo que se tira: el primer grupo de dados y los que se le suman con signo.
 * «1d8+3 perforante + 1d6 fuego» son los dos; «1d8+3 (1d10+3 a dos manos)», solo el primero. Sin dados vale un número: «1 perforante».
 */
export function damageOf(t = '') {
  const all = (x) => [...x.matchAll(/([+\-−]\s*)?\d*d\d+(?:\s*[+\-−]\s*(?:\d*d\d+|\d+))*/gi)], bare = all(t.replace(/\([^)]*\)/g, ' ')), l = bare.length ? bare : all(t);
  if (!l.length) return /^\s*(\d+)(?![\d/])/.exec(t)?.[1] ?? '';
  return l.filter((m, i) => !i || m[1]).map((m) => m[0]).join('').replace(/\s/g, '').replace(/−/g, '-').replace(/^\+/, '');
}
/** Ataques salvajes solo suma su dado en los críticos con un arma cuerpo a cuerpo. */
export const melee = (a) => !!a?.bonus && !/munici|ataque de conjuro|salvaci/i.test(a.notes);

/** Tiradas de la mesa: las secretas solo salen hacia el DM. */
export function attachDice({ db, hub, history, initiative = () => {} }) {
  const rows = (c) => db.all(`SELECT id, secret, data FROM rolls WHERE campaign_id=? ${c.isDM ? '' : 'AND secret=0'} ORDER BY id DESC LIMIT 30`, c.cid)
    .map((r) => rollFor({ ...JSON.parse(r.data), id: r.id, secret: !!r.secret }, c.user, c.isDM));
  hub.extras.push((_cid, c) => ({ rolls: rows(c) }));
  /** Cada uno recibe la tirada tal y como puede verla: `roll` es nueva y se anima; `rolled` actualiza una anterior. */
  const publish = (cid, t, roll) => hub.each(cid, (o) => { const v = rollFor(roll, o.user, o.isDM); if (v) hub.send(o, { t, roll: v }); });
  const record = (c, r, secret) => {
    const { lastInsertRowid } = db.run('INSERT INTO rolls (campaign_id, secret, data) VALUES (?,?,?)', c.cid, secret ? 1 : 0, JSON.stringify(r));
    db.run('DELETE FROM rolls WHERE campaign_id=?1 AND id <= (SELECT id FROM rolls WHERE campaign_id=?1 ORDER BY id DESC LIMIT 1 OFFSET ?2)', c.cid, KEEP);
    publish(c.cid, 'roll', { ...r, id: Number(lastInsertRowid), secret });
  };
  /** El personaje en cuyo nombre se tira, solo si quien tira puede usarlo. */
  const roller = (c, id) => typeof id === 'string' && db.get('SELECT id, name, sheet FROM characters WHERE id=?1 AND campaign_id=?2 AND (?3=1 OR (owner_id=?4 AND kind=\'pc\'))', id, c.cid, c.isDM ? 1 : 0, c.user.id);
  /** Los datos no válidos se le cuentan a quien los envió. */
  const told = (fn) => (c, m) => { try { fn(c, m); } catch (e) { if (!e.status) throw e; hub.send(c, { t: 'error', error: e.message }); } };
  const paced = (fn) => (c, m) => { if (Date.now() - (c.rollAt ?? 0) < 150) return; c.rollAt = Date.now(); fn(c, m); };

  const roll = (c, m) => {
    const expr = text(m.expr, 'Tirada', { min: 1, max: 120 }), label = text(m.label, 'Nombre', { max: 80, def: '' }), mode = oneOf(m.mode, 'Modo', ['', 'adv', 'dis'], ''), pc = roller(c, m.as);
    // Los rasgos se leen de la hoja guardada, no de lo que diga el navegador.
    const sheet = pc ? JSON.parse(pc.sheet) : {}, has = (t) => !!sheet.traits?.includes(t);
    const savage = m.crit === true && has('savage') && melee(sheet.attacks?.find((a) => a.name === m.attack)) && parseDice(expr).terms.length > 0;
    const real = m.crit === true ? critical(expr, savage) : expr;
    const r = { ...rollDice(real, mode, undefined, has('lucky')), expr: real, label, ...(savage ? { savage } : {}), mode, name: pc?.name ?? c.user.display_name, by: c.user.id, dm: c.isDM, at: now() };
    const row = hub.campaignRow(c.cid), init = m.init === true && pc, put = () => { record(c, r, c.isDM && m.secret === true); if (init) initiative(row, pc.id, r.total); };
    if (init) history.act(row.active_scene_id, { label: `iniciativa de ${pc.name}`, again: { t: 'roll', uid: c.user.id, dm: c.isDM, m } }, put); else put();
  };
  hub.handlers.roll = paced(told(roll));
  history.replay.roll = (e, sid) => roll(history.actor(e, sid), e.m);
  return { record, publish, roller, told, paced };
}
