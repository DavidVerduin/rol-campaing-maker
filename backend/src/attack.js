import { membersOf } from './campaigns.js';
import { storeSheet } from './characters.js';
import { critical, damageOf, melee, parseDice, rollDice } from './dice.js';
import { need, now, oneOf } from './lib/util.js';
import { isLinked, sceneRow, sceneView, tokenById } from './scenes.js';
import { sightFor } from './vision.js';

const LIFE = /^(vida|salud|p\.?\s?[gv]\.?|hp)\b/i, MAX = 10;
const lifeOf = (bars) => bars.findIndex((b) => LIFE.test(b.label));
/** Lo que suma un ataque según la hoja: «+5» o «−1». Sin número, no se tira contra la CA. */
export const bonusOf = (a) => { const n = parseInt(a.bonus.replace(/\s/g, '').replace('−', '-'), 10); return Number.isNaN(n) ? null : n; };

/** Tira un ataque y, si no falla, su daño. Sin CA conocida, `hit` queda en null y decide el DM. */
export function strike(a, { ac = null, mode = '', lucky = false, savage = false, rand } = {}) {
  const bonus = bonusOf(a); need(bonus !== null, `«${a.name}» no tiene bono de ataque`);
  const { dice, mod, total, nat, luck } = rollDice(`1d20${bonus < 0 ? '' : '+'}${bonus}`, mode, rand, lucky);
  const hit = nat === 'max' ? true : nat === 'min' ? false : ac === null ? null : total >= ac, crit = nat === 'max', what = damageOf(a.damage);
  const out = { a: a.name, dice, mod, total, ...(nat ? { nat } : {}), ...(luck ? { luck } : {}), hit, ...(crit ? { crit } : {}) };
  if (hit === false || !what) return out;
  const extra = crit && savage && melee(a) && parseDice(what).terms.length > 0, d = rollDice(crit ? critical(what, extra) : what, '', rand);
  return { ...out, dmg: { dice: d.dice, mod: d.mod, total: Math.max(0, d.total), ...(extra ? { savage: extra } : {}) } };
}
const sum = (hits) => hits.reduce((n, h) => n + (h.hit === false ? 0 : h.dmg?.total ?? 0), 0);

/**
 * Ataques contra un objetivo. El navegador solo dice con qué y a quién: bono, daño, rasgos y CA salen de lo guardado.
 * El daño queda apuntado hasta que el DM lo confirma. En un combate fácil se resta ya, y el navegador lo cuenta por pasos (`steps`).
 */
