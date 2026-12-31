import { membersOf } from './campaigns.js';
import { storeSheet } from './characters.js';
import { critical, damageOf, melee, parseDice, rollDice } from './dice.js';
import { need, now, oneOf } from './lib/util.js';
import { isLinked, sceneRow, sceneView, tokenById } from './scenes.js';
import { saveBonus } from './sheet.js';
import { sightFor } from './vision.js';

const LIFE = /^(vida|salud|p\.?\s?[gv]\.?|hp)\b/i, MAX = 20;
const lifeOf = (bars) => bars.findIndex((b) => LIFE.test(b.label));
/** Lo que suma un ataque según la hoja: «+5» o «−1». Sin número, no se tira contra la CA. */
export const bonusOf = (a) => { const n = parseInt(a.bonus.replace(/\s/g, '').replace('−', '-'), 10); return Number.isNaN(n) ? null : n; };

/** El daño que añade un ataque; si no tiene bono, todo el suyo. En un crítico se dobla solo el que no depende de una salvación. */
export function burst(a, { crit = false, rand } = {}) {
  const what = [bonusOf(a) === null ? a.damage : '', a.fx.damage].map(damageOf).filter(Boolean).join('+'); if (!what) return null;
  const d = rollDice(crit && !a.fx.save ? critical(what) : what, '', rand); return { dice: d.dice, mod: d.mod, total: Math.max(0, d.total) };
}
/** El objetivo tira la salvación con su hoja. Si no tiene, `ok` queda en null y decide el DM. */
function resist({ save: ab, dc }, foe, rand) {
  if (!foe?.sheet) return { ab, dc, ok: null };
  const b = saveBonus(foe.sheet, ab), { dice, mod, total, luck } = rollDice(`1d20${b < 0 ? '' : '+'}${b}`, '', rand, !!foe.sheet.traits?.includes('lucky'));
  return { ab, dc, dice, mod, total, ...(luck ? { luck } : {}), ok: total >= dc, ...(foe.pc ? { pc: true } : {}) };
}
function effects(a, { foe, crit, rand, dmg = a.fx && burst(a, { crit, rand }) }) {
  const { fx } = a; if (!fx) return {};
  return { ...(fx.save ? { save: resist(fx, foe, rand) } : {}), more: { ...(dmg ? { dmg } : {}), ...(fx.save && fx.half ? { half: true } : {}), ...(fx.state ? { state: fx.state } : {}) } };
}

/**
 * Tira un ataque y, si no falla, su daño y sus efectos. Sin CA conocida, `hit` queda en null y decide el DM.
 * Sin bono no hay tirada: alcanza a todos los objetivos y cada uno hace su salvación contra el mismo daño, que llega ya tirado en `dmg`.
 */
export function strike(a, { ac = null, mode = '', lucky = false, savage = false, foe, dmg, rand } = {}) {
  const bonus = bonusOf(a); need(bonus !== null || a.fx?.save, `«${a.name}» no tiene bono de ataque ni salvación`);
  if (bonus === null) return { a: a.name, dice: [], mod: 0, total: 0, hit: true, area: true, ...effects(a, { foe, dmg, rand }) };
  const { dice, mod, total, nat, luck } = rollDice(`1d20${bonus < 0 ? '' : '+'}${bonus}`, mode, rand, lucky);
  const hit = nat === 'max' ? true : nat === 'min' ? false : ac === null ? null : total >= ac, crit = nat === 'max', what = damageOf(a.damage);
  const out = { a: a.name, dice, mod, total, ...(nat ? { nat } : {}), ...(luck ? { luck } : {}), hit, ...(crit ? { crit } : {}) };
  if (hit === false) return out; if (!what) return { ...out, ...effects(a, { foe, crit, rand }) };
  const extra = crit && savage && melee(a) && parseDice(what).terms.length > 0, d = rollDice(crit ? critical(what, extra) : what, '', rand);
  return { ...out, dmg: { dice: d.dice, mod: d.mod, total: Math.max(0, d.total), ...(extra ? { savage: extra } : {}) }, ...effects(a, { foe, crit, rand }) };
}
/** Daño añadido que recibe, según la salvación. Lo que está por decidir no cuenta. */
const added = (h) => { const n = h.more?.dmg?.total ?? 0, ok = h.save?.ok; return ok === null ? 0 : ok ? (h.more.half ? Math.floor(n / 2) : 0) : n; };
const lost = (h) => (h.hit === false ? 0 : (h.dmg?.total ?? 0) + added(h));
const stateOf = (h) => (h.hit && h.save?.ok !== true && h.save?.ok !== null && h.more?.state) || '';
/** Tiene algo que aplicar: vida que restar o un estado que poner. */
const owes = (h) => (h.life && !!(h.dmg || added(h))) || !!stateOf(h);
const sum = (hits) => hits.reduce((n, h) => n + lost(h), 0);

