import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { GLOSSARY } from '../sheet/glossary';
import { ABILITIES, abName, Sheet, SKILLS } from '../sheet/model';
import { Icon } from '../ui/icon';
import { CLASSES } from './classes';
import { Armor, armorClass, ARMORS, GEAR, Weapon, weaponAttack, WEAPONS } from './gear';
import { DRAGONS, RACES } from './races';
import { SpellInfo, SPELLS } from './spells';
import { spellHead, toSheetSpell } from './spell-text';

type Sec = 'reglas' | 'conjuros' | 'razas' | 'clases' | 'equipo';
interface Entry { key: string; sec: Sec; name: string; tag: string; find: string; lines: { b?: string; t: string }[]; spell?: SpellInfo; weapon?: Weapon; armor?: Armor; shield?: boolean; item?: string; }
const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const m = (n: number) => `${String(n).replace('.', ',')} m`;
const entry = (sec: Sec, name: string, tag: string, lines: Entry['lines'], more: Partial<Entry> = {}): Entry => ({ key: `${sec}:${name}`, sec, name, tag, lines, find: plain(`${name} ${tag} ${lines.map((l) => `${l.b ?? ''} ${l.t}`).join(' ')}`), ...more });

const ALL: Entry[] = [
  ...GLOSSARY.flatMap((g) => g.items.map((i) => entry('reglas', i.n, g.group, [{ t: i.d }]))),
  ...[...SPELLS].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es')).map((s) => entry('conjuros', s.name, s.level ? `Nivel ${s.level}` : 'Truco', [{ t: spellHead(s) }, { t: s.text }], { spell: s })),
  ...RACES.map((r) => entry('razas', r.name, '', [{ t: r.hook }, { b: 'Características', t: ABILITIES.filter((a) => r.bonus[a.id]).map((a) => `${a.name} +${r.bonus[a.id]}`).join(', ') + (r.free ? ` y +1 en otras ${r.free}` : '') }, { b: 'Velocidad', t: `${m(r.speed)}${r.small ? '. Tamaño pequeño' : ''}` }, { b: 'Idiomas', t: r.languages }, ...r.traits.map((t) => ({ b: t.name, t: t.text })), ...(r.id === 'dragonborn' ? [{ b: 'Dragones', t: DRAGONS.map((d) => `${d.name}: ${d.type}, ${d.shape}`).join(' · ') }] : [])])),
  ...CLASSES.map((c) => entry('clases', c.name, `d${c.die}`, [{ t: c.hook }, { b: 'Dado de golpe', t: `d${c.die}` }, { b: 'Salvaciones', t: c.saves.map(abName).join(' y ') }, { b: 'Armadura', t: c.armor }, { b: 'Armas', t: c.weapons }, ...(c.tools ? [{ b: 'Herramientas', t: c.tools }] : []), { b: 'Habilidades', t: c.skills.length === SKILLS.length ? `${c.pick} cualesquiera` : `${c.pick} entre ${c.skills.map((k) => SKILLS.find((x) => x.id === k)!.name).join(', ')}` }, { b: 'Subclase', t: c.sub }, ...c.features.map(([l, n, t]) => ({ b: `Nivel ${l} · ${n}`, t }))])),
  ...WEAPONS.map((w) => entry('equipo', w.name, w.ranged ? 'Arma a distancia' : 'Arma cuerpo a cuerpo', [{ t: [w.type && `${w.damage} ${w.type}${w.two ? ` (${w.two} a dos manos)` : ''}`, w.martial ? 'marcial' : 'sencilla', w.range && `alcance ${w.range}`, w.props, w.price].filter(Boolean).join(' · ') }], { weapon: w })),
  ...ARMORS.map((a) => entry('equipo', `Armadura: ${a.name.toLowerCase()}`, a.kind, [{ t: [`CA ${a.ac}${a.dex ? ` + Destreza${a.dex === 2 ? ' (máximo 2)' : ''}` : ''}`, a.str && `Fuerza ${a.str} o 3 m menos de velocidad`, a.loud && 'desventaja en Sigilo', a.price].filter(Boolean).join(' · ') }], { armor: a })),
  entry('equipo', 'Escudo', 'Armadura', [{ t: '+2 a la CA · ocupa una mano · 10 po' }], { shield: true }),
  ...GEAR.map((g) => entry('equipo', g.n, 'Objeto', [{ t: `${g.d} · ${g.p}` }], { item: g.n })),
];
const LETTER = CLASSES.filter((c) => c.letter || ['paladin', 'ranger'].includes(c.id)).map((c) => ({ id: c.letter ?? c.id[0], name: c.name }));

