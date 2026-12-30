import assert from 'node:assert/strict';
import test from 'node:test';
import { start } from './helpers.js';

async function setup(t) {
  const s = await start(t); const dm = await s.user('dmaster'), ana = await s.user('ana'), luis = await s.user('luis');
  const c = (await dm.post('/api/campaigns', { name: 'X' })).body;
  for (const u of [ana, luis]) await u.post(`/api/invites/${c.inviteCode}`);
  const s1 = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Uno' })).body, s2 = (await dm.post(`/api/campaigns/${c.id}/scenes`, { name: 'Secreto dos' })).body;
  await dm.patch(`/api/scenes/${s1.id}`, { notes: 'NOTA-DM' });
  const pc = (await ana.post(`/api/campaigns/${c.id}/characters`, { name: 'Lía' })).body;
  const add = async (sid, b) => (await dm.post(`/api/scenes/${sid}/tokens`, b)).body;
  const lia = await add(s1.id, { characterId: pc.id, x: 100, y: 100 });
  const gob = await add(s1.id, { kind: 'enemy', name: 'Goblin', bars: [{ label: 'Vida', value: 7, max: 7, color: '#ffffff', visible: false }] });
  const esp = await add(s1.id, { kind: 'enemy', name: 'EMBOSCADA', hidden: true });
  return { s, dm, ana, luis, c, s1, s2, pc, lia, gob, esp };
}

test('el jugador no recibe notas, fichas ocultas, contadores privados ni otros escenarios', async (t) => {
  const { s, dm, ana, c } = await setup(t);
  const st = await (await s.socket(ana, c.id)).next('state');
  const raw = JSON.stringify(st);
  for (const x of ['NOTA-DM', 'EMBOSCADA', 'Secreto dos']) assert.ok(!raw.includes(x), x);
  assert.deepEqual(st.scene.tokens.find((k) => k.name === 'Goblin').bars, []);
  const full = await (await s.socket(dm, c.id)).next('state');
  assert.equal(full.scene.tokens.length, 3); assert.equal(full.scenes.length, 2);
});

test('mover una ficha llega a los demás; el jugador solo mueve la suya', async (t) => {
  const { s, dm, ana, luis, c, lia, gob } = await setup(t);
  const [A, D, L] = await Promise.all([ana, dm, luis].map((u) => s.socket(u, c.id)));
  for (const x of [A, D, L]) await x.next('state');
  A.send({ t: 'move', id: lia.id, x: 300, y: 200, drag: true });
  assert.equal((await L.next('drag')).x, 300);
  A.send({ t: 'move', id: lia.id, x: 310, y: 99999 });
  const m = await D.next('scene', (x) => x.scene.tokens.some((k) => k.id === lia.id && k.x === 310));
  assert.equal(m.scene.tokens.find((k) => k.id === lia.id).y, 1050);
  L.send({ t: 'move', id: lia.id, x: 1, y: 1 }); A.send({ t: 'move', id: gob.id, x: 1, y: 1 }); A.send({ t: 'move', id: lia.id, x: 'NaN', y: null });
  D.send({ t: 'move', id: gob.id, x: 77, y: 77 });
  const e = await L.next('scene', (x) => x.scene.tokens.some((k) => k.id === gob.id && k.x === 77));
  assert.equal(e.scene.tokens.find((k) => k.id === lia.id).x, 310);
});

test('el arrastre de una ficha oculta no se filtra', async (t) => {
  const { s, dm, ana, c, esp, gob } = await setup(t);
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); await A.next('state'); await D.next('state');
  D.send({ t: 'move', id: esp.id, x: 5, y: 5, drag: true }); D.send({ t: 'move', id: gob.id, x: 6, y: 6, drag: true });
  assert.equal((await A.next('drag')).id, gob.id);
});

test('cambiar de escenario: el DM prepara otro sin que se vea hasta activarlo', async (t) => {
  const { s, dm, ana, c, s1, s2 } = await setup(t);
  const A = await s.socket(ana, c.id), D = await s.socket(dm, c.id); await A.next('state'); await D.next('state');
  D.send({ t: 'view', id: s2.id }); assert.equal((await D.next('scene')).scene.id, s2.id);
  A.send({ t: 'view', id: s2.id });
  await dm.patch(`/api/scenes/${s2.id}`, { name: 'Preparado' });
  await dm.patch(`/api/scenes/${s1.id}`, { name: 'Uno bis' });
  assert.equal((await A.next('scene')).scene.name, 'Uno bis');
  await dm.put(`/api/campaigns/${c.id}/active-scene`, { id: s2.id });
  assert.equal((await A.next('scene')).scene.name, 'Preparado');
});