/**
 * Ataques contra un objetivo. El navegador solo dice con qué y a quién: bono, daño, rasgos, CA y salvaciones salen de lo guardado.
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
    const shared = new Map(), once = (a) => { if (!shared.has(a)) shared.set(a, burst(a)); return shared.get(a); };
    const hits = list.map((x) => {
      const same = sheet.attacks.filter((y) => y.name === x.attack), at = sheet.attacks[Number(x.i)], a = same.includes(at) ? at : same[0]; need(a, 'Ese ataque ya no está en la hoja');
      const t = s.tokens.find((y) => y.id === x.target); need(t && sees(t), 'Ese objetivo ya no está a la vista');
      const raw = tokenById(db, t.id), foe = { sheet: raw.c_sheet && JSON.parse(raw.c_sheet), pc: raw.c_kind === 'pc' }, ac = foe.sheet?.ac || null, seen = witness(t, raw);
      return { ...strike(a, { ac, mode, lucky: has('lucky'), savage: has('savage'), foe, dmg: bonusOf(a) === null && a.fx ? once(a) : undefined }), tid: t.id, who: t.name, ac, life: lifeOf(t.bars) >= 0, ...(seen ? { seen } : {}) };
    });
    const names = [...new Set(hits.map((h) => h.a))], by = from ? from.name : pc.name, fromSeen = from && witness(from, tokenById(db, from.id));
    const steps = easy ? { steps: true, ...(from ? { from: from.id } : {}), ...(fromSeen ? { fromSeen } : {}) } : {};
    /** Lo que decide el DM (si acierta sin CA conocida, si se salva sin hoja) espera a que responda. */
    const pay = () => { for (const h of hits) if (easy && h.hit && h.save?.ok !== null && owes(h)) { const t = tokenById(db, h.tid); h.took = apply(t, h, { emit() {} }); if (h.took.spent && isLinked(t)) h.up = true; } };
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
  /** Aplica un golpe entero, con su estado, y devuelve lo que ha cambiado. */
  function apply(t, h, say) {
    const n = lost(h), state = stateOf(h), had = JSON.parse(t.conditions), out = h.life && n ? hurt(t, n, say) : { hp: 0 };
    if (!state || had.includes(state) || had.length >= 20) return out;
    db.run('UPDATE tokens SET conditions=? WHERE id=?', JSON.stringify([...had, state]), t.id); return { ...out, state };
  }
  function heal(t, k) {
    if (k.state) db.run('UPDATE tokens SET conditions=? WHERE id=?', JSON.stringify(JSON.parse(t.conditions).filter((c) => c !== k.state)), t.id);
    if (isLinked(t)) {
      const s = JSON.parse(t.c_sheet), hp = { ...s.hp, value: Math.min(s.hp.max, s.hp.value + k.hp), temp: s.hp.temp + (k.temp ?? 0) };
      return storeSheet({ db, events }, t.character_id, { ...s, hp, resources: s.resources.map((r) => (r.label === k.spent ? { ...r, value: Math.min(r.max, r.value + 1) } : r)) });
    }
    const bars = JSON.parse(t.bars), b = bars[lifeOf(bars)]; if (b) { b.value = Math.min(b.max, b.value + k.hp); db.run('UPDATE tokens SET bars=? WHERE id=?', JSON.stringify(bars), t.id); }
  }

  /** El DM aplica un ataque, lo descarta, deshace lo que hizo o, con `save`, dice si el objetivo se salva. Repetir la orden no lo aplica dos veces. */
  hub.handlers.damage = told((c, m) => {
    if (!c.isDM) return;
    const list = m.list; need(Array.isArray(list) && list.length <= 50, 'Daño no válido');
    for (const x of list) {
      const row = db.get('SELECT id, secret, data FROM rolls WHERE id=? AND campaign_id=?', Number(x?.roll) || 0, c.cid); need(row, 'Esa tirada ya no está en el registro');
      const r = JSON.parse(row.data), h = r.hits?.[Number(x.i)]; if (r.undone || !h) continue;
      const says = typeof m.save === 'boolean', due = h.took || h.skip || h.hit === false ? false : m.skip || (says ? h.hit && h.save?.ok === null : h.hit === null || (h.save?.ok !== null && owes(h))); if (m.undo ? !h.took && !h.skip : !due) continue;
      const t = tokenById(db, h.tid); need(t || m.skip || (m.undo && h.skip), `${h.who} ya no está en el escenario`);
      const mark = h.took?.state;
      history.act(t?.scene_id, { label: `daño a ${h.who}` }, () => {
        if (m.undo) { if (h.took) heal(t, h.took); delete h.took; delete h.skip; if (h.asked) h.hit = null; if (h.save?.asked) h.save.ok = null; }
        else {
          if (h.hit === null) { h.asked = true; h.hit = !m.skip; } if (says) { h.save.asked = true; h.save.ok = m.save; }
          if (m.skip) h.skip = true; else if (h.save?.ok !== null && (says || owes(h))) h.took = apply(t, h);
        }
        r.total = sum(r.hits); db.run('UPDATE rolls SET data=? WHERE id=?', JSON.stringify(r), row.id);
      });
      publish(c.cid, 'rolled', { ...r, id: row.id, secret: !!row.secret });
      if (t && !m.skip && isLinked(t)) events.emit('character', c.cid, t.character_id);
      if (t && !m.skip && (!isLinked(t) || mark || h.took?.state)) events.emit('scene', c.cid, t.scene_id); // los estados son de la ficha, no de la hoja
    }
  });
}
