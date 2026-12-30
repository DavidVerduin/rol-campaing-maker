import { expect, test } from '@playwright/test';
import { newUser, shot, uniq } from './helpers';

test('crear campaña e invitar a un jugador nuevo', async ({ browser, page }, info) => {
  const dm = await newUser(browser, info, 'Marta');
  await dm.page.addInitScript(() => { const W = WebSocket; (window as any).socks = []; (window as any).WebSocket = class extends W { constructor(u: string) { super(u); (window as any).socks.push(this); } }; });
  await dm.page.goto('/');
  await dm.page.getByRole('button', { name: 'Nueva campaña' }).click();
  await dm.page.getByLabel('Nombre').fill('La mina perdida');
  await shot(dm.page, info, '10-nueva-campana');
  await dm.page.getByRole('button', { name: 'Crear campaña' }).click();
  await dm.page.getByRole('tab', { name: 'Jugadores' }).click();
  const link = await dm.page.getByLabel('Enlace de invitación').inputValue();
  await dm.page.getByRole('tab', { name: 'Ajustes' }).click(); await dm.page.getByLabel('Descripción').fill('A medio escribir');
  // El invitado no tiene cuenta: la crea y acaba en la campaña.
  await page.goto(new URL(link).pathname);
  await page.getByLabel('Usuario').fill(uniq('luis'));
  await page.getByLabel('Contraseña').fill('password-1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await page.getByRole('button', { name: 'Unirme a la campaña' }).click();
  await page.getByRole('tab', { name: 'Jugadores' }).click();
  await expect(page.getByText('Dungeon Master')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Ajustes' })).toHaveCount(0);
  // El DM lo ve sin recargar y no pierde lo que estaba escribiendo
  await expect(dm.page.getByLabel('Descripción')).toHaveValue('A medio escribir');
  await dm.page.getByRole('tab', { name: 'Jugadores' }).click();
  await expect(dm.page.getByRole('button', { name: 'Expulsar' })).toBeVisible({ timeout: 3000 });
  // Tras un corte se pone al día; irse también se ve, y no se confunde con una expulsión
  await dm.page.evaluate(() => (window as any).socks.at(-1).close()); const eva = await newUser(browser, info, 'Eva'), code = new URL(link).pathname.split('/').pop();
  expect((await eva.api.post(`/api/invites/${code}`)).ok()).toBe(true); await expect(dm.page.getByRole('button', { name: 'Expulsar' })).toHaveCount(2, { timeout: 3000 }); await expect(page.getByText('Eva')).toBeVisible();
  await eva.page.goto(new URL(dm.page.url()).pathname + '?tab=jugadores'); eva.page.on('dialog', (d) => d.accept()); await eva.page.getByRole('button', { name: 'Abandonar' }).click();
  await expect(eva.page).toHaveURL(/\/$/); await expect(eva.page.getByText('Ya no formas parte')).toHaveCount(0); await expect(dm.page.getByRole('button', { name: 'Expulsar' })).toHaveCount(1, { timeout: 3000 });
  await shot(dm.page, info, '11-jugadores');
  await dm.page.goto('/');
  await shot(dm.page, info, '12-campanas');
  expect(dm.errors).toEqual([]);
});

test('los campos de un diálogo cogen el foco al tocarlos', async ({ browser }, info) => {
  const { page: p, errors } = await newUser(browser, info, 'Nora'); await p.goto('/'); await p.getByRole('button', { name: 'Nueva campaña' }).click();
  const touch = async (l: ReturnType<typeof p.locator>) => { const b = (await l.boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2; if (info.project.use.hasTouch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
  const name = p.getByLabel('Nombre'), about = p.getByLabel(/Descripción/);
  await touch(name); await expect(name).toBeFocused(); await p.keyboard.type('La mina'); await touch(about); await expect(about).toBeFocused(); await p.keyboard.type('Enanos'); await expect(name).toHaveValue('La mina'); await expect(about).toHaveValue('Enanos');
  await p.mouse.click(5, 5); await expect(p.locator('dialog')).toHaveCount(0); expect(errors).toEqual([]); // tocar fuera sigue cerrando
});