test('la hoja y el tablero se actualizan en vivo', async (t) => {
  const { s, dm, ana, luis, c, pc } = await setup(t);
  const D = await s.socket(dm, c.id), L = await s.socket(luis, c.id); await D.next('state'); await L.next('state');
  await ana.patch(`/api/characters/${pc.id}`, { sheet: { hp: { value: 3, max: 10 }, notes: 'PRIVADO' } });
  assert.equal((await D.next('characters')).characters.find((x) => x.id === pc.id).sheet.hp.value, 3);
  const seen = await L.next('characters'); assert.ok(!JSON.stringify(seen).includes('PRIVADO')); assert.equal(seen.characters[0].summary.hp.value, 3);
  assert.equal((await L.next('scene')).scene.tokens.find((k) => k.linked).bars[0].value, 3);
});

test('conexión: exige sesión, pertenencia y mismo origen; expulsar la cierra', async (t) => {
  const { s, dm, ana, c } = await setup(t); const otro = await s.user('otro');
  await assert.rejects(s.socket(s.client(), c.id), /401/); await assert.rejects(s.socket(otro, c.id), /404/);
  await assert.rejects(s.socket(ana, c.id, { origin: 'https://malo.example' }), /403/);
  const A = await s.socket(ana, c.id); await A.next('state');
  A.ws.send('no json'); A.ws.send('null'); A.send({ t: 'constructor' }); A.send({ t: 'view' });
  await dm.delete(`/api/campaigns/${c.id}/members/${ana.user.id}`);
  assert.equal(await A.closed, 4003);
});

test('la página de la campaña recibe quién entra y quién sale, sin contar como presente en la mesa', async (t) => {
  const { s, dm, ana, luis, c } = await setup(t); const code = async () => (await dm.get(`/api/campaigns/${c.id}`)).body.inviteCode, names = (m) => m.members.map((x) => x.displayName).sort();
  const D = await s.socket(dm, `${c.id}&lista`), A = await s.socket(ana, `${c.id}&lista`), M = await s.socket(dm, c.id);
  assert.deepEqual(names(await D.next('members')), ['ana', 'luis']); await A.next('members');
  assert.deepEqual((await M.next('presence')).online, [dm.user.id]); // ana mira la campaña, pero no está en la mesa
  const eva = await s.user('eva'); await eva.post(`/api/invites/${await code()}`);
  assert.deepEqual(names(await D.next('members')), ['ana', 'eva', 'luis']); assert.deepEqual(names(await A.next('members')), ['ana', 'eva', 'luis']); assert.equal((await M.next('presence')).members.length, 3);
  await luis.delete(`/api/campaigns/${c.id}/members/${luis.user.id}`); assert.deepEqual(names(await D.next('members')), ['ana', 'eva']);
  await dm.delete(`/api/campaigns/${c.id}/members/${ana.user.id}`); assert.equal(await A.closed, 4003); assert.deepEqual(names(await D.next('members')), ['eva']);
  D.send({ t: 'move', id: 'x', x: 1, y: 1 }); await assert.rejects(s.socket(ana, `${c.id}&lista`), /404/); // solo escucha, y solo quien es de la campaña
  assert.ok(D.seen.every((m) => ['members', 'hb'].includes(m.t)));
});

test('abandonar un arrastre, o perder la conexión a mitad, devuelve la ficha a su sitio para quien la veía', async (t) => {
  const { s, dm, ana, luis, c, lia, esp } = await setup(t); const [A, D, L] = await Promise.all([ana, dm, luis].map((u) => s.socket(u, c.id))); for (const x of [A, D, L]) await x.next('state');
  L.send({ t: 'undrag', id: lia.id }); A.send({ t: 'move', id: lia.id, x: 300, y: 200, drag: true }); await L.next('drag'); A.send({ t: 'undrag' }); assert.equal((await L.next('undrag')).id, lia.id); assert.equal((await D.next('undrag')).id, lia.id);
  D.send({ t: 'move', id: esp.id, x: 5, y: 5, drag: true }); D.send({ t: 'undrag' }); // lo oculto tampoco se delata al cancelar
  A.send({ t: 'move', id: lia.id, x: 320, y: 200, drag: true }); await L.next('drag'); A.ws.close(); assert.equal((await L.next('undrag')).id, lia.id); assert.ok(!L.seen.some((m) => m.t === 'undrag'));
  assert.equal((await dm.get(`/api/scenes/${lia.sceneId}`)).body.tokens.find((k) => k.id === lia.id).x, 100);
});
