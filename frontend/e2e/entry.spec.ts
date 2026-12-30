import { expect, Page, test } from '@playwright/test';
import { Vector3 } from 'three';
import { model } from '../src/app/dice/dice3d';
import { corners } from '../src/app/dice/loose-die';
import { R, REST, Tumble } from '../src/app/dice/tumble';
import { shot } from './helpers';

const die = (p: Page) => p.locator('page-auth canvas'), spot = async (p: Page) => (await die(p).evaluate((c: HTMLCanvasElement) => ({ ...c.dataset }))) as Record<string, string>;
const still = (p: Page) => expect(die(p)).toHaveAttribute('data-state', 'quieto', { timeout: 20_000 }), rolling = (p: Page) => expect(die(p)).toHaveAttribute('data-state', 'rodando');
const hidden = (p: Page) => die(p).evaluate((c: HTMLCanvasElement) => !!document.elementFromPoint(+c.dataset['x']!, +c.dataset['y']!)?.closest('form'));
/** Toca el dado. Casi siempre para donde se ve; si un equipo lento no ha podido probar bastantes empujones y queda tapado, se vuelve a entrar. */
const touch = async (p: Page, tap: boolean) => { for (let i = 0; i < 3 && (await hidden(p)); i++) { await p.reload(); await still(p); } expect(await hidden(p), 'se para donde se puede tocar').toBe(false); const s = await spot(p), x = +s['x'], y = +s['y']; if (tap) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
const shake = (p: Page, force: number, n = 40) => p.evaluate(async ([force, n]) => { for (let i = 0; i < n; i++) { dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: (Math.floor(i / 6) % 2 ? -1 : 1) * force, y: force / 2, z: 0 }, interval: 16 })); await new Promise((r) => setTimeout(r, 16)); } }, [force, n]);

test('física del dado: rebota, pierde fuerza, no se sale y para sobre una cara', ({}, info) => {
  test.skip(info.project.name !== 'pc'); const m = model('20'), V = corners(m), F = m.faces.map((f) => f.n); expect(V).toHaveLength(12); expect(F).toHaveLength(20);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const tops = new Set<number>();
  for (const [hw, hh] of [[5.6, 12], [13, 8.3], [12, 5]]) for (let i = 0; i < 25; i++) {
    const d = new Tumble(V, F, hw, hh), twin = new Tumble(V, F, hw, hh), k: Parameters<Tumble['push']> = [rnd() * 6.28, 26 + rnd() * 10, new Vector3(rnd() * 6, rnd() * 6, rnd() * 6), 7], hits: number[] = []; d.push(...k); twin.push(...k); let n = 0;
    const power = () => d.v.lengthSq() / 2 + .145 * R * R * d.w.lengthSq() + 34 * d.p.z; const first = power();
    let out = -9, low = 9, most = 0; for (; !d.asleep && n < 900; n++) { d.advance(1 / 60, (v) => hits.push(v)); out = Math.max(out, Math.abs(d.p.x) - hw, Math.abs(d.p.y) - hh); low = Math.min(low, d.p.z); most = Math.max(most, power()); }
    expect(out, 'no se sale').toBeLessThan(0); expect(low, 'no se hunde').toBeGreaterThan(REST * .85); expect(most, 'ningún golpe da energía').toBeLessThan(first * 1.02);
    expect(d.asleep, 'acaba parándose').toBe(true); expect(n / 60).toBeGreaterThan(1); expect(d.p.z).toBeCloseTo(REST, 3); const z = F.map((f) => f.clone().applyQuaternion(d.q).z); expect(Math.min(...z)).toBeCloseTo(-1, 4); tops.add(z.indexOf(Math.max(...z)));
    expect(hits.length).toBeGreaterThan(3); expect(Math.max(...hits.slice(0, 3))).toBeGreaterThan(hits.at(-1)!); twin.settle(); expect(twin.p.distanceTo(d.p), 'mismo empujón, mismo final').toBeLessThan(1e-6);
    // Al girar el móvil, las paredes lo empujan hacia dentro
    if (!i) { d.p.x = hw - R; d.p.y = hh - R; d.resize(hh * .6, hw * .6); expect(d.asleep).toBe(hw * .6 >= hh && hh * .6 >= hw); d.settle(); expect(Math.abs(d.p.x)).toBeLessThan(hh * .6); expect(Math.abs(d.p.y)).toBeLessThan(hw * .6); }
  }
  expect(tops.size, 'no sale siempre la misma cara').toBeGreaterThan(12);
});

