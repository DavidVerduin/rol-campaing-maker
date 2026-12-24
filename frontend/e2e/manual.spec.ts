import { expect, test } from '@playwright/test';
import { call, newUser, shot } from './helpers';
import { table } from './seed';

test('manual: buscar en la mesa y añadir a la hoja', async ({ browser }, info) => {
  const { pl, c, pc } = await table(browser, info), P = pl.page;
  await call(pl.api, 'PATCH', `/characters/${pc.id}`, { sheet: { castAbility: 'int' } });
  await P.goto(`/mesa/${c.id}`); await expect(P.locator('svg .tk')).not.toHaveCount(0);
  const tab = (n: string) => P.locator('aside nav').last().getByRole('tab', { name: n, exact: true }).click(), man = P.locator('app-manual'), q = P.getByLabel('Buscar en el manual');
  await tab('Manual'); await expect(man.getByRole('heading', { name: 'En tu turno' })).toBeVisible(); await expect(man.getByRole('link', { name: 'CC-BY-4.0' })).toBeAttached(); await shot(P, info, '140-manual');
  // Sin tildes y por el principio del nombre: el primero es el que se busca
  await q.fill('bola de fuego'); await expect(man.locator('.h').first()).toContainText('Bola de fuego'); await man.locator('.h').first().click();
  await expect(man).toContainText('45 m · esfera de 6 m de radio'); await expect(man).toContainText('Salvación de Destreza (mitad si la supera) · Tirada: 8d6 fuego (+1d6 por cada nivel superior)');
  await shot(P, info, '141-conjuro'); await man.getByRole('button', { name: 'Añadir a mis conjuros' }).click(); await expect(man.getByRole('button', { name: 'En tu hoja' })).toBeDisabled();
  await q.fill('estoque'); await man.locator('.h').first().click(); await expect(man.getByRole('button', { name: 'En tu hoja' })).toBeDisabled();
  // Daga: sutil, así que usa Destreza 17 (+3) y competencia +2
  await q.fill('daga'); await man.locator('.h').first().click(); await man.getByRole('button', { name: 'Añadir a mis ataques' }).click(); await expect(man.getByRole('button', { name: 'En tu hoja' })).toBeDisabled();
  await q.fill('escamas'); await man.locator('.h').first().click(); await man.getByRole('button', { name: 'Ponérmela: CA 16' }).click();
  await expect.poll(async () => (await call(pl.api, 'GET', `/characters/${pc.id}`)).sheet).toMatchObject({ ac: 16, equipment: 'Cota de escamas' });
  const s = (await call(pl.api, 'GET', `/characters/${pc.id}`)).sheet; expect(s.attacks.at(-1)).toMatchObject({ name: 'Daga', bonus: '+5', damage: '1d4+3 perforante' }); expect(s.spells).toHaveLength(1);
  await q.fill('semiorco'); await man.locator('.h').first().click(); await expect(man).toContainText('Ataques salvajes.'); await shot(P, info, '142-raza');
  await q.fill('zzzz'); await expect(man).toContainText('Nada con ese nombre');
  // El conjuro añadido se tira desde la hoja
  await tab('Mi ficha'); await P.getByRole('tab', { name: 'Magia' }).click(); await P.getByText('Bola de fuego').click(); await shot(P, info, '143-lanzar'); await P.getByRole('button', { name: 'Tirar 8d6 fuego' }).click(); await expect(P.locator('dice-stage .r').last()).toContainText('8d6');
  expect(pl.errors).toEqual([]);
});

test('el DM consulta el manual sin salir de la mesa', async ({ browser }, info) => {
  const { dm, c } = await table(browser, info), D = dm.page;
  await D.goto(`/mesa/${c.id}`); await D.getByRole('button', { name: 'Manual' }).click(); await D.getByRole('button', { name: 'Conjuros', exact: true }).click(); await D.getByLabel('Clase').selectOption('Clérigo'); await D.getByLabel('Nivel').selectOption('Nivel 1');
  await expect(D.getByRole('button', { name: /Curar heridas/ })).toBeVisible(); await expect(D.getByRole('button', { name: /Proyectil mágico/ })).toHaveCount(0); await expect(D.locator('app-manual').getByRole('button', { name: /Añadir/ })).toHaveCount(0); await shot(D, info, '144-manual-dm');
  expect(dm.errors).toEqual([]);
});

test('manual fuera de la mesa', async ({ browser }, info) => {
  const { page, errors } = await newUser(browser, info, 'Eva'); await page.goto('/'); await page.getByRole('link', { name: 'Manual' }).click(); await page.getByRole('button', { name: 'Clases' }).click(); await page.getByRole('button', { name: /Pícaro/ }).click();
  await expect(page.getByText('Ataque furtivo')).toBeVisible(); await page.getByRole('button', { name: 'Equipo', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Armas' })).toBeVisible(); await page.getByRole('button', { name: /^Ver más/ }).click(); await expect(page.getByRole('heading', { name: 'Objetos' })).toBeVisible(); await shot(page, info, '145-manual-pagina'); expect(errors).toEqual([]);
});
