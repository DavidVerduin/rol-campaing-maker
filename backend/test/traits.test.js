import assert from 'node:assert/strict';
import test from 'node:test';
import { critical, rollDice } from '../src/dice.js';
import { start } from './helpers.js';

const seq = (...l) => () => l.shift();
test('suerte del mediano: el 1 se repite una sola vez', () => {
  const a = rollDice('1d20+3', '', seq(1, 15), true); assert.equal(a.total, 18); assert.equal(a.luck, true); assert.equal(a.nat, undefined); assert.deepEqual(a.dice.map((d) => [d.v, !!d.drop]), [[1, true], [15, false]]);
  const b = rollDice('1d20', '', seq(1, 1), true); assert.equal(b.total, 1); assert.equal(b.nat, 'min');
  // Con desventaja solo se repite uno de los dos dados
  const c = rollDice('1d20', 'dis', seq(1, 12, 1), true); assert.equal(c.total, 1); assert.equal(c.dice.length, 3);
  const d = rollDice('1d20', 'adv', seq(1, 12, 7), true); assert.equal(d.total, 12); assert.equal(d.dice.filter((x) => !x.drop).length, 1);
  assert.equal(rollDice('1d20', '', seq(1)).total, 1); assert.equal(rollDice('2d6', '', seq(1, 1), true).total, 2);
});
test('crítico: dobla dados y no números; ataques salvajes añade uno', () => {
  assert.equal(critical('1d8+3 perforante'), '2d8+3'); assert.equal(critical('1d12+4', true), '3d12+4'); assert.equal(critical('1d8 + 2d6 fuego - 1', true), '3d8+4d6-1'); assert.equal(critical('1d4-1'), '2d4-1');
});

test('el servidor aplica los rasgos de la hoja, no los que pida el navegador', async (t) => {
  const s = await start(t), dm = await s.user('dmaster'), ana = await s.user('ana'), c = (await dm.post('/api/campaigns', { name: 'X' })).body; await ana.post(`/api/invites/${c.inviteCode}`);
  const make = async (name, sheet) => (await ana.post(`/api/campaigns/${c.id}/characters`, { name, sheet })).body;
  const attacks = [{ name: 'Hacha', bonus: '+5', damage: '1d12+3', notes: 'a dos manos' }, { name: 'Arco', bonus: '+3', damage: '1d6+1', notes: 'munición' }];
  const orc = await make('Grok', { traits: ['savage', 'relentless', 'inventado'], attacks, hp: { value: 12, max: 12, temp: 0 }, resources: [{ label: 'Aguante', value: 1, max: 1 }] }), plain = await make('Lía', { attacks });
  assert.deepEqual(orc.sheet.traits, ['savage', 'relentless']);
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id), roll = async (m) => { await new Promise((r) => setTimeout(r, 170)); A.send({ t: 'roll', ...m }); return (await A.next('roll')).roll; };
  assert.equal((await roll({ as: orc.id, expr: '1d12+3', crit: true, attack: 'Hacha' })).expr, '3d12+3');
  assert.equal((await roll({ as: orc.id, expr: '1d6+1', crit: true, attack: 'Arco' })).expr, '2d6+1');
  const p = await roll({ as: plain.id, expr: '1d12+3', crit: true, attack: 'Hacha', savage: true, lucky: true }); assert.equal(p.expr, '2d12+3'); assert.equal(p.savage, undefined);
  // Aguante incansable: una vez, y lo ve toda la mesa
  const hp = async (v) => (await ana.patch(`/api/characters/${orc.id}`, { sheet: { hp: { value: v, max: 12, temp: 0 } } })).body.sheet;
  let k = await hp(0); assert.equal(k.hp.value, 1); assert.equal(k.resources[0].value, 0); assert.match((await D.next('notice')).text, /Grok aguanta/);
  k = await hp(0); assert.equal(k.hp.value, 0);
  // También si el daño llega por la ficha del tablero
  await ana.patch(`/api/characters/${orc.id}`, { sheet: { hp: { value: 5, max: 12, temp: 0 }, resources: [{ label: 'Aguante', value: 1, max: 1 }] } });
  const sc = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'S', width: 700, height: 700 })).body, tk = (await dm.post(`/api/scenes/${sc.id}/tokens`, { characterId: orc.id, x: 35, y: 35 })).body;
  const r = await dm.patch(`/api/tokens/${tk.id}`, { bars: [{ label: 'Vida', value: 0, max: 12, color: '#d9534a', visible: true }, { label: 'Aguante', value: 1, max: 1, color: '#4c8fd0', visible: true }] }); assert.equal(r.status, 200);
  assert.equal((await ana.get(`/api/characters/${orc.id}`)).body.sheet.hp.value, 1);
});
