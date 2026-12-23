import { expect, test } from '@playwright/test';
import { call, newUser, shot } from './helpers';
import { flatPdf, sheetPdf } from './pdf';
import { seedScene } from './seed';

test('el jugador crea su personaje desde un PDF y lo edita', async ({ browser }, info) => {
  const dm = await newUser(browser, info, 'Marta'), { page: p, api, errors } = await newUser(browser, info, 'Luis');
  const c = await call(dm.api, 'POST', '/campaigns', { name: 'La mina perdida' });
  await call(api, 'POST', `/invites/${c.inviteCode}`);
  await p.goto(`/campana/${c.id}`);
  await p.getByRole('button', { name: 'Crear personaje' }).click();
  await p.getByLabel('Subir hoja en PDF').setInputFiles({ name: 'plano.pdf', mimeType: 'application/pdf', buffer: await flatPdf() });
  await expect(p.getByRole('alert')).toContainText('no tiene campos');
  await p.getByLabel('Subir hoja en PDF').setInputFiles({ name: 'lia.pdf', mimeType: 'application/pdf', buffer: await sheetPdf() });
  await expect(p.getByText('PDF leído')).toBeVisible();
  await shot(p, info, '40-pdf');
  await p.getByRole('dialog').getByRole('button', { name: 'Crear personaje' }).click();
  await expect(p.getByRole('heading', { name: 'Lía Vientogrís' })).toBeVisible();
  await p.getByRole('button', { name: /^Sigilo/ }).click();
  await expect(p.getByText('Pericia +4')).toBeVisible();
  await shot(p, info, '41-hoja');
  await p.getByRole('button', { name: 'Cerrar' }).click();
  await p.getByLabel('Cantidad de vida').fill('5'); await p.getByRole('button', { name: 'Daño' }).click();
  await expect(p.getByText('13 / 24')).toBeVisible();
  await p.getByRole('tab', { name: 'Combate' }).click();
  await expect(p.getByRole('button', { name: /Estoque/ })).toBeVisible();
  await p.getByRole('button', { name: 'Editar' }).click();
  await p.getByLabel(/^Fuerza/).fill('16'); await p.getByLabel(/^Fuerza/).blur();
  await p.getByRole('button', { name: 'Añadir recurso' }).click();
  await shot(p, info, '42-editar');
  await p.getByRole('button', { name: 'Listo' }).click();
  await expect(p.getByRole('button', { name: 'Gastar Maná' })).toBeVisible();
  const [me] = await call(api, 'GET', `/campaigns/${c.id}/characters`);
  expect(me.sheet.abilities.str).toBe(16); expect(me.sheet.hp.value).toBe(13);
  expect(errors).toEqual([]);
});

test('el DM usa el bestiario y coloca criaturas y personajes', async ({ browser }, info) => {
  const { page: p, api, errors } = await newUser(browser, info, 'Marta');
  const { c } = await seedScene(p);
  await call(api, 'POST', `/campaigns/${c.id}/characters`, { kind: 'pc', name: 'Lía', sheet: { hp: { value: 9, max: 12 } } });
  await p.goto(`/campana/${c.id}?tab=personajes`);
  await p.getByRole('button', { name: 'Bestiario' }).click();
  await p.getByLabel('Buscar criatura').fill('osobuho');
  await p.getByRole('button', { name: /Osobúho/ }).click();
  await expect(p.getByText('Osobúho añadido')).toBeVisible();
  await p.getByLabel('Buscar criatura').fill('');
  await shot(p, info, '43-bestiario');
  await p.goto(`/mesa/${c.id}`);
  if (info.project.name !== 'pc') await p.getByRole('tab', { name: 'Fichas' }).click();
  for (const n of ['Osobúho', 'Lía']) { if (!(await p.getByRole('button', { name: 'Colocar' }).isVisible())) await p.getByRole('button', { name: 'Añadir ficha' }).click(); await p.locator('.pk').getByRole('button', { name: n }).click(); await expect(p.locator(`svg .tk[aria-label="${n}"]`)).toBeVisible(); }
  await expect(p.locator('.pk').getByRole('button', { name: 'Lía' })).toHaveCount(0);
  await shot(p, info, '44-colocar');
  expect(errors).toEqual([]);
});
