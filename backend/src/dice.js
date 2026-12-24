import crypto from 'node:crypto';
import { need, now, oneOf, text } from './lib/util.js';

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

/** Tiradas de la mesa: las secretas solo salen hacia el DM. */
export function attachDice({ db, hub, initiative = () => {} }) {
  const rows = (cid, isDM) => db.all(`SELECT id, secret, data FROM rolls WHERE campaign_id=? ${isDM ? '' : 'AND secret=0'} ORDER BY id DESC LIMIT 30`, cid)
    .map((r) => ({ ...JSON.parse(r.data), id: r.id, secret: !!r.secret }));
  hub.extras.push((cid, c) => ({ rolls: rows(cid, c.isDM) }));
  hub.handlers.roll = (c, m) => {
    if (Date.now() - (c.rollAt ?? 0) < 150) return;
    c.rollAt = Date.now();
    try {
      const expr = text(m.expr, 'Tirada', { min: 1, max: 120 }), label = text(m.label, 'Nombre', { max: 80, def: '' }), mode = oneOf(m.mode, 'Modo', ['', 'adv', 'dis'], '');
      // El nombre sale del personaje solo si quien tira puede usarlo.
      const pc = typeof m.as === 'string' && db.get('SELECT id, name, sheet FROM characters WHERE id=?1 AND campaign_id=?2 AND (?3=1 OR (owner_id=?4 AND kind=\'pc\'))', m.as, c.cid, c.isDM ? 1 : 0, c.user.id);
      // Los rasgos se leen de la hoja guardada, no de lo que diga el navegador.
      const sheet = pc ? JSON.parse(pc.sheet) : {}, has = (t) => !!sheet.traits?.includes(t), weapon = m.crit === true && sheet.attacks?.find((a) => a.name === m.attack);
      const savage = !!weapon && has('savage') && !/munici|ataque de conjuro|salvaci/i.test(weapon.notes) && !!weapon.bonus && parseDice(expr).terms.length > 0;
      const real = m.crit === true ? critical(expr, savage) : expr;
      const secret = c.isDM && m.secret === true;
      const r = { ...rollDice(real, mode, undefined, has('lucky')), expr: real, label, ...(savage ? { savage } : {}), mode, name: pc?.name ?? c.user.display_name, by: c.user.id, dm: c.isDM, at: now() };
      const { lastInsertRowid } = db.run('INSERT INTO rolls (campaign_id, secret, data) VALUES (?,?,?)', c.cid, secret ? 1 : 0, JSON.stringify(r));
      db.run('DELETE FROM rolls WHERE campaign_id=?1 AND id <= (SELECT id FROM rolls WHERE campaign_id=?1 ORDER BY id DESC LIMIT 1 OFFSET ?2)', c.cid, KEEP);
      hub.each(c.cid, (o) => { if (!secret || o.isDM) hub.send(o, { t: 'roll', roll: { ...r, id: Number(lastInsertRowid), secret } }); });
      if (m.init === true && pc) initiative(hub.campaignRow(c.cid), pc.id, r.total);
    } catch (e) { if (!e.status) throw e; hub.send(c, { t: 'error', error: e.message }); }
  };
}
