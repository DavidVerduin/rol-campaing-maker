import { expect, test } from '@playwright/test';
import { build, CLASSES, options, pastPicks, RACES, spellPicks, suggest } from '../src/app/manual/build';
import { call, newUser, shot } from './helpers';

test('las 108 combinaciones dan un personaje completo que el servidor acepta', async ({ browser }, info) => {
  test.skip(info.project.name !== 'pc');
  const dm = await newUser(browser, info, 'Marta'), c = await call(dm.api, 'POST', '/campaigns', { name: 'Prueba' });
  for (const r of RACES) for (const k of CLASSES) {
    const ch = suggest(r, k), s = build(ch), who = `${r.name} ${k.name}`;
    expect(ch.skills, who).toHaveLength(k.pick); expect(ch.past, who).toHaveLength(pastPicks(r)); expect(new Set([...ch.skills, ...ch.past]).size, who).toBe(k.pick + pastPicks(r));
    expect(ch.cantrips, who).toHaveLength(k.cantrips ?? 0); expect(ch.spells, who).toHaveLength(spellPicks(ch));
    for (const n of ch.cantrips) expect(options(k, 0).map((x) => x.name), who).toContain(n); for (const n of ch.spells) expect(options(k, 1).map((x) => x.name), who).toContain(n);
    const got = (await call(dm.api, 'POST', `/campaigns/${c.id}/characters`, { name: 'X', kind: 'pc', sheet: s })).sheet; expect(got, who).toEqual(JSON.parse(JSON.stringify({ multi: 1, alignment: '', xp: 0, cr: '', profBonus: null, initBonus: 0, death: { ok: 0, ko: 0 }, inspiration: false, story: '', notes: '', ...s, skills: got.skills, saves: got.saves })));
  }
  const of = (r: string, k: string) => build(suggest(RACES.find((x) => x.id === r)!, CLASSES.find((x) => x.id === k)!));
  // Números comprobados a mano con el SRD
  expect(of('dwarf', 'cleric')).toMatchObject({ abilities: { wis: 16, con: 16, str: 13 }, hp: { max: 12 }, ac: 16, speed: '7,5 m', darkvision: 18 });
  expect(of('halforc', 'barbarian')).toMatchObject({ abilities: { str: 17, con: 15, dex: 13 }, hp: { max: 14 }, ac: 13, traits: ['savage', 'relentless'] });
  expect(of('elf', 'wizard')).toMatchObject({ abilities: { int: 16, con: 14, dex: 15 }, hp: { max: 8 }, ac: 12 }); expect(of('human', 'fighter')).toMatchObject({ abilities: { str: 16, con: 15 }, ac: 19, hp: { max: 12 } });
  expect(of('halfling', 'rogue').attacks![0]).toMatchObject({ name: 'Estoque', bonus: '+5', damage: '1d8+3 perforante' });
});

