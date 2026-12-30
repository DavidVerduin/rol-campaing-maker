import { expect, test } from '@playwright/test';
import { ALL_ICONS, plate } from '../src/app/ui/icons';
import { call, newUser, shot } from './helpers';
import { at } from './seed';

test('al pulsar la imagen de una ficha o de una hoja se ve la de detalle en grande', async ({ browser }, info) => {
  const D = await newUser(browser, info, 'Marta'), P = await newUser(browser, info, 'Luis'), d = D.page, p = P.page, wide = info.project.name === 'pc';
  const c = await call(D.api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(P.api, 'POST', `/invites/${c.inviteCode}`); const s = await call(D.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Bosque', width: 1120, height: 840 });
  const big = async (pg: typeof d, src: string) => { const i = pg.locator('dialog img.big'); await expect(i).toHaveAttribute('src', `/api/media/${src}`); await expect.poll(() => i.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0); const b = (await i.boundingBox())!, v = pg.viewportSize()!; expect(b.height).toBeGreaterThan(v.height * .4); expect(b.y + b.height).toBeLessThanOrEqual(v.height); expect(b.x + b.width).toBeLessThanOrEqual(v.width); };
  // Todas las láminas se pueden pintar
  await d.goto('/'); expect(await d.evaluate((l) => Promise.all(l.map((id) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth > 0); i.onerror = () => ok(id); i.src = `/api/media/${id}`; }))), ALL_ICONS.map((i) => plate(i.id)))).toEqual(ALL_ICONS.map(() => true));
  // El jugador, en el asistente: sale la de su clase y puede cambiarla
  await p.goto(`/campana/${c.id}?tab=personajes`); await p.getByRole('button', { name: 'Crear personaje' }).click(); await p.getByRole('button', { name: /Crearlo paso a paso/ }).click(); const w = p.getByRole('dialog').first();
  await w.getByRole('button', { name: /^Humano/ }).click(); await w.getByRole('button', { name: 'Siguiente' }).click(); await w.getByRole('button', { name: /^Mago/ }).click(); for (let i = 0; i < 3; i++) await w.getByRole('button', { name: 'Siguiente' }).click();
  await w.getByLabel('Nombre del personaje').fill('Sildar'); await expect(w.locator('.pv.tall img')).toHaveAttribute('src', '/api/media/det:mago'); await w.locator('.pv.tall').click(); await expect(p.locator('.pls button')).toHaveCount(12); await p.waitForTimeout(400); await shot(p, info, '330-laminas');
  await p.getByRole('button', { name: 'Lámina Hechicero' }).click(); await expect(w.locator('.pv.tall img')).toHaveAttribute('src', '/api/media/det:hechicero'); await shot(p, info, '331-asistente'); await w.getByRole('button', { name: 'Crear personaje' }).click();
  await p.getByRole('button', { name: 'Ver a Sildar en grande' }).click(); await big(p, 'det:hechicero'); await p.waitForTimeout(300); await shot(p, info, '332-hoja'); await p.getByRole('button', { name: 'Cerrar' }).click();
  // Al quitarla vuelve la de su clase
  await p.getByRole('button', { name: 'Editar', exact: true }).click(); await p.getByRole('button', { name: 'Quitar', exact: true }).click(); await expect(p.locator('.pv.tall img')).toHaveAttribute('src', '/api/media/det:mago'); await expect(p.getByRole('button', { name: 'Quitar', exact: true })).toHaveCount(0);
  // En la mesa: el DM cambia la del goblin en su hoja y el jugador la ve al tocar la ficha
  const gob = await call(D.api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'enemy', name: 'Goblin', portraitId: 'ico:goblin' }), t = await call(D.api, 'POST', `/scenes/${s.id}/tokens`, { characterId: gob.id, x: 560, y: 420 }), h = await call(D.api, 'POST', `/scenes/${s.id}/tokens`, { kind: 'enemy', name: 'Emboscado', imageId: 'ico:trol', hidden: true });
  await d.goto(`/mesa/${c.id}`); if (!wide) await d.getByRole('tab', { name: 'Fichas' }).click(); await d.locator('mesa-tokens .tk', { hasText: 'Goblin' }).click(); await d.getByRole('button', { name: 'Ver a Goblin en grande' }).click(); await big(d, 'det:goblin'); await d.waitForTimeout(300); await shot(d, info, '333-ficha-dm'); await d.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await call(D.api, 'PATCH', `/characters/${gob.id}`, { detailId: 'det:hobgoblin' }); expect(t.detailId).toBe('det:goblin');
  let raw = ''; p.on('websocket', (ws) => ws.on('framereceived', (f) => { raw += f.payload; })); await p.goto(`/mesa/${c.id}`); const q = await at(p, 'Goblin'); await p.mouse.click(q.x, q.y); await p.getByRole('button', { name: 'Ver a Goblin en grande' }).click(); await big(p, 'det:hobgoblin'); await p.waitForTimeout(300); await shot(p, info, '334-ficha-jugador');
  expect(raw).toContain('det:hobgoblin'); expect(raw).not.toContain('det:trol'); expect(raw).not.toContain(h.id);
  expect(D.errors).toEqual([]); expect(P.errors).toEqual([]);
});
