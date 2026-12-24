import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Icon } from '../ui/icon';
import type { DiceScene } from './dice3d';
import { diceColor, Roll } from './model';
import { RollLine } from './roll-line';
import { knock } from './sound';
import { Dice } from './store';

/** Capa sobre el tablero: los dados rodando y el resultado en grande. No bloquea el mapa. */
@Component({
  selector: 'dice-stage', imports: [Icon, RollLine], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #cv [class.on]="rolling()" aria-hidden="true"></canvas>
    <div class="res" aria-live="polite">@for (r of shown(); track r.id) { <div class="r" [class.max]="r.nat === 'max'" [class.min]="r.nat === 'min'"><div class="grow"><b class="ell">{{ r.name }}@if (r.label) { <span> · {{ r.label }}</span> }</b><roll-line [r]="r"/>@if (r.nat) { <strong>{{ r.nat === 'max' ? '¡20 natural!' : 'Pifia: 1 natural' }}</strong> }</div>@if (r.secret) { <ui-icon name="eyeoff"/> }<span class="t num">{{ r.total }}</span></div> }</div>`,
  styles: `:host{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:4} canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .5s} canvas.on{opacity:1;transition:none} .res{position:absolute;left:50%;bottom:calc(.8rem + var(--lift,0rem));transform:translateX(-50%);display:grid;gap:.4rem;width:min(420px,calc(100% - 1.4rem))}
    .r{display:flex;align-items:center;gap:.8rem;padding:.55rem 1rem;border-radius:14px;background:color-mix(in srgb,var(--felt-2) 95%,transparent);border:1px solid var(--line);box-shadow:0 8px 24px #000a;animation:in .22s ease-out} .r b{display:block} .r b span{font-weight:400;color:var(--muted)} .t{font:700 2.6rem/1 var(--serif);color:var(--brass)} .max{border-color:var(--leaf)} .max .t,.max strong{color:var(--leaf)} .min{border-color:var(--wine)} .min .t,.min strong{color:var(--wine)} @media(max-width:999px){.r:not(:last-child){display:none}} @keyframes in{from{transform:translateY(14px);opacity:0}}`,
})
export class DiceStage {
  private readonly dice = inject(Dice); private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  readonly rolling = signal(false); readonly shown = signal<Roll[]>([]);
  private scene?: DiceScene | null; private n = 0; private dead = false;
  constructor() { this.dice.show = (r) => this.show(r); inject(DestroyRef).onDestroy(() => { this.dead = true; this.scene?.dispose(); }); }
  private async show(r: Roll) {
    const me = ++this.n;
    if (r.dice.length && !matchMedia('(prefers-reduced-motion:reduce)').matches && !document.hidden) {
      // Sin WebGL o sin poder cargar la animación, el resultado sale igual.
      if (this.scene === undefined) { try { const { DiceScene } = await import('./dice3d'); this.scene = this.dead ? null : new DiceScene(this.cv().nativeElement); } catch { this.scene = null; } }
      if (this.scene && me === this.n && !this.dead) { this.rolling.set(true); const ms = this.scene.roll(r.dice, diceColor(r), (f) => { if (!this.dice.muted()) knock(f); }); await new Promise((ok) => setTimeout(ok, ms)); }
    }
    this.shown.update((l) => [...l.slice(-1), r]);
    setTimeout(() => { if (me === this.n) this.rolling.set(false); }, 3200); setTimeout(() => this.shown.update((l) => l.filter((x) => x !== r)), 7000);
  }
}
