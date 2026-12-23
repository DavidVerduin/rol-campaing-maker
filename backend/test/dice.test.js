import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDice, rollDice, SIDES } from '../src/dice.js';
import { start } from './helpers.js';

const p = (e) => { const { terms, mod } = parseDice(e); return terms.map((t) => `${t.sign < 0 ? '-' : ''}${t.n}d${t.d}`).join(' ') + ` ${mod}`; };

test('lee tiradas y daños escritos a mano', () => {
  assert.equal(p('1d20+5'), '1d20 5'); assert.equal(p('d20 - 1'), '1d20 -1'); assert.equal(p('1d20−1'), '1d20 -1');
  assert.equal(p('1d8+3 perforante'), '1d8 3'); assert.equal(p('1d8 + 3 perforante + 2d6 fuego'), '1d8 2d6 3');
  assert.equal(p('1d6 (alcance 6/18)'), '1d6 0'); assert.equal(p('5'), ' 5'); assert.equal(p('2d6-1d4'), '2d6 -1d4 0'); assert.equal(p('1D10'), '1d10 0');
  for (const x of ['', 'hola', '1d7', '0d6', '41d6', '999d20']) assert.throws(() => parseDice(x), { status: 400 }, x);
});

test('suma, ventaja, desventaja y crítico', () => {
  const seq = (...l) => () => l.shift();
  assert.equal(rollDice('2d6+3', '', seq(2, 5)).total, 10); assert.equal(rollDice('2d6-1d4', '', seq(2, 5, 4)).total, 3);
  const a = rollDice('1d20+2', 'adv', seq(4, 20)); assert.equal(a.total, 22); assert.equal(a.nat, 'max'); assert.ok(a.dice[0].drop && !a.dice[1].drop);
  const d = rollDice('1d20+2', 'dis', seq(1, 20)); assert.equal(d.total, 3); assert.equal(d.nat, 'min');
  assert.equal(rollDice('1d6', 'adv', seq(4)).dice.length, 1);
  for (const s of SIDES) { const seen = new Set(); for (let i = 0; i < s * 40; i++) seen.add(rollDice(`1d${s}`).total); assert.ok(Math.min(...seen) >= 1 && Math.max(...seen) <= s && seen.size > s * 0.9, `d${s}`); }
});

test('todos ven el mismo resultado; las secretas solo el DM', async (t) => {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana'), luis = await s.user('luis');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body; for (const u of [ana, luis]) await u.post(`/api/invites/${c.inviteCode}`);
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía' })).body;
  const [D, A, L] = await Promise.all([dm, ana, luis].map((u) => s.socket(u, c.id))); for (const x of [D, A, L]) assert.deepEqual((await x.next('state')).rolls, []);
  A.send({ t: 'roll', expr: '1d20+5', label: 'Sigilo', mode: 'adv', as: pc.id, secret: true });
  const [a, b] = [(await L.next('roll')).roll, (await D.next('roll')).roll]; assert.deepEqual(a, b); assert.equal(a.name, 'Lía'); assert.equal(a.secret, false); assert.equal(a.dice.length, 2);
  L.send({ t: 'roll', expr: '1d6', as: pc.id }); assert.notEqual((await D.next('roll')).roll.name, 'Lía');
  D.send({ t: 'roll', expr: '1d20', label: 'OCULTA', secret: true }); assert.equal((await D.next('roll')).roll.secret, true);
  await new Promise((r) => setTimeout(r, 200)); D.send({ t: 'roll', expr: '1d4', label: 'abierta' });
  assert.equal((await L.next('roll', (m) => m.roll.dm)).roll.label, 'abierta');
  assert.ok(!JSON.stringify(await (await s.socket(luis, c.id)).next('state')).includes('OCULTA'));
  assert.equal((await (await s.socket(dm, c.id)).next('state')).rolls.length, 4);
  A.send({ t: 'roll', expr: '1d7' }); assert.match((await A.next('error')).error, /7 caras/);
});
