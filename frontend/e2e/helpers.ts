import { APIRequestContext, Browser, Page, TestInfo, expect } from '@playwright/test';

let n = 0;
export const uniq = (p: string) => `${p}${Date.now().toString(36)}${n++}`;

/** Captura para revisión visual y para el PR; además comprueba que no hay desbordamiento horizontal. */
export async function shot(page: Page, info: TestInfo, name: string) {
  const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth,
    ...[...document.querySelectorAll('header, nav, aside, turn-bar > *, fog-tools, .stage, .btn.primary')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => Math.max(Math.floor(r.right - innerWidth), Math.floor(-r.left)))));
  expect(over, `desbordamiento horizontal en ${name}`).toBeLessThanOrEqual(0);
  const gap = await page.evaluate(() => { const s = document.querySelector('.stage'), b = s?.querySelector('mesa-board'); return s && b ? s.clientHeight - b.clientHeight : 0; });
  expect(gap, `el tablero no llena su zona en ${name}`).toBeLessThanOrEqual(1);
  await page.screenshot({ path: `test-results/shots/${name}-${info.project.name}.png` });
}
export async function newUser(browser: Browser, info: TestInfo, name: string, tours = false) {
  const u = info.project.use;
  const ctx = await browser.newContext({ baseURL: u.baseURL, viewport: u.viewport, hasTouch: u.hasTouch, isMobile: u.isMobile });
  const username = uniq(name.toLowerCase());
  const r = await ctx.request.post('/api/auth/register', { data: { username, displayName: name, password: 'password-1' } });
  expect(r.status()).toBe(201);
  if (!tours) expect((await ctx.request.patch('/api/auth/me', { data: { tours: ['inicio', 'campana', 'mapa', 'mesa-dm', 'mesa-jugador'] } })).ok()).toBe(true); // los demás tests van sin tutorial
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { page, ctx, username, errors, api: ctx.request };
}
export async function call<T = any>(api: APIRequestContext, method: string, url: string, data?: unknown): Promise<T> {
  const r = await api.fetch('/api' + url, { method, data: data as any });
  if (!r.ok()) throw new Error(`${method} ${url}: ${r.status()} ${await r.text()}`);
  return r.json();
}
