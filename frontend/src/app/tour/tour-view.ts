import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { Icon } from '../ui/icon';
import { Tour } from './tour';

interface Box { x: number; y: number; w: number; h: number; }
const find = (s?: string) => (s ? [...document.querySelectorAll(s)].find((e) => e.getClientRects().length) ?? null : null);

/** Oscurece la pantalla salvo el control del que se habla. Solo en los pasos de práctica se puede tocar lo señalado. */
@Component({
  selector: 'tour-view', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush, host: { '(document:keydown.escape)': 'esc($event)' },
  template: `@if (step(); as s) {
    @for (b of walls(); track $index) { <div class="wall" [style.left.px]="b.x" [style.top.px]="b.y" [style.width.px]="b.w" [style.height.px]="b.h"></div> }
    @if (box(); as b) { <div class="hole" [class.try]="s.goal" [style.left.px]="b.x" [style.top.px]="b.y" [style.width.px]="b.w" [style.height.px]="b.h"></div> } @else { <div class="dim"></div> }
    <section #card class="card" role="dialog" aria-labelledby="tour-t" aria-describedby="tour-d" tabindex="-1" [style.left.px]="spot().x" [style.top.px]="spot().y">
      @if (t.i()) { <div class="hd"><span class="small muted num">{{ t.i() }} de {{ t.steps().length - 1 }}</span><button class="btn ghost icon" (click)="t.close()" aria-label="Cerrar el tutorial"><ui-icon name="close"/></button></div> }
      <h2 id="tour-t">{{ s.title }}</h2><p id="tour-d">{{ s.text }}</p>
      @if (s.goal) { <p class="go" role="status" [class.ok]="won()"><ui-icon [name]="won() ? 'check' : 'move'"/>{{ won() ? s.done : 'Pruébalo ahora' }}</p> }
      @if (!t.i()) { <div class="row"><button class="btn primary grow" (click)="t.begin()">Enséñame</button><button class="btn" (click)="t.close()">Ahora no</button></div><button class="btn ghost" (click)="t.close(true)">No ofrecer más tutoriales</button> }
      @else { <div class="row"><button class="btn" [disabled]="t.i() === 1" (click)="go(-1)">Atrás</button><button class="btn primary grow" (click)="go(1)">{{ last() ? 'Terminar' : s.goal && !won() ? 'Saltar' : 'Siguiente' }}</button></div> }</section> }`,
  styles: `:host{position:fixed;inset:0;z-index:60;pointer-events:none} .wall{position:absolute;pointer-events:auto} .hole{position:absolute;border-radius:12px;box-shadow:0 0 0 3px var(--brass),0 0 0 200vmax #0009;pointer-events:auto;transition:left .2s,top .2s,width .2s,height .2s} .hole.try{pointer-events:none;box-shadow:0 0 0 3px var(--brass),0 0 0 200vmax #0006} .dim{position:absolute;inset:0;background:#0009}
    .card{position:absolute;display:grid;gap:.6rem;width:min(340px,calc(100vw - 24px));padding:.9rem 1rem 1rem;border:1px solid var(--brass);border-radius:16px;background:var(--felt-2);box-shadow:0 14px 40px #000b;pointer-events:auto;outline:none} .hd{display:flex;align-items:center;justify-content:space-between;margin:-.5rem -.6rem -.6rem 0} h2{font-size:1.3rem} .row{flex-wrap:nowrap;margin-top:.2rem} .go{display:flex;align-items:center;gap:.5rem;color:var(--brass);font-weight:700} .go.ok{color:var(--leaf)}`,
})
export class TourView {
  readonly t = inject(Tour); private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  readonly step = computed(() => (this.t.id() ? this.t.steps()[this.t.i()] ?? null : null)); readonly last = computed(() => this.t.i() === this.t.steps().length - 1);
  readonly box = signal<Box | null>(null); readonly spot = signal({ x: -999, y: 0 }); readonly won = signal(false);
  private start: unknown; private missing = 0; private dir = 1; private next: any; private back: Element | null = null;
  /** Las cuatro franjas que rodean el hueco. Sin hueco, toda la pantalla. */
  readonly walls = computed<Box[]>(() => { const b = this.box(), M = 9999; return b ? [{ x: 0, y: 0, w: M, h: Math.max(0, b.y) }, { x: 0, y: b.y + b.h, w: M, h: M }, { x: 0, y: b.y, w: Math.max(0, b.x), h: b.h }, { x: b.x + b.w, y: b.y, w: M, h: b.h }] : [{ x: 0, y: 0, w: M, h: M }]; });
  constructor() {
    effect((clean) => {
      const s = this.step(); if (!s) { untracked(() => { if (this.back?.isConnected) (this.back as HTMLElement).focus?.(); this.back = null; }); return; }
      untracked(() => {
        this.back ??= document.activeElement; this.won.set(false); this.missing = 0; clearTimeout(this.next);
        const tab = find(s.tab) as HTMLElement | null; if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();
        this.start = undefined; let first = true;
        const tick = () => { this.measure(); const el = find(s.at); if (first && (el || !s.at)) { first = false; el?.scrollIntoView({ block: 'nearest' }); this.start = s.goal?.(el); this.card()?.nativeElement.focus({ preventScroll: true }); } else if (s.goal && !first && !this.won() && s.goal(el) !== this.start) { this.won.set(true); const i = this.t.i(); this.next = setTimeout(() => { if (this.t.i() === i && this.step()) this.go(1); }, 2600); } };
        const timer = setInterval(tick, 120); setTimeout(tick); clean(() => { clearInterval(timer); clearTimeout(this.next); });
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.next));
  }
  go(d: number) { this.dir = d; const i = this.t.i() + d; if (i >= this.t.steps().length) this.t.close(); else if (i >= 1) this.t.i.set(i); }
  esc(e: Event) { if (this.step()) { e.preventDefault(); this.t.close(); } }
  /** Sigue al control mientras se abren paneles o se mueve la ficha, y busca un sitio para la tarjeta que no lo tape. */
  private measure() {
    const s = this.step(), c = this.card()?.nativeElement; if (!s || !c) return;
    const el = find(s.at), W = innerWidth, H = innerHeight, w = c.offsetWidth, h = c.offsetHeight, g = 14, m = 12;
    if (s.at && !el) { if (++this.missing > 12) this.go(this.t.i() === 1 ? 1 : this.dir); return; } // ya no está: al siguiente
    this.missing = 0; const r = el?.getBoundingClientRect(), p = 6;
    const x0 = r ? Math.max(3, r.left - p) : 0, y0 = r ? Math.max(3, r.top - p) : 0, b = r ? { x: x0, y: y0, w: Math.min(W - 3, r.right + p) - x0, h: Math.min(H - 3, r.bottom + p) - y0 } : null;
    const clamp = (v: number, hi: number) => Math.max(m, Math.min(v, hi)), cx = b ? clamp(b.x + b.w / 2 - w / 2, W - w - m) : 0, cy = b ? clamp(b.y + b.h / 2 - h / 2, H - h - m) : 0;
    const at = !b ? { x: (W - w) / 2, y: (H - h) / 2 } : b.y + b.h + g + h <= H - m ? { x: cx, y: b.y + b.h + g } : b.y - g - h >= m ? { x: cx, y: b.y - g - h } : b.x - g - w >= m ? { x: b.x - g - w, y: cy } : b.x + b.w + g + w <= W - m ? { x: b.x + b.w + g, y: cy } : { x: cx, y: Math.max(m, b.y + b.h - h - g) };
    const same = (a: object | null, z: object | null) => JSON.stringify(a) === JSON.stringify(z); if (!same(b, this.box())) this.box.set(b); if (!same(at, this.spot())) this.spot.set(at);
  }
}