test('la entrada: un d20 rueda detrás del formulario y vuelve a rodar al tocarlo', async ({ page: p }, info) => {
  const errors: string[] = [], tap = info.project.name !== 'pc'; p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { const w = window as any; w.knocks = 0; const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a: any[]) { w.knocks++; return (f as any).apply(this, a); }; w.asked = 0; (DeviceMotionEvent as any).requestPermission = async () => { w.asked++; return 'granted'; }; });
  await p.goto('/entrar'); await p.getByLabel('Usuario').fill('lia'); await rolling(p); await shot(p, info, '160-rodando'); await still(p); await shot(p, info, '161-quieto'); expect(await p.evaluate(() => (window as any).knocks)).toBe(0);
  const a = await spot(p); await touch(p, tap); await rolling(p); await still(p); const b = await spot(p); expect(Math.hypot(+a['x'] - +b['x'], +a['y'] - +b['y'])).toBeGreaterThan(5); expect(+b['face']).toBeGreaterThan(0); expect(+b['face']).toBeLessThan(21);
  expect(await p.evaluate(() => (window as any).knocks), 'suena al golpear').toBeGreaterThan(2); await touch(p, tap); await rolling(p); await still(p); expect(await p.evaluate(() => (window as any).asked), 'el permiso se pide una vez').toBe(1);
  // El formulario no pierde nada: ni lo escrito, ni el foco, ni los toques
  await p.getByLabel('Usuario').fill('lia'); await p.getByLabel('Contraseña').click(); await expect(p.getByLabel('Contraseña')).toBeFocused(); await p.keyboard.type('mala'); await expect(die(p)).toHaveAttribute('data-state', 'quieto');
  await p.getByRole('button', { name: 'Entrar', exact: true }).click(); await expect(p.getByRole('alert')).toBeVisible(); expect(errors).toEqual([]);
});

test('la entrada: agitar, girar, cambiar de pestaña y reducir movimiento', async ({ page: p }, info) => {
  await p.goto('/entrar'); await still(p);
  await shake(p, 3); await expect(die(p)).toHaveAttribute('data-state', 'quieto'); await shake(p, 22); await rolling(p); await still(p);
  // Al girar el móvil el dado sigue dentro
  const v = p.viewportSize()!; await p.setViewportSize({ width: v.height, height: v.width }); await p.waitForTimeout(300); await still(p); const s = await spot(p); expect(+s['x']).toBeGreaterThan(+s['r'] * .8); expect(+s['x']).toBeLessThan(v.height - +s['r'] * .8); expect(+s['y']).toBeGreaterThan(+s['r'] * .8); expect(+s['y']).toBeLessThan(v.width - +s['r'] * .8); await shot(p, info, '162-girado'); await p.setViewportSize(v); await p.waitForTimeout(300); await still(p);
  // Con la pestaña oculta no gasta; al volver, sigue
  const hide = (h: boolean) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await shake(p, 22, 12); await rolling(p); await hide(true); await p.waitForTimeout(3500); await expect(die(p)).toHaveAttribute('data-state', 'rodando'); await hide(false); await still(p);
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.addInitScript(() => { (window as any).moved = 0; new MutationObserver((l) => { for (const m of l) if ((m.target as HTMLElement).dataset?.['state'] === 'rodando') (window as any).moved++; }).observe(document, { subtree: true, attributeFilter: ['data-state'] }); });
  await p.reload(); await still(p); await shake(p, 22); await touch(p, info.project.name !== 'pc'); await p.waitForTimeout(200); await still(p); expect(await p.evaluate(() => (window as any).moved)).toBe(0);
});
