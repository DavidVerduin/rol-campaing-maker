import { expect, test } from '@playwright/test';
import { BESTIARY } from '../src/app/sheet/bestiary';
import { ALL_ICONS, PC_ICONS } from '../src/app/ui/icons';
import { call, newUser, shot } from './helpers';

test('los iconos salen solos en las criaturas y se eligen para personajes y fichas', async ({ browser }, info) => {
  const D = await newUser(browser, info, 'Marta'), P = await newUser(browser, info, 'Luis'), d = D.page, p = P.page;
  const c = await call(D.api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(P.api, 'POST', `/invites/${c.inviteCode}`); const s = await call(D.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Bosque', width: 1120, height: 840 });
  // Cada criatura tiene un dibujo distinto y todos existen
  expect(new Set(ALL_ICONS.map((i) => i.id)).size).toBe(BESTIARY.length + 13); expect(PC_ICONS).toHaveLength(12);
  for (const i of ALL_ICONS) expect((await P.api.get(`/api/media/${i.id}`)).status(), i.id).toBe(200);
  // Del bestiario al tablero, sin elegir nada
  await d.goto(`/campana/${c.id}?tab=personajes`); await d.getByRole('button', { name: 'Bestiario' }).click(); await d.waitForTimeout(300); await shot(d, info, '310-bestiario'); await d.getByRole('button', { name: /^Goblin/ }).click(); await d.getByRole('button', { name: /^Lobo/ }).click();
  await d.goto(`/mesa/${c.id}`); if (info.project.name !== 'pc') await d.getByRole('tab', { name: 'Fichas' }).click(); await d.getByRole('button', { name: 'Añadir ficha' }).click(); await d.locator('.pk .tk', { hasText: 'Goblin' }).click(); await d.locator('.pk .tk', { hasText: 'Lobo' }).click();
  await d.getByLabel('Nombre', { exact: true }).fill('Posadera'); await d.getByRole('radio', { name: 'PNJ' }).click(); await d.getByRole('button', { name: 'Colocar' }).click();
  const seen = async (pg: typeof d) => pg.locator('mesa-board image[clip-path]').evaluateAll((l) => l.map((x) => x.getAttribute('href')!.split('/').pop()).sort());
  await expect.poll(() => seen(d)).toEqual(['ico:generico', 'ico:goblin', 'ico:lobo']);
  // El jugador elige entre doce en el asistente
  await p.goto(`/campana/${c.id}?tab=personajes`); await p.getByRole('button', { name: 'Crear personaje' }).click(); await p.getByRole('button', { name: /Crearlo paso a paso/ }).click(); const w = p.getByRole('dialog').first();
  await w.getByRole('button', { name: /^Humano/ }).click(); await w.getByRole('button', { name: 'Siguiente' }).click(); await w.getByRole('button', { name: /^Mago/ }).click(); for (let i = 0; i < 3; i++) await w.getByRole('button', { name: 'Siguiente' }).click();
  await w.getByLabel('Nombre del personaje').fill('Sildar'); await w.getByRole('button', { name: 'Elegir imagen', exact: true }).click(); await expect(p.locator('.ics button')).toHaveCount(12); await expect(p.getByText('game-icons.net')).toBeVisible(); await expect(p.getByText('Subir imágenes')).toBeVisible(); await p.waitForTimeout(300); await shot(p, info, '311-elegir-icono');
  await p.getByRole('button', { name: 'Icono Mago' }).click(); await w.getByRole('button', { name: 'Crear personaje' }).click(); await expect(p.locator('.hd img')).toHaveAttribute('src', '/api/media/ico:mago');
  // El DM lo coloca y cambia el icono de otra ficha; la mesa lo ve
  const pc = (await call(D.api, 'GET', `/campaigns/${c.id}/characters`)).find((x: any) => x.kind === 'pc'); await call(D.api, 'POST', `/scenes/${s.id}/tokens`, { characterId: pc.id, x: 595, y: 245 });
  await p.goto(`/mesa/${c.id}`); await expect.poll(() => seen(p)).toEqual(['ico:generico', 'ico:goblin', 'ico:lobo', 'ico:mago']);
  await d.locator('mesa-tokens .tk', { hasText: 'Posadera' }).click(); await d.getByRole('button', { name: 'Cambiar' }).first().click(); await expect(d.locator('.ics button')).toHaveCount(33); await d.waitForTimeout(300); await shot(d, info, '312-todos'); await d.getByRole('button', { name: 'Icono Sectario' }).click();
  await expect.poll(() => seen(p)).toEqual(['ico:goblin', 'ico:lobo', 'ico:mago', 'ico:sectario']);
  await p.waitForTimeout(400); await shot(p, info, '313-mesa'); await d.getByRole('button', { name: 'Cerrar ficha' }).click(); await d.waitForTimeout(400); await shot(d, info, '314-mesa-dm');
  expect(D.errors).toEqual([]); expect(P.errors).toEqual([]);
});