test('el asistente crea un semiorco en cinco pasos y sus rasgos actúan', async ({ browser }, info) => {
  const dm = await newUser(browser, info, 'Marta'), { page: p, api, errors } = await newUser(browser, info, 'Luis');
  const c = await call(dm.api, 'POST', '/campaigns', { name: 'La mina perdida' }); await call(api, 'POST', `/invites/${c.inviteCode}`);
  await p.goto(`/campana/${c.id}`); await p.getByRole('button', { name: 'Crear personaje' }).click(); await shot(p, info, '150-alta'); await p.getByRole('button', { name: /Crearlo paso a paso/ }).click();
  const d = p.getByRole('dialog'), next = () => d.getByRole('button', { name: 'Siguiente' }).click();
  await expect(d.getByRole('button', { name: 'Elige una raza' })).toBeDisabled(); await d.getByRole('button', { name: /^Semiorco/ }).click(); await shot(p, info, '151-raza'); await next();
  await d.getByRole('button', { name: /^Bárbaro/ }).click(); await shot(p, info, '152-clase'); await next();
  // Intercambio de números
  await d.getByLabel('Destreza').selectOption('14'); await expect(d.getByLabel('Constitución')).toHaveValue('13'); await shot(p, info, '153-numeros'); await d.getByRole('button', { name: /reparto recomendado/ }).click(); await next();
  await expect(d.getByText('Por tu raza ya dominas Intimidación')).toBeVisible(); await shot(p, info, '154-talentos'); await next();
  await d.getByLabel('Nombre del personaje').fill('Grok'); await expect(d.getByText(/Aguante incansable/)).toBeVisible(); await shot(p, info, '155-nombre'); await d.getByRole('button', { name: 'Crear personaje' }).click();
  await expect(p.getByRole('heading', { name: 'Grok' })).toBeVisible(); await shot(p, info, '156-hoja');
  // En la mesa: crítico salvaje y aguantar en pie
  const s = await call(dm.api, 'POST', `/campaigns/${c.id}/scenes`, { name: 'Claro', width: 700, height: 700 }); await call(dm.api, 'POST', `/scenes/${s.id}/activate`).catch(() => {});
  await p.goto(`/mesa/${c.id}`); await p.locator('aside nav').last().getByRole('tab', { name: 'Mi ficha' }).click(); await p.getByRole('tab', { name: 'Combate' }).click(); await p.getByRole('button', { name: /Hacha a dos manos/ }).click(); await p.getByRole('button', { name: 'Daño crítico' }).click();
  await expect(p.locator('dice-stage .r').last()).toContainText('3d12'); await expect(p.locator('dice-stage .r').last()).toContainText('Ataques salvajes'); await shot(p, info, '157-salvaje');
  await p.getByLabel('Cantidad de vida').fill('50'); await p.getByRole('button', { name: 'Daño', exact: true }).click(); await expect(p.getByText('Grok aguanta en pie con 1 de vida')).toBeVisible(); await expect(p.getByText('1 / 14')).toBeVisible();
  expect(errors).toEqual([]);
});

test('mago: elige conjuros y el dracónido gasta su aliento', async ({ browser }, info) => {
  const { page: p, errors, api } = await newUser(browser, info, 'Luis'), c = await call(api, 'POST', '/campaigns', { name: 'Torre' });
  await p.goto(`/campana/${c.id}?tab=personajes`); await p.getByRole('button', { name: 'Crear personaje' }).first().click(); await p.getByRole('button', { name: /Crearlo paso a paso/ }).click();
  const d = p.getByRole('dialog'), next = () => d.getByRole('button', { name: 'Siguiente' }).click();
  await d.getByRole('button', { name: /^Dracónido/ }).click(); await next(); await d.getByRole('button', { name: /^Mago/ }).click(); await next(); await d.getByRole('button', { name: 'Plata: frío' }).click(); await next();
  await d.getByLabel(/^Dormir/).uncheck(); await expect(d.getByRole('button', { name: 'Faltan conjuros' })).toBeDisabled(); await d.getByLabel(/^Manos ardientes/).check(); await shot(p, info, '158-conjuros'); await next();
  await d.getByLabel('Nombre del personaje').fill('Arjhan'); await d.getByRole('button', { name: 'Crear personaje' }).click(); await expect(p.getByRole('heading', { name: 'Arjhan' })).toBeVisible();
  const s = (await call(api, 'GET', `/campaigns/${c.id}/characters`))[0].sheet; expect(s.spells.map((x: any) => x.name)).toContain('Manos ardientes'); expect(s.spells.filter((x: any) => x.level && x.prepared)).toHaveLength(3); expect(s.attacks.at(-1)).toMatchObject({ name: 'Aliento de frío', damage: '2d6 frío' }); expect(s.resources.map((r: any) => r.label)).toEqual(['Recup. arcana', 'Aliento']);
  expect(errors).toEqual([]);
});
