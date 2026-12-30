import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, output, signal } from '@angular/core';
import { build, type Choice, CLASSES, options, pastPicks, RACES, raceSkills, spellPicks, spreadFor, suggest, total, why } from '../manual/build';
import { type ClassInfo } from '../manual/classes';
import { DRAGONS, type Race } from '../manual/races';
import { spellHead } from '../manual/spell-text';
import { Icon } from '../ui/icon';
import { GENERIC, PC_ICONS, plate } from '../ui/icons';
import { ImageField } from '../ui/library';
import { ABILITIES, type Ability, abName, mod, sg, type Sheet, SKILLS } from './model';

/** Personaje de nivel 1 en cinco pasos. Todo viene elegido: quien no sepa solo pulsa «Siguiente». */
@Component({
  selector: 'char-wizard', imports: [Icon, ImageField], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol class="st" aria-label="Pasos">@for (s of steps; track s) { <li [class.on]="$index === step()" [class.ok]="$index < step()" [attr.aria-current]="$index === step() ? 'step' : null"><i>{{ $index + 1 }}</i><span>{{ s }}</span></li> }</ol>
    @switch (step()) {
      @case (0) { <p class="muted">¿Quién eres? Cada raza trae sus propios poderes.</p><div class="gr">@for (r of RACES; track r.id) { <button class="op" [class.on]="race()?.id === r.id" [attr.aria-pressed]="race()?.id === r.id" (click)="pickRace(r)"><b>{{ r.name }}</b><span>{{ r.hook }}</span><small>{{ bonus(r) }}@if (r.dark) { · ve en la oscuridad }</small></button> }</div> }
      @case (1) { <p class="muted">¿Qué sabes hacer?</p><div class="gr">@for (c of CLASSES; track c.id) { <button class="op" [class.on]="cls()?.id === c.id" [attr.aria-pressed]="cls()?.id === c.id" (click)="pickClass(c)"><b>{{ c.name }}@if (c.id === 'fighter' || c.id === 'barbarian') { <em>para empezar</em> }</b><span>{{ c.hook }}</span><small>{{ abName(c.order[0]) }} · d{{ c.die }} de vida{{ c.cast ? ' · magia' : '' }}</small></button> }</div> }
      @case (2) { @if (ch(); as c) { <p class="muted">Ya está repartido para un {{ c.cls.name.toLowerCase() }}. Si cambias un número, se intercambia con el que lo tenía.</p>
        <div class="abs">@for (a of AB; track a.id) { <div class="ab" [class.key]="c.cls.order.indexOf(a.id) < 2"><span class="grow"><b>{{ a.name }}</b><small class="muted">{{ a.use }}</small></span><select [attr.aria-label]="a.name" (change)="swap(a.id, +$any($event.target).value)">@for (v of ARRAY; track v) { <option [value]="v" [selected]="v === c.base[a.id]">{{ v }}</option> }</select><span class="tt" [title]="why(c, a.id)"><b class="num">{{ sg(mod(total(c, a.id))) }}</b><small class="muted num">{{ total(c, a.id) }}</small></span></div> }</div>
        @if (c.race.free) { <h3>Suma 1 a otras dos</h3><div class="chips">@for (a of AB; track a.id) { @if (!c.race.bonus[a.id]) { <button class="chip" [class.on]="c.free.includes(a.id)" [attr.aria-pressed]="c.free.includes(a.id)" (click)="toggle('free', a.id, 2)">{{ a.name }}</button> } }</div> }
        @if (c.race.id === 'dragonborn') { <h3>Tu dragón</h3><div class="chips">@for (d of DRAGONS; track d.name) { <button class="chip" [class.on]="c.dragon === $index" [attr.aria-pressed]="c.dragon === $index" (click)="set({ dragon: $index })">{{ d.name }}: {{ d.type }}</button> }</div> }
        <button class="btn" (click)="set({ base: spreadFor(c.cls) })">Volver al reparto recomendado</button> } }
      @case (3) { @if (ch(); as c) { <h3>Habilidades de {{ c.cls.name.toLowerCase() }} <small class="muted">{{ c.skills.length }} de {{ c.cls.pick }}</small></h3><div class="chips">@for (k of SK; track k.id) { @if (c.cls.skills.includes(k.id) && !fixed(c).includes(k.id)) { <button class="chip" [class.on]="c.skills.includes(k.id)" [disabled]="c.past.includes(k.id)" [attr.aria-pressed]="c.skills.includes(k.id)" [title]="k.use" (click)="toggle('skills', k.id, c.cls.pick)">{{ k.name }}</button> } }</div>
        <h3>De tu pasado <small class="muted">{{ c.past.length }} de {{ pastPicks(c.race) }}</small></h3><div class="chips">@for (k of SK; track k.id) { @if (!c.skills.includes(k.id) && !fixed(c).includes(k.id)) { <button class="chip" [class.on]="c.past.includes(k.id)" [attr.aria-pressed]="c.past.includes(k.id)" [title]="k.use" (click)="toggle('past', k.id, pastPicks(c.race))">{{ k.name }}</button> } }</div>
        @if (fixed(c).length) { <p class="small muted">Por tu raza ya dominas {{ names(fixed(c)) }}.</p> }
        @if (c.cls.cantrips) { @for (g of magic(); track g.key) { <h3>{{ g.title }} <small class="muted">{{ c[g.key].length }} de {{ g.max }}</small></h3><div class="sp">@for (s of g.list; track s.name) { <label><input type="checkbox" [checked]="c[g.key].includes(s.name)" [disabled]="!c[g.key].includes(s.name) && c[g.key].length >= g.max" (change)="toggle(g.key, s.name, g.max)"><span><b>{{ s.name }}</b><small class="muted">{{ s.text }}</small></span></label> }</div> } } } }
      @case (4) { @if (ch(); as c) { @if (sheet(); as s) { <div class="who"><label class="field grow"><span>¿Cómo se llama?</span><input [value]="name()" maxlength="60" placeholder="Nombre del personaje" (input)="name.set($any($event.target).value)" aria-label="Nombre del personaje"></label><label class="field grow"><span>A qué se dedicaba (opcional)</span><input [value]="c.background" maxlength="80" placeholder="Soldado, ladrona, sabio…" (change)="set({ background: $any($event.target).value })"></label></div>
        <ui-image-field label="Retrato (opcional)" [round]="true" icons="pc" [max]="512" [value]="portrait()" (changed)="portrait.set($event)"/>
        <ui-image-field label="Imagen de detalle, en grande (opcional)" [detail]="true" icons="pc" [max]="1600" [value]="detail() ?? shown()" [removable]="!!detail()" (changed)="detail.set($event)"/>
        <div class="sum"><b>{{ s.race }} · {{ s.className }}</b><span>Vida <b class="num">{{ s.hp!.max }}</b></span><span>CA <b class="num">{{ s.ac }}</b></span><span>Velocidad <b>{{ s.speed }}</b></span>@if (s.darkvision) { <span>Ve a oscuras <b>{{ s.darkvision }} m</b></span> }
          @for (a of s.attacks; track a.name) { <span>{{ a.name }} <b>{{ a.bonus }} {{ a.damage }}</b></span> }</div>
        @if (auto(s).length) { <p class="small muted">En la mesa actúan solos: {{ auto(s) }}.</p> } } } }
    }
    <div class="nav">@if (step()) { <button class="btn" (click)="go(-1)"><ui-icon name="back"/>Atrás</button> } @else { <button class="btn" (click)="cancelled.emit()">Cancelar</button> }
      @if (step() < 4) { <button class="btn primary grow" [disabled]="!ready()" (click)="go(1)">{{ ready() ? 'Siguiente' : missing() }}</button> } @else { <button class="btn primary grow" [disabled]="!name().trim() || busy()" (click)="finish()">Crear personaje</button> }</div>`,
  styles: `:host{display:grid;gap:.9rem} .st{display:flex;gap:.3rem;list-style:none;margin:0;padding:0} .st li{flex:1;display:grid;justify-items:center;gap:.15rem;font-size:.8rem;color:var(--muted);min-width:0;border-top:3px solid var(--line);padding-top:.35rem} .st i{display:none} .st .on{border-color:var(--brass);color:var(--brass)} .st .ok{border-color:var(--leaf)}
    .gr{display:grid;gap:.5rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr))} .op{display:grid;gap:.15rem;align-content:start;text-align:left;padding:.7rem .85rem;border:1px solid var(--line);border-radius:12px;background:var(--felt-3);color:inherit;font:inherit;cursor:pointer} .op b{font:700 1.12rem var(--serif)} .op em{font:500 .8rem var(--sans);color:var(--leaf);margin-left:.5rem} .op small{color:var(--muted)} .op:hover{border-color:var(--muted)} .op.on{border-color:var(--brass);box-shadow:0 0 0 1px var(--brass)}
    .abs{display:grid;gap:.4rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr))} .ab{display:flex;align-items:center;gap:.6rem;border:1px solid var(--line);border-radius:10px;padding:.4rem .7rem} .ab.key{border-color:var(--brass)} .ab small{display:block;line-height:1.2} .ab select{width:76px} .tt{min-width:2.6em;text-align:center} .tt b{font:700 1.35rem/1 var(--serif)}
    .chips{display:flex;flex-wrap:wrap;gap:.35rem} .chip{min-height:42px;padding:0 .75rem;border-radius:99px;border:1px solid var(--line);background:none;color:var(--paper);font:500 1rem var(--sans);cursor:pointer} .chip.on{background:var(--brass);border-color:var(--brass);color:var(--brass-ink)} .chip:disabled{opacity:.4} .sp{display:grid;gap:0 1rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))} .sp label{display:flex;gap:.6rem;padding:.45rem 0;border-bottom:1px solid var(--line);cursor:pointer} .sp small{display:block;line-height:1.3} h3 small{font:400 .9rem var(--sans)}
    .who{display:flex;flex-wrap:wrap;gap:.7rem} .who .field{flex-basis:220px} .sum{display:flex;flex-wrap:wrap;gap:.35rem 1.1rem;padding:.8rem 1rem;border:1px solid var(--line);border-radius:12px} .sum>b{flex-basis:100%;font:700 1.15rem var(--serif);color:var(--brass)} .nav{display:flex;gap:.6rem;position:sticky;bottom:0;margin:0 -1.1rem -1.1rem;padding:.8rem 1.1rem calc(.8rem + env(safe-area-inset-bottom));background:var(--felt-2);border-top:1px solid var(--line)}`,
})
export class CharWizard {
  readonly cancelled = output<void>(); readonly done = output<{ name: string; portraitId: string | null; detailId: string | null; sheet: Partial<Sheet> }>(); private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly steps = ['Raza', 'Clase', 'Números', 'Talentos', 'Nombre']; readonly step = signal(0); readonly race = signal<Race | null>(null); readonly cls = signal<ClassInfo | null>(null); readonly ch = signal<Choice | null>(null); readonly name = signal(''); readonly portrait = signal<string | null>(null); readonly detail = signal<string | null>(null); readonly busy = signal(false);
  readonly RACES = RACES; readonly CLASSES = CLASSES; readonly AB = ABILITIES; readonly SK = SKILLS; readonly DRAGONS = DRAGONS; readonly ARRAY = [15, 14, 13, 12, 10, 8]; readonly abName = abName; readonly mod = mod; readonly sg = sg; readonly total = total; readonly why = why; readonly pastPicks = pastPicks; readonly spreadFor = spreadFor; readonly spellHead = spellHead;
  /** La que tendrá si no elige otra: su retrato en grande o la lámina de su clase. */
  readonly shown = computed(() => { const p = this.portrait(); return plate(p ?? PC_ICONS.find((i) => i.name === this.cls()?.name)?.id ?? GENERIC); });
  readonly sheet = computed(() => { const c = this.ch(); return c && build(c); });
  readonly magic = computed(() => { const c = this.ch()!; return [{ key: 'cantrips' as const, title: 'Trucos, sin límite de uso', max: c.cls.cantrips ?? 0, list: options(c.cls, 0) }, { key: 'spells' as const, title: 'Conjuros de nivel 1', max: spellPicks(c), list: options(c.cls, 1) }]; });
  readonly missing = computed(() => {
    const c = this.ch(), s = this.step(); if (s === 0) return this.race() ? '' : 'Elige una raza'; if (s === 1) return this.cls() ? '' : 'Elige una clase'; if (!c) return '';
    if (s === 2 && c.free.length < (c.race.free ?? 0)) return 'Elige dos características';
    if (s === 3) { if (c.skills.length < c.cls.pick || c.past.length < pastPicks(c.race)) return 'Faltan habilidades'; if (c.cls.cantrips && (c.cantrips.length < c.cls.cantrips || c.spells.length < spellPicks(c))) return 'Faltan conjuros'; }
    return '';
  });
  readonly ready = computed(() => !this.missing());
  fixed(c: Choice) { return raceSkills(c.race); }
  names(l: string[]) { return l.map((id) => SKILLS.find((k) => k.id === id)!.name).join(' y '); }
  bonus(r: Race) { return r.id === 'human' ? '+1 en todo' : ABILITIES.filter((a) => r.bonus[a.id]).map((a) => `${a.name} +${r.bonus[a.id]}`).join(', ') + (r.free ? ' y dos más' : ''); }
  auto(s: Partial<Sheet>) { return [...(s.traits ?? []).map((t) => ({ lucky: 'Suerte (repite los 1)', savage: 'Ataques salvajes', relentless: 'Aguante incansable' })[t]), s.darkvision && 'visión en la oscuridad'].filter(Boolean).join(', '); }
  pickRace(r: Race) { this.race.set(r); this.renew(); } pickClass(c: ClassInfo) { this.cls.set(c); this.renew(); }
  /** Cambiar de raza o de clase rehace la propuesta; el nombre y el pasado se conservan. */
  private renew() { const r = this.race(), c = this.cls(); if (r && c) this.ch.set({ ...suggest(r, c), background: this.ch()?.background ?? '' }); }
  set(p: Partial<Choice>) { this.ch.update((c) => c && { ...c, ...p }); }
  swap(a: Ability, v: number) { const b = { ...this.ch()!.base }, o = (Object.keys(b) as Ability[]).find((k) => b[k] === v)!; [b[a], b[o]] = [b[o], b[a]]; this.set({ base: b }); this.set({ spells: this.ch()!.spells.slice(0, spellPicks(this.ch()!)) }); }
  /** Con el cupo lleno, la nueva sustituye a la más antigua: así no hay que desmarcar antes. */
  toggle(k: 'skills' | 'past' | 'cantrips' | 'spells' | 'free', v: string, max: number) { const l = this.ch()![k] as string[]; this.set({ [k]: l.includes(v) ? l.filter((x) => x !== v) : [...l, v].slice(-max) }); }
  go(d: number) { this.step.update((s) => s + d); this.el.nativeElement.closest('dialog')?.scrollTo(0, 0); }
  finish() { this.busy.set(true); this.done.emit({ name: this.name().trim(), portraitId: this.portrait(), detailId: this.detail(), sheet: this.sheet()! }); setTimeout(() => this.busy.set(false), 3000); }
}
