import { expect, Page, test } from '@playwright/test';
import { call, shot } from './helpers';
import { at, table } from './seed';

test('historial del combate: deshacer, rehacer y relanzar', async ({ browser }, info) => {
  const { dm, pl, c, s, pc } = await table(browser, info), D = dm.page, P = pl.page, wire: string[] = []; await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { ac: 12, hp: { value: 40, max: 40 } } });
  const orc = await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'npc', name: 'Orco', sheet: { ac: 13, hp: { value: 15, max: 15 }, attacks: [{ name: 'Hacha', bonus: '+90', damage: '6d6+3 cortante' }] } }); await call(dm.api, 'POST', `/scenes/${s.id}/tokens`, { characterId: orc.id, x: 245, y: 245 });
  await D.emulateMedia({ reducedMotion: 'reduce' }); await P.emulateMedia({ reducedMotion: 'reduce' }); // sin esperar a que rueden los dados
  P.on('websocket', (w) => w.on('framereceived', (f) => wire.push(`${f.payload}`))); await D.goto(`/mesa/${c.id}`); await P.goto(`/mesa/${c.id}`); await expect(D.locator('svg .tk')).toHaveCount(6); await expect(P.locator('svg .tk')).toHaveCount(5);
  const hs = D.getByRole('group', { name: 'Historial del combate' }), op = (n: RegExp | string) => hs.getByRole('button', { name: n }), hp = async () => (await call(pl.api, 'GET', `/characters/${pc.id}`)).sheet.hp.value, log = (p: Page) => p.locator('dice-tray li');
  await expect(hs).toHaveCount(0); await D.getByRole('button', { name: 'Iniciar combate' }).click(); await expect(op('Relanzar: tirar la iniciativa')).toBeVisible(); await expect(hs.getByRole('button')).toHaveCount(1);
  // Mover y volver
  const pos = async () => { const { x, y } = (await call(dm.api, 'GET', `/scenes/${s.id}`)).tokens.find((t: any) => t.name === 'Goblin 1'); return { x, y }; }, from = await pos(), a = await at(D, 'Goblin 1');
  await D.mouse.move(a.x, a.y); await D.mouse.down(); await D.mouse.move(a.x + 60, a.y + 60, { steps: 4 }); await D.mouse.up(); await expect(op('Deshacer: mover a Goblin 1')).toBeVisible(); expect(await pos()).not.toEqual(from);
  await op(/^Deshacer/).click(); await expect.poll(pos).toEqual(from); await expect.poll(async () => Math.abs((await at(D, 'Goblin 1')).x - a.x)).toBeLessThan(3); await expect(op('Rehacer: mover a Goblin 1')).toBeVisible();
  // Un ataque con su daño es un solo paso
  const q = await at(D, 'Orco'); await D.mouse.click(q.x, q.y); await D.getByRole('button', { name: 'Ver hoja' }).click(); await D.getByRole('tab', { name: 'Combate' }).click(); const strike = async () => { await D.locator('button.atk', { hasText: 'Hacha' }).click(); const g = D.getByRole('group', { name: 'Objetivo' }).getByRole('button', { name: 'Lía' }); if ((await g.getAttribute('aria-pressed')) !== 'true') await g.click(); await D.getByRole('button', { name: 'Atacar' }).click(); };
  const due = D.getByRole('button', { name: /^Restar \d+ a Lía/ }).first(); for (let i = 0; i < 4; i++) { await strike(); try { await expect(due).toBeVisible({ timeout: 8000 }); break; } catch { /* un 1 natural */ } }
  await due.click(); await expect.poll(hp).toBeLessThan(40); const hurt = await hp(); await expect(op('Rehacer: mover a Goblin 1')).toHaveCount(0); await expect(op('Deshacer: Orco ataca a Lía')).toBeVisible(); await expect(op('Relanzar: Orco ataca a Lía')).toBeVisible(); await D.waitForTimeout(400); await shot(D, info, '350-historial');
  await op(/^Deshacer/).click(); await expect.poll(hp).toBe(40); await expect(op('Rehacer: Orco ataca a Lía')).toBeVisible();
  // Tachada en el registro de los dos, y sin botones para restar
  for (const p of [D, P]) { await p.getByRole('tab', { name: 'Dados' }).click(); await expect(log(p).first()).toContainText('Deshecha'); } await expect(log(D).first().getByRole('button')).toHaveCount(0); await expect(D.getByRole('region', { name: 'Daño pendiente' })).toHaveCount(0); await log(D).first().scrollIntoViewIfNeeded(); await shot(D, info, '351-deshecha'); await log(P).first().scrollIntoViewIfNeeded(); await shot(P, info, '352-deshecha-jugador');
  await op(/^Rehacer/).click(); await expect.poll(hp).toBe(hurt); await expect(log(P).first()).not.toContainText('Deshecha');
  // Relanzar tira de nuevo, y sigue ahí tras recargar
  await op(/^Relanzar/).click(); await expect.poll(hp).toBe(40); await expect(log(P).filter({ hasText: 'Deshecha' })).toHaveCount(1); await expect(log(P).filter({ hasText: 'Hacha' }).first()).not.toContainText('Deshecha'); await D.reload(); await expect(op('Deshacer: Orco ataca a Lía')).toBeVisible();
  D.once('dialog', (x) => x.accept()); await D.getByRole('button', { name: 'Terminar combate' }).click(); await expect(hs).toHaveCount(0); await expect(P.getByRole('group', { name: 'Historial del combate' })).toHaveCount(0); expect(wire.some((w) => w.includes('"history"'))).toBe(false);
  expect(dm.errors).toEqual([]); expect(pl.errors).toEqual([]);
});
