import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Duel } from '../mesa/duel';
import { Mesa } from '../mesa/store';
import type { DiceScene } from './dice3d';
import { abName } from '../sheet/model';
import { added, diceColor, Die, Roll, stateOf } from './model';
import { knock, strike } from './sound';
import { Dice } from './store';

/** Ritmo de un ataque, en ms. Con los dados acelerados, el más largo no llega a cinco segundos. */
const PACE = .75, SAID = 700, MISS = 1100, LOST = 1100, FLAT = 600;
type Step = 'roll' | 'ask' | 'said' | 'hurt' | 'lost' | 'save' | 'judge' | 'held';
interface Now { r: Roll; i: number; at: Step; /** Lo que se cuenta en este paso, si no es la tirada de ataque. */ what?: string; lost?: number; state?: string; end?: boolean; all?: boolean; }

/** Combate fácil: cuenta cada ataque por pasos (dado, si acierta, daño, salvación y lo que añada). El servidor ya lo ha resuelto entero; hasta que toca, la mesa sigue enseñando la vida de antes. Un toque lo salta. */
@Component({
  selector: 'strike-stage', imports: [Duel], changeDetection: ChangeDetectionStrategy.OnPush, host: { '[class.on]': '!!now()', '(click)': 'skip()', '(document:keydown.escape)': 'skip()' },
  template: `@if (now() && small()) { <turn-duel class="full"/> }<canvas #cv aria-hidden="true"></canvas>
    @if (now(); as n) { @let h = hit()!; <div class="say" role="status" aria-label="Ataque" [attr.data-at]="n.at"><p class="a"><b>{{ n.r.name }}</b> · {{ h.a }} → <b>{{ n.all && n.r.hits!.length > 1 ? n.r.hits!.length + ' objetivos' : h.who || 'alguien que no ves' }}</b>@if (n.r.hits!.length > 1 && !n.all) { <span class="num"> · {{ n.i + 1 }} de {{ n.r.hits!.length }}</span> }</p>
      @if (flat().length) { <p class="fd">@for (d of flat(); track $index) { <i class="num" [class.drop]="d.drop">{{ d.v }}</i> }</p> }
      @switch (n.at) { @case ('roll') { <p class="v">…</p> }
        @case ('ask') { @if (m.isDM()) { <p class="v q">¿<span class="num">{{ h.total }}</span> acierta?</p><div class="yn"><button class="btn primary" (click)="$event.stopPropagation(); answer(true)">Acierta</button><button class="btn" (click)="$event.stopPropagation(); answer(false)">Falla</button></div> } @else { <p class="v q"><span class="num">{{ h.total }}</span> · Lo decide el DM</p> } }
        @case ('lost') { <p class="v pop bad">@if (n.lost) { <span class="num">{{ n.lost }}</span>&ngsp;<small>de daño{{ n.what ?? '' }}{{ n.end && (h.up || h.took?.spent) ? ' · aguanta con 1' : '' }}</small> }@if (n.state) { <span class="st">{{ n.state }}</span> }</p> }
        @case ('save') { <p class="v q">Salvación de {{ abName(h.save!.ab) }}…</p> }
        @case ('judge') { @if (m.isDM()) { <p class="v q">¿Se salva? <small>{{ abName(h.save!.ab) }} CD {{ h.save!.dc }}</small></p><div class="yn"><button class="btn" (click)="$event.stopPropagation(); resist(true)">Se salva</button><button class="btn primary" (click)="$event.stopPropagation(); resist(false)">No se salva</button></div> } @else { <p class="v q">Salvación de {{ abName(h.save!.ab) }} · Lo decide el DM</p> } }
        @case ('held') { <p class="v" [class]="h.save!.ok ? 'saved' : 'miss'"><span>{{ h.save!.ok ? '¡Se salva!' : 'No se salva' }}</span>@if (h.save!.total !== undefined) { <small class="num">{{ h.save!.total }}</small> }</p> }
        @default { @if (n.what) { <p class="v q">{{ n.what }}</p> } @else { <p class="v" [class]="how()"><span>{{ WORDS[how()] }}</span> <small class="num">{{ h.total }}</small></p> } } }
      <small class="skip">Toca para saltar</small></div> }`,
  styles: `:host{position:absolute;inset:0;z-index:4;visibility:hidden;pointer-events:none} :host(.on){visibility:visible;pointer-events:auto;cursor:pointer;background:radial-gradient(55% 60% at 50% 48%,#000b,#0000)} canvas{position:absolute;inset:0;width:100%;height:100%} turn-duel{position:absolute;inset:1rem .8rem auto}
    .say{position:absolute;left:50%;bottom:1.4rem;transform:translateX(-50%);width:min(520px,calc(100% - 1.6rem));padding:.6rem 1rem .5rem;border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--felt-2) 94%,transparent);box-shadow:0 10px 30px #000a;text-align:center} .a{overflow-wrap:anywhere;color:var(--muted)} .a b{color:var(--paper)} .v{min-height:3.4rem;font:700 2.7rem/3.4rem var(--serif);color:var(--muted)} .v small{margin-left:.3rem;font:500 1.2rem var(--sans);color:var(--muted)} .q{font-size:1.7rem;color:var(--paper)} .bad{color:var(--wine)} .yn{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;padding-bottom:.3rem} .skip{color:var(--muted);font-size:.85rem}
    .hit,.crit{color:var(--leaf);animation:pop .3s cubic-bezier(.2,1.6,.4,1)} .crit{color:var(--brass);text-shadow:0 0 22px var(--brass);animation-duration:.5s} .miss,.fumble{color:var(--wine);animation:drop .45s} .unknown{font-size:1.7rem} .saved{color:var(--sky);animation:pop .3s} .st{margin-left:.5rem;padding:.1rem .8rem;border-radius:99px;background:#5b3f91;color:#fff;font:700 1.4rem var(--sans);vertical-align:.4rem} .pop{animation:pop .3s} .fd{display:flex;flex-wrap:wrap;justify-content:center;gap:.3rem;padding:.3rem 0} .fd i{min-width:2.4rem;padding:.1rem .4rem;border:1px solid var(--brass);border-radius:9px;font:700 1.4rem var(--serif)} .fd .drop{opacity:.45;text-decoration:line-through} @keyframes pop{from{scale:2.1;opacity:0}} @keyframes drop{from{translate:0 -26px;rotate:-5deg;opacity:0}60%{translate:0 5px;rotate:2deg}}
    @media(max-width:999px){:host(.on){position:fixed;z-index:30;background:color-mix(in srgb,var(--felt) 93%,transparent)} .say{bottom:calc(1.4rem + env(safe-area-inset-bottom))}} @media(max-width:999px) and (orientation:portrait){canvas{top:36%;height:64%}} @media(prefers-reduced-motion:reduce){.v{animation:none!important}}`,
})
export class StrikeStage {
  readonly m = inject(Mesa); private readonly dice = inject(Dice); private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  readonly WORDS = { hit: '¡Acierta!', crit: '¡Crítico!', miss: 'Falla', fumble: 'Pifia', unknown: 'Lo decide el DM' };
  readonly abName = abName; readonly now = signal<Now | null>(null); readonly flat = signal<Die[]>([]); readonly small = signal(false);
  readonly hit = computed(() => { const n = this.now(); return n && this.dice.latest(n.r).hits![n.i]; });
  readonly how = computed(() => { const h = this.hit(); return h?.crit ? 'crit' : h?.nat === 'min' ? 'fumble' : h?.hit ? 'hit' : h?.hit === false ? 'miss' : 'unknown'; });
  private queue = Promise.resolve(); private era = 0; private scene?: DiceScene | null; private stop = (_quiet = false) => {}; private decided = () => {};
  constructor() {
    this.dice.tell = (r) => { if (document.hidden) return Promise.resolve(); for (const h of r.hits!) if (h.tid) this.m.veil(h.tid); const era = this.era; return (this.queue = this.queue.then(() => this.play(r, era)).catch(() => {})); };
    this.m.listen('rolled', ({ roll }) => { if (roll.id !== this.now()?.r.id) return; if (roll.undone) this.stop(true); else this.decided(); });
    const reset = () => { this.era++; this.stop(true); }; this.m.listen('state', reset); inject(DestroyRef).onDestroy(() => { reset(); this.scene?.dispose(); this.scene = null; });
  }
  skip() { this.stop(); }
  answer(yes: boolean) { const n = this.now()!; this.dice.damage([{ roll: n.r.id, i: n.i }], yes ? {} : { skip: true }); }
  resist(save: boolean) { const n = this.now()!; this.dice.damage([{ roll: n.r.id, i: n.i }], { save }); }
  private async play(r: Roll, era: number) {
    let over = false, quiet = false, i = 0; const n = r.hits!.length, hit = () => this.dice.latest(r).hits![i], stopped = new Promise<void>((ok) => (this.stop = (q = false) => { over = true; quiet ||= q; ok(); }));
    const wait = (ms: number) => Promise.race([new Promise<void>((ok) => setTimeout(ok, ms)), stopped]), at = (k: Step, o: Partial<Now> = {}) => this.now.set({ r, i, at: k, ...o }), until = (done: () => boolean) => Promise.race([stopped, new Promise<void>((ok) => (this.decided = () => { if (done()) ok(); }))]), loud = (k: 'hit' | 'miss') => { if (!this.dice.muted()) strike(k); }, pair = (o = {}) => this.m.act.set({ from: r.from ?? null, to: hit().tid ?? null, ...o });
    if (era !== this.era || this.dice.latest(r).undone) over = quiet = true; else this.small.set(innerWidth < 1000);
    for (; i < n && !over; i++) {
      const area = !!hit().area; pair();
      // El daño de un área se tira una vez; luego se cuenta la salvación de cada uno
      if (area && !i && hit().more?.dmg) { at('hurt', { what: 'Daño…', all: true }); await this.cast(hit().more!.dmg!.dice, r, wait); if (over) break; at('hurt', { what: `${hit().more!.dmg!.total} de daño`, all: true }); await wait(SAID); if (over) break; }
      if (!area) {
        at('roll'); await this.cast(hit().dice, r, wait); if (over) break;
        if (hit().hit === null) { at('ask'); await until(() => hit().hit !== null); if (over) break; }
        const h = hit(), hurts = !!h.hit && !!h.dmg, goes = !!h.hit && !!h.more; at('said'); if (!hurts && !goes && h.hit !== null) pair({ fx: 'miss' }); const how = this.how(); if (how !== 'unknown' && !this.dice.muted()) strike(how);
        await wait(hurts || goes ? SAID : MISS); if (over) break;
        if (hurts) {
          at('hurt'); await this.cast(h.dmg!.dice, r, wait); if (over) break; const { total } = h.dmg!;
          at('lost', { lost: total, end: !goes }); pair({ fx: 'lost', lost: total }); loud('hit'); if (h.tid) { if (goes) this.m.wound(h.tid, total); else this.m.unveil(h.tid, total); } await wait(LOST);
        } else if (!goes && h.tid) this.m.unveil(h.tid);
        if (!goes) continue; if (over) break;
      }
      if (hit().save) {
        pair(); const { dice } = hit().save!; if (dice) { at('save'); await this.cast(dice, r, wait); if (over) break; }
        if (hit().save!.ok === null) { at('judge'); await until(() => hit().save!.ok !== null); if (over) break; }
        const { ok } = hit().save!; at('held'); if (ok) { pair({ fx: 'miss' }); loud('miss'); } await wait(SAID); if (over) break;
      }
      const h = hit(), lost = added(h), state = stateOf(h);
      if (!area && lost) { at('hurt', { what: 'Daño añadido…' }); await this.cast(h.more!.dmg!.dice, r, wait); if (over) break; }
      if (h.tid) this.m.unveil(h.tid, lost, state); if (!lost && !state) continue;
      at('lost', { lost, state, end: true, ...(h.save?.ok ? { what: ', la mitad' } : {}) }); pair({ fx: 'lost', lost, state }); loud('hit'); await wait(LOST);
    }
    for (; i < n; i++) { const { tid } = hit(); if (tid) this.m.unveil(tid); }
    this.now.set(null); this.m.act.set(null); this.flat.set([]); this.scene?.clear(); if (!quiet && over) this.dice.again(this.dice.latest(r));
  }
  private async cast(dice: Die[], r: Roll, wait: (ms: number) => Promise<void>) {
    this.flat.set([]); if (!dice.length) return; // daño fijo
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches && this.scene !== null) {
      // Sin WebGL o sin poder cargar la animación, los números salen igual.
      try { const { DiceScene } = await import('./dice3d'); await new Promise((ok) => setTimeout(ok)); if (!this.now()) return; this.scene ??= new DiceScene(this.cv().nativeElement); return await wait(this.scene.roll(dice, diceColor(r), (f) => { if (!this.dice.muted()) knock(f); }, PACE)); } catch { this.scene = null; }
    }
    this.flat.set(dice); await wait(FLAT);
  }
}
