import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Mesa } from '../mesa/store';
import type { DiceScene } from './dice3d';
import { diceColor } from './model';
import { center, sectors } from './sector';
import { knock } from './sound';
import { Dice } from './store';

interface Throw { id: string; name: string; v: number; mod: number; total: number; luck?: boolean; by?: string; }
const FOOT = 66, SHOW = 2300;

/** Combate fácil: la iniciativa de todos a la vez, cada dado en su sector. La barra de turnos espera a que acabe. Un toque la salta. */
@Component({
  selector: 'initiative-stage', changeDetection: ChangeDetectionStrategy.OnPush, host: { '(document:keydown.escape)': 'close()' },
  template: `@if (list().length) { <div class="ov" [class.done]="done()" (click)="close()" role="status" aria-label="Iniciativa de todos"><h2>Iniciativa</h2>
      <div class="cells"><canvas #cv aria-hidden="true"></canvas>@for (x of list(); track x.id) { <div class="c" [class.hid]="hidden(x.id)" [attr.data-init]="x.name" [style.width.%]="100 / g().cols" [style.height.%]="100 / g().rows">
        @if (flat()) { <svg viewBox="0 0 40 40" aria-hidden="true" [style.color]="'hsl(' + color(x).hue + ' ' + color(x).sat + '% 42%)'"><polygon points="20,2 36,11 36,29 20,38 4,29 4,11"/><text x="20" y="25">{{ x.v }}</text></svg> }
        <p class="t"><b class="num">{{ x.total }}</b>@if (x.mod) { <small class="num">{{ x.v }} {{ x.mod < 0 ? '−' : '+' }} {{ x.mod < 0 ? -x.mod : x.mod }}</small> }</p><span class="ell">{{ x.name }}</span></div> }</div>
      @if (more()) { <p class="more">Y {{ more() }} más, directos a la barra de turnos.</p> }</div> }`,
  styles: `:host{position:absolute} .ov{position:fixed;inset:0;z-index:30;background:color-mix(in srgb,var(--felt) 90%,transparent);animation:in .2s;cursor:pointer} h2{position:absolute;inset:12px 0 auto;text-align:center;font-size:1.7rem} .cells{position:absolute;inset:60px 12px 34px;display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-start} canvas{position:absolute;inset:0;width:100%;height:100%} .more{position:absolute;inset:auto 0 8px;text-align:center;color:var(--muted)}
    .c{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:0;padding:0 .3rem} .c span{max-width:100%;height:24px;font:700 1.1rem/24px var(--serif)} .c.hid span{opacity:.6;text-decoration:underline dashed} .t{display:flex;align-items:baseline;gap:.4rem;height:38px;opacity:0} .t b{font:700 2rem/38px var(--serif);color:var(--brass)} .t small{color:var(--muted);font-size:.95rem} .done .t{opacity:1;animation:pop .3s} svg{flex:1;min-height:0;width:56%;max-width:120px;padding-bottom:4px} polygon{fill:currentColor;stroke:var(--brass);stroke-width:1} text{fill:#fff8e6;font:700 14px var(--serif);text-anchor:middle} @keyframes in{from{opacity:0}} @keyframes pop{from{scale:.4;opacity:0}}`,
})
export class InitiativeStage {
  private readonly m = inject(Mesa); private readonly dice = inject(Dice); private readonly cv = viewChild<ElementRef<HTMLCanvasElement>>('cv');
  readonly list = signal<Throw[]>([]); readonly more = signal(0); readonly done = signal(false); readonly flat = signal(false); private readonly box = signal({ w: 1, h: 1 });
  readonly g = computed(() => sectors(this.list().length, this.box().w, this.box().h, FOOT)); private n = 0; private scene?: DiceScene; private timer: any;
  constructor() { this.m.listen('initiative', (x) => this.show(x.dice)); this.m.listen('state', () => this.close()); inject(DestroyRef).onDestroy(() => this.close()); }
  color(x: Throw) { return diceColor({ by: x.by ?? '', dm: !x.by }); }
  hidden(id: string) { return this.m.scene()?.tokens.find((t) => t.id === id)?.hidden; }
  private async show(all: Throw[]) {
    this.close(); if (!all.length) return; const me = ++this.n, max = innerWidth < 1000 ? 12 : 20, l = [...all].sort((a, b) => Number(!!b.by) - Number(!!a.by)).slice(0, max), w = innerWidth - 24, h = innerHeight - 94;
    this.m.hold.set(this.m.scene()?.combat ?? null); this.done.set(false); this.more.set(all.length - l.length); this.box.set({ w, h }); this.flat.set(matchMedia('(prefers-reduced-motion:reduce)').matches || document.hidden); this.list.set(l);
    if (!this.flat()) {
      // Sin WebGL o sin poder cargar la animación, los números salen igual.
      try { const { DiceScene } = await import('./dice3d'); await new Promise((ok) => setTimeout(ok)); const cv = this.cv()?.nativeElement; if (me !== this.n || !cv) return; this.scene = new DiceScene(cv); const g = this.g();
        await new Promise((ok) => setTimeout(ok, this.scene!.apart(l.map((x, i) => ({ v: x.v, ...this.color(x), ...center(i, l.length, g, w, h, FOOT) })), { a: w / g.cols, b: h / g.rows - FOOT, size: g.size }, (f) => { if (!this.dice.muted()) knock(f); }))); } catch { this.flat.set(true); }
    }
    if (me !== this.n) return; this.done.set(true); this.timer = setTimeout(() => this.close(), SHOW);
  }
  /** Al cerrarse, la barra de turnos ya puede ordenarse. */
  close() { this.n++; clearTimeout(this.timer); this.scene?.dispose(); this.scene = undefined; this.list.set([]); this.m.hold.set(null); }
}