/** Manual de consulta: buscador único o por secciones. Con una hoja delante, añade conjuros, armas y equipo a ella. */
@Component({
  selector: 'app-manual', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="top"><label class="s"><ui-icon name="search"/><input type="search" placeholder="Bola de fuego, agarrado, elfo…" aria-label="Buscar en el manual" [value]="q()" (input)="q.set($any($event.target).value); open.set('')"></label>
      <div class="chips" role="group" aria-label="Secciones">@for (s of secs; track s.id) { <button class="chip" [class.on]="sec() === s.id && !q()" [attr.aria-pressed]="sec() === s.id && !q()" (click)="q.set(''); sec.set(s.id); open.set('')">{{ s.name }}</button> }</div>
      @if (sec() === 'conjuros' && !q()) { <div class="row two"><select aria-label="Clase" (change)="cls.set($any($event.target).value)"><option value="">Todas las clases</option>@for (c of letters; track c.id) { <option [value]="c.id" [selected]="c.id === cls()">{{ c.name }}</option> }</select><select aria-label="Nivel" (change)="lvl.set($any($event.target).value)"><option value="">Todos los niveles</option>@for (l of [0,1,2,3,4,5,6,7,8,9]; track l) { <option [value]="l" [selected]="'' + l === lvl()">{{ l ? 'Nivel ' + l : 'Trucos' }}</option> }</select></div> }</div>
    <div class="list">@for (e of list(); track e.key) { @if (head(e, $index); as h) { <h3 class="muted">{{ h }}</h3> }
      <div class="e"><button class="h" [attr.aria-expanded]="open() === e.key" (click)="open.set(open() === e.key ? '' : e.key)"><b class="grow">{{ e.name }}</b>@if (e.sec === 'conjuros') { <span class="badge">{{ e.tag }}</span> }<ui-icon [name]="open() === e.key ? 'up' : 'down'"/></button>
      @if (open() === e.key) { <div class="b">@for (l of e.lines; track $index) { <p>@if (l.b) { <b>{{ l.b }}.</b> }{{ ' ' + l.t }}</p> }
        @if (sheet(); as s) { @if (action(e, s); as a) { <button class="btn" [disabled]="a.done" (click)="changed.emit(a.patch!)"><ui-icon [name]="a.done ? 'check' : 'plus'"/>{{ a.label }}</button> } }</div> }</div> }
      @empty { <p class="muted">Nada con ese nombre. Prueba con otra palabra o pregunta a tu DM.</p> }
      @if (total() > list().length) { <button class="btn" (click)="max.set(max() + 80)">Ver más ({{ total() - list().length }})</button> }</div>
    <p class="small muted lic">Incluye material del System Reference Document 5.1 («SRD 5.1») de Wizards of the Coast LLC, disponible en <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">dnd.wizards.com</a> con licencia <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">CC-BY-4.0</a>. Textos resumidos y traducidos.</p>`,
  styles: `:host{display:grid;gap:.8rem;align-content:start} .top{display:grid;gap:.6rem} .s{position:relative;display:block} .s ui-icon{position:absolute;left:.8rem;top:12px;color:var(--muted)} .s input{padding-left:2.5rem} .chips{display:flex;gap:.3rem;overflow-x:auto;scrollbar-width:none} .chip{flex:1 0 auto;min-height:42px;padding:0 .6rem;border-radius:99px;border:1px solid var(--line);background:none;color:var(--paper);font:500 .95rem var(--sans);cursor:pointer} .chip.on{background:var(--brass);border-color:var(--brass);color:var(--brass-ink)}
    .two{flex-wrap:nowrap} .list h3{margin:.9rem 0 .2rem} .e{border-bottom:1px solid var(--line)} .h{display:flex;align-items:center;gap:.6rem;width:100%;min-height:46px;padding:0;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer} .h b{font-weight:500} .h[aria-expanded=true] b{color:var(--brass);font-weight:700} .h ui-icon{color:var(--muted)} .b{display:grid;gap:.45rem;padding:0 0 .9rem;justify-items:start} .b p{color:var(--muted)} .b p b{color:var(--paper)} .lic{border-top:1px solid var(--line);padding-top:.8rem}`,
})
export class Manual {
  /** Hoja a la que añadir cosas. Sin ella, solo se consulta. */
  readonly sheet = input<Sheet | null>(null); readonly changed = output<Partial<Sheet>>();
  readonly secs: { id: Sec; name: string }[] = [{ id: 'reglas', name: 'Reglas' }, { id: 'conjuros', name: 'Conjuros' }, { id: 'razas', name: 'Razas' }, { id: 'clases', name: 'Clases' }, { id: 'equipo', name: 'Equipo' }]; readonly letters = LETTER;
  readonly q = signal(''); readonly sec = signal<Sec>('reglas'); readonly cls = signal(''); readonly lvl = signal(''); readonly open = signal(''); readonly max = signal(80);
  private readonly hits = computed(() => {
    const words = plain(this.q()).split(/\s+/).filter(Boolean);
    if (!words.length) return ALL.filter((e) => e.sec === this.sec() && (e.sec !== 'conjuros' || ((!this.cls() || e.spell!.classes.includes(this.cls())) && (this.lvl() === '' || e.spell!.level === +this.lvl()))));
    // Primero lo que se llama así; después, lo que lo menciona.
    const rank = (e: Entry) => { const n = plain(e.name); return n.startsWith(words[0]) ? 0 : words.every((w) => n.includes(w)) ? 1 : 2; };
    return ALL.filter((e) => words.every((w) => e.find.includes(w))).map((e) => [rank(e), e] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  });
  readonly total = computed(() => this.hits().length); readonly list = computed(() => this.hits().slice(0, this.max()));
  head(e: Entry, i: number) {
    const p = this.list()[i - 1]; if (this.q()) return ''; if (e.sec === 'conjuros') return p?.tag === e.tag ? '' : e.spell!.level ? e.tag : 'Trucos';
    const g = (x?: Entry) => (!x ? '' : x.weapon ? 'Armas' : x.armor || x.shield ? 'Armaduras' : x.item ? 'Objetos' : x.sec === 'reglas' ? x.tag : ''); return g(p) === g(e) ? '' : g(e);
  }
  /** Qué se puede añadir a la hoja desde esta entrada. */
  action(e: Entry, s: Sheet): { label: string; done?: boolean; patch?: Partial<Sheet> } | null {
    if (e.spell) { const done = s.spells.some((x) => x.name === e.name); return { done, label: done ? 'En tu hoja' : 'Añadir a mis conjuros', patch: { spells: [...s.spells, toSheetSpell(e.spell)] } }; }
    if (e.weapon) { const done = s.attacks.some((x) => x.name === e.name); return { done, label: done ? 'En tu hoja' : 'Añadir a mis ataques', patch: { attacks: [...s.attacks, weaponAttack(e.weapon, s)] } }; }
    if (e.armor) { const ac = armorClass(e.armor, s); return { label: `Ponérmela: CA ${ac}`, done: s.ac === ac, patch: { ac, ...this.pack(s, e.armor.name) } }; }
    if (e.shield) return { label: `Usar escudo: CA ${s.ac + 2}`, patch: { ac: s.ac + 2, ...this.pack(s, 'Escudo') } };
    if (e.item) { const done = s.equipment.includes(e.item); return { done, label: done ? 'En tu equipo' : 'Añadir a mi equipo', patch: this.pack(s, e.item) }; }
    return null;
  }
  private pack(s: Sheet, n: string): Partial<Sheet> { return s.equipment.includes(n) ? {} : { equipment: [s.equipment.trimEnd(), n].filter(Boolean).join('\n') }; }
}
