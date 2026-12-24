import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Icon } from '../ui/icon';
import { Area, origin, reached, Shape, SHAPES, stretch } from './area';
import type { Pen } from './board';
import { Mesa } from './store';

type P = { x: number; y: number };
/** Medir y marcar áreas: la regla es de cada uno; las plantillas las ve toda la mesa y se quedan hasta que se quitan. */
@Component({
  selector: 'area-tools', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="seg" role="radiogroup" aria-label="Medir o marcar"><button role="radio" [attr.aria-checked]="shape() === 'rule'" (click)="shape.set('rule')"><ui-icon name="ruler"/>Regla</button>@for (s of shapes; track s.id) { <button role="radio" [attr.aria-checked]="shape() === s.id" (click)="pick(s.id)"><ui-icon [name]="s.id"/>{{ s.label }}</button> }</div>
    @if (mine(); as a) { <div class="row"><button class="btn icon" (click)="resize(-1)" [disabled]="a.n <= 1" aria-label="Más pequeña"><ui-icon name="minus"/></button><b class="num sz">{{ size(a) }}</b><button class="btn icon" (click)="resize(1)" [disabled]="a.n >= 60" aria-label="Más grande"><ui-icon name="plus"/></button><span class="in" role="status">{{ hit() }}</span><button class="btn" (click)="m.clearArea()">Quitar</button></div> }
    @else { <p class="small muted">{{ hint() }}</p> }
    @if (m.isDM() && others()) { <button class="btn ghost" (click)="m.clearArea(true)">Quitar las de todos</button> }`,
  styles: `:host{position:absolute;left:50%;bottom:.7rem;transform:translateX(-50%);z-index:5;display:grid;gap:.45rem;justify-items:center;width:max-content;max-width:calc(100% - 1.2rem);padding:.55rem;border:1px solid var(--brass);border-radius:14px;background:color-mix(in srgb,var(--felt-2) 96%,transparent);box-shadow:0 10px 30px #000a} .seg{display:flex;max-width:100%;border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{display:grid;justify-items:center;gap:.05rem;min-height:48px;min-width:0;padding:.25rem .8rem;border:0;background:none;color:var(--muted);font:500 .92rem var(--sans);cursor:pointer} .seg button[aria-checked=true]{background:var(--felt-3);color:var(--brass)} .row{flex-wrap:nowrap;max-width:100%} .sz{min-width:4.2rem;text-align:center;font-size:1.1rem} .in{min-width:0;max-width:260px;font-size:.95rem;line-height:1.2} p{text-align:center} @media(max-width:600px){.seg button{padding:.25rem .55rem}}`,
})
export class AreaTools {
  readonly m = inject(Mesa); readonly shapes = SHAPES; readonly shape = signal<'rule' | Shape>('rule');
  readonly mine = computed(() => (this.shape() === 'rule' ? null : this.m.areas().find((a) => a.by === this.m.myId()) ?? null));
  readonly others = computed(() => this.m.areas().some((a) => a.by !== this.m.myId()));
  readonly hint = computed(() => SHAPES.find((s) => s.id === this.shape())?.hint ?? 'Arrastra de un punto a otro para medir.');
  readonly hit = computed(() => { const a = this.mine(), s = this.m.scene(); if (!a || !s) return ''; const l = s.tokens.filter((t) => reached(a, s.grid, t)).map((t) => t.name); return !l.length ? 'Nadie dentro' : l.length < 4 ? `Dentro: ${l.join(', ')}` : `Dentro: ${l.length} fichas`; });
  size(a: Area) { return `${(a.n * this.m.scene()!.grid.unit).toLocaleString('es', { maximumFractionDigits: 1 })} m`; }
  resize(d: number) { const a = this.mine(); if (a) this.m.putArea({ ...a, n: Math.min(60, Math.max(1, Math.round(a.n) + d)) }); }
  /** Cambiar de forma con una plantilla puesta la convierte, sin volver a dibujarla. */
  pick(s: Shape) { const a = this.m.areas().find((x) => x.by === this.m.myId()); this.shape.set(s); if (a && a.shape !== s) this.m.putArea({ ...a, shape: s, ...origin(this.m.scene()!.grid, s, a) }); }
  private from: P | null = null; private last = { a: 0, n: 3 };
  private readonly draw: Pen = {
    preview: signal(null),
    down: (p) => { const s = this.shape(); if (s === 'rule') return; this.from = origin(this.m.scene()!.grid, s, p); const a = this.mine(); if (a) this.last = { a: a.a, n: a.n }; this.put(this.last, false); },
    move: (p) => { const s = this.shape(), g = this.m.scene()!.grid; if (!this.from || s === 'rule' || Math.hypot(p.x - this.from.x, p.y - this.from.y) < g.size * 0.75) return; this.put((this.last = stretch(g, s, this.from, p)), false); },
    up: () => { if (this.from) this.put(this.last, true); this.from = null; }, cancel: () => this.draw.up(),
  };
  readonly pen = computed(() => (this.shape() === 'rule' ? null : this.draw));
  private put(v: { a: number; n: number }, done: boolean) { this.m.putArea({ shape: this.shape() as Shape, ...this.from!, ...v }, done); }
}