export function attachAttacks({ db, hub, events, history, dice }) {
  const { record, publish, roller, told, paced } = dice;

  const attack = (c, m, sid) => {
    const pc = roller(c, m.as); need(pc, 'Elige con quién atacas');
    const mode = oneOf(m.mode, 'Modo', ['', 'adv', 'dis'], ''), row = sceneRow(db, sid), list = m.list; need(row, 'No hay ningún escenario en la mesa');
    need(Array.isArray(list) && list.length >= 1 && list.length <= MAX && list.every((x) => x && typeof x === 'object'), `De 1 a ${MAX} ataques por acción`);
    const sheet = JSON.parse(pc.sheet), has = (t) => !!sheet.traits?.includes(t), s = sceneView(db, row), sees = c.isDM ? () => true : sightFor(s, c.user.id);
    // Quien no veía al objetivo ve el ataque, pero no a quién iba.
    const shown = hub.campaignRow(c.cid).active_scene_id === s.id, eyes = membersOf(db, c.cid).map((u) => [u.id, shown ? sightFor(s, u.id) : () => false]);
    /** Qué jugadores ven a una ficha; sin nada, todos. */
    const witness = (t, raw) => { const l = eyes.filter(([, f]) => f(t)).map(([id]) => id); return isLinked(raw) || (eyes.length && l.length === eyes.length) ? null : l; };
    const easy = !!s.combat?.easy && !s.combat.wait, own = easy ? s.tokens.filter((t) => t.characterId === pc.id) : [], from = own.find((t) => t.id === s.combat.current) ?? own[0];
    const hits = list.map((x) => {
      const same = sheet.attacks.filter((y) => y.name === x.attack), at = sheet.attacks[Number(x.i)], a = same.includes(at) ? at : same[0]; need(a, 'Ese ataque ya no está en la hoja');
      const t = s.tokens.find((y) => y.id === x.target); need(t && sees(t), 'Ese objetivo ya no está a la vista');
      const raw = tokenById(db, t.id), ac = (raw.c_sheet && JSON.parse(raw.c_sheet).ac) || null, seen = witness(t, raw);
      return { ...strike(a, { ac, mode, lucky: has('lucky'), savage: has('savage') }), tid: t.id, who: t.name, ac, life: lifeOf(t.bars) >= 0, ...(seen ? { seen } : {}) };
    });
    const names = [...new Set(hits.map((h) => h.a))], by = from ? from.name : pc.name, fromSeen = from && witness(from, tokenById(db, from.id));
    const steps = easy ? { steps: true, ...(from ? { from: from.id } : {}), ...(fromSeen ? { fromSeen } : {}) } : {};
    /** Sin CA conocida, el daño espera a que el DM diga si acierta. */
    const pay = () => { for (const h of hits) if (easy && h.hit && h.dmg && h.life) { const t = tokenById(db, h.tid); h.took = hurt(t, h.dmg.total, { emit() {} }); if (h.took.spent && isLinked(t)) h.up = true; } };
    const to = [...new Set(hits.map((h) => h.who))], again = { t: 'attack', uid: c.user.id, dm: c.isDM, m: { as: m.as, mode, list: list.map(({ i, attack: a, target }) => ({ i, attack: a, target })), secret: m.secret === true } };
    history.act(sid, { force: true, label: `${by} ataca a ${to.length > 2 ? `${to.length} objetivos` : to.join(' y ')}`, again }, () => { pay(); record(c, { ...steps, hits, dice: [], mod: 0, total: sum(hits), expr: '', label: names.length > 1 ? 'Ataque múltiple' : names[0], mode, name: by, by: c.user.id, dm: c.isDM, at: now(), ...(hits.length === 1 && hits[0].nat ? { nat: hits[0].nat } : {}) }, c.isDM && m.secret === true); });
    for (const h of hits) if (h.took) { const t = tokenById(db, h.tid); if (isLinked(t)) events.emit('character', c.cid, t.character_id); }
  };
  hub.handlers.attack = paced(told((c, m) => attack(c, m, hub.viewing(c))));
  history.replay.attack = (e, sid) => attack(history.actor(e, sid), e.m, sid);

  /** Resta vida y devuelve lo que ha quitado, para poder deshacerlo tal cual: primero la temporal, y contando si ha gastado Aguante. */
  function hurt(t, n, say = events) {
    if (isLinked(t)) {
      const s = JSON.parse(t.c_sheet), temp = Math.min(s.hp.temp, n);
      storeSheet({ db, events: say }, t.character_id, { ...s, hp: { ...s.hp, temp: s.hp.temp - temp, value: Math.max(0, s.hp.value - (n - temp)) } });
      const z = JSON.parse(tokenById(db, t.id).c_sheet), spent = s.resources.findIndex((r, i) => z.resources[i].value < r.value);
      return { hp: s.hp.value - z.hp.value, ...(temp ? { temp } : {}), ...(spent >= 0 ? { spent: s.resources[spent].label } : {}) };
    }
    const bars = JSON.parse(t.bars), b = bars[lifeOf(bars)]; need(b, `${t.name} no tiene contador de vida`);
    const hp = Math.max(0, Math.min(b.value, n)); b.value -= hp; db.run('UPDATE tokens SET bars=? WHERE id=?', JSON.stringify(bars), t.id); return { hp };
  }
  function heal(t, k) {
    if (isLinked(t)) {
      const s = JSON.parse(t.c_sheet), hp = { ...s.hp, value: Math.min(s.hp.max, s.hp.value + k.hp), temp: s.hp.temp + (k.temp ?? 0) };
      return storeSheet({ db, events }, t.character_id, { ...s, hp, resources: s.resources.map((r) => (r.label === k.spent ? { ...r, value: Math.min(r.max, r.value + 1) } : r)) });
    }
    const bars = JSON.parse(t.bars), b = bars[lifeOf(bars)]; if (b) { b.value = Math.min(b.max, b.value + k.hp); db.run('UPDATE tokens SET bars=? WHERE id=?', JSON.stringify(bars), t.id); }
  }

  /** El DM resta el daño de un ataque, lo descarta o deshace lo que hizo. Repetir la orden no lo aplica dos veces. */
  hub.handlers.damage = told((c, m) => {
    if (!c.isDM) return;
    const list = m.list; need(Array.isArray(list) && list.length <= 50, 'Daño no válido');
    for (const x of list) {
      const row = db.get('SELECT id, secret, data FROM rolls WHERE id=? AND campaign_id=?', Number(x?.roll) || 0, c.cid); need(row, 'Esa tirada ya no está en el registro');
      const r = JSON.parse(row.data), h = r.hits?.[Number(x.i)]; if (r.undone || !h || (m.undo ? !h.took && !h.skip : h.took || h.skip || h.hit === false || (!m.skip && h.hit && !h.dmg))) continue;
      const t = tokenById(db, h.tid); need(t || m.skip || (m.undo && h.skip), `${h.who} ya no está en el escenario`);
      history.act(t?.scene_id, { label: `daño a ${h.who}` }, () => {
        if (m.undo) { if (h.took) heal(t, h.took); delete h.took; delete h.skip; if (h.asked) h.hit = null; }
        else { if (h.hit === null) h.asked = true; if (m.skip) h.skip = true; else if (h.dmg && (h.life || h.hit)) h.took = hurt(t, h.dmg.total); if (h.asked) h.hit = !m.skip; }
        r.total = sum(r.hits); db.run('UPDATE rolls SET data=? WHERE id=?', JSON.stringify(r), row.id);
      });
      publish(c.cid, 'rolled', { ...r, id: row.id, secret: !!row.secret });
      if (t && !m.skip) events.emit(...(isLinked(t) ? ['character', c.cid, t.character_id] : ['scene', c.cid, t.scene_id]));
    }
  });
}
