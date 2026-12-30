import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, Signal, signal, untracked, viewChild } from '@angular/core';
import type { Point } from './store';
import { drawDesign } from './design-draw';
import { Memory, paintGlow, paintSeen, sightOf } from './sight';
import { Area, areaColor, areaPath, areaSpot, reached } from './area';
import type { FogTool } from './fog-tools';
import { gauges } from './gauges';
import { arrow, cells, far, FogOp, gridPattern, KINDS, Scene, snap, Token } from './model';

type P = { x: number; y: number };
/** Herramienta de dibujo activa. Recibe puntos del mapa en píxeles; `preview` es un trazo en casillas. */
export interface Pen { preview: Signal<{ d: string; tint: string; ox: number; oy: number; cell: number } | null>; down(p: P): void; move(p: P): void; up(): void; cancel(): void; }

/** Tablero: imagen, cuadrícula y fichas. Arrastrar mueve la ficha o el mapa; rueda o pellizco, zoom. */
@Component({
  selector: 'mesa-board', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (scene(); as s) {<svg class="map" aria-hidden="true"><g [attr.transform]="'translate(' + v().x + ' ' + v().y + ') scale(' + v().k + ')'">
      <rect [attr.width]="s.width" [attr.height]="s.height" [attr.fill]="s.design ? '#1f1a16' : '#2a4a41'"/>
      @if (s.mapId) { <image [attr.href]="'/api/media/' + s.mapId" [attr.width]="s.width" [attr.height]="s.height" preserveAspectRatio="none"/> }</g></svg>
    @if (s.design; as d) { <canvas #art class="art" [style.transform]="'translate(' + (v().x + d.ox * v().k) + 'px,' + (v().y + d.oy * v().k) + 'px) scale(' + v().k * d.cell / artUnit() + ')'" aria-hidden="true"></canvas> }
    <svg class="map" aria-hidden="true"><defs>
      @if (pat(); as p) { <pattern id="grid" patternUnits="userSpaceOnUse" [attr.x]="s.grid.ox" [attr.y]="s.grid.oy" [attr.width]="p.w" [attr.height]="p.h"><path [attr.d]="p.d" fill="none" [attr.stroke]="s.grid.color" [attr.stroke-width]="gridStroke()"/></pattern> }</defs>
    <g [attr.transform]="'translate(' + v().x + ' ' + v().y + ') scale(' + v().k + ')'">
      @if (s.grid.type !== 'none') { <rect [attr.width]="s.width" [attr.height]="s.height" fill="url(#grid)" [attr.opacity]="s.grid.opacity"/> }
    </g></svg><canvas #fog class="fog" [class.dm]="seeFog()" [class.sh]="!!sight()" aria-hidden="true"></canvas><svg class="top" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)" (pointercancel)="cancel($event)" (wheel)="wheel($event)" (contextmenu)="$event.preventDefault()" [class.drag]="!!drag()" [class.paint]="!!tool() || !!pen() || measure()" role="application" aria-label="Escenario">
    <defs>
      <clipPath id="round" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath>
    </defs>
    <g [attr.transform]="'translate(' + v().x + ' ' + v().y + ') scale(' + v().k + ')'">
      @if (pen()?.preview(); as p) { <g [attr.transform]="'translate(' + p.ox + ' ' + p.oy + ') scale(' + p.cell + ')'"><path class="pv" [attr.d]="p.d" [attr.stroke]="p.tint"/></g> }
      @if (rule(); as r) { @let c = s.grid.size; <g class="rl"><line [attr.x1]="r.a.x" [attr.y1]="r.a.y" [attr.x2]="r.b.x" [attr.y2]="r.b.y" stroke="#0b1311" [attr.stroke-width]="c * .14" stroke-linecap="round"/><line [attr.x1]="r.a.x" [attr.y1]="r.a.y" [attr.x2]="r.b.x" [attr.y2]="r.b.y" stroke="#dfab48" [attr.stroke-width]="c * .07" stroke-linecap="round"/><circle [attr.cx]="r.a.x" [attr.cy]="r.a.y" [attr.r]="c * .13" fill="#dfab48"/><circle [attr.cx]="r.b.x" [attr.cy]="r.b.y" [attr.r]="c * .13" fill="#dfab48"/></g> }
      @for (a of zones(); track a.by) { <g class="ar" [attr.data-area]="a.shape"><path [attr.d]="a.d" [attr.fill]="a.color" [attr.stroke]="a.color"/></g> }
      @for (a of moves(); track a.id) { @let c = Math.max(s.grid.size * .09, 2.6 / v().k); <g class="rl mv" [attr.data-move]="a.id"><circle [attr.cx]="a.a.x" [attr.cy]="a.a.y" [attr.r]="a.r" fill="#0b131166" stroke="#dfab48" [attr.stroke-width]="c * .4" [attr.stroke-dasharray]="c * 1.2"/><path [attr.d]="a.line" fill="none" stroke="#0b1311" [attr.stroke-width]="c * 1.8" stroke-linecap="round"/><path [attr.d]="a.head" fill="#dfab48" stroke="#0b1311" [attr.stroke-width]="c * .8" paint-order="stroke" stroke-linejoin="round"/><path [attr.d]="a.line" fill="none" stroke="#dfab48" [attr.stroke-width]="c" stroke-linecap="round"/></g> }
      @if (ghost(); as g) { <circle [attr.cx]="g.x" [attr.cy]="g.y" [attr.r]="g.r" fill="#dfab4833" stroke="#dfab48" stroke-dasharray="6 5" stroke-width="2"/> }
      @for (t of shown(); track t.id) {
        <g class="tk" [attr.data-token]="t.id" [style.transform]="'translate(' + t.x + 'px,' + t.y + 'px)'" [class.still]="drag()?.id !== t.id" [class.hid]="t.hidden" [class.mine]="canMove()(t)" [attr.aria-label]="t.name" role="button">
          @let r = t.size * s.grid.size * .46; @let c = s.grid.size; @let q = gauges(t, c, v().k);
          @if (selected() === t.id) { <circle [attr.r]="q.out + c * .07" fill="none" stroke="#dfab48" [attr.stroke-width]="c * .06"/> }
          @if (aimed().includes(t.id)) { <circle class="aim" [attr.r]="q.out + c * .13" fill="none" stroke="#ff6b57" [attr.stroke-width]="Math.max(c * .08, 3 / v().k)" [attr.stroke-dasharray]="(q.out + c * .13) * .9 + ' ' + (q.out + c * .13) * .6708" [attr.stroke-dashoffset]="(q.out + c * .13) * .45"/> }
          @if (caught()[t.id]; as k) { <circle class="hit" [attr.r]="q.out + c * .08" fill="none" [attr.stroke]="k" [attr.stroke-width]="c * .08"/> }
          <circle [attr.r]="r" fill="#1b2d29" [attr.stroke]="kinds[t.kind].color" [attr.stroke-width]="c * .07" [attr.stroke-dasharray]="t.hidden ? c * .12 : null"/>
          @if (t.imageId) { <image [attr.href]="'/api/media/' + t.imageId" [attr.x]="-r" [attr.y]="-r" [attr.width]="r * 2" [attr.height]="r * 2" preserveAspectRatio="xMidYMid slice" clip-path="url(#round)"/> }
          @else { <text class="ini" [attr.font-size]="r * .9" [attr.y]="r * .32" [attr.fill]="kinds[t.kind].color">{{ initials(t.name) }}</text> }
          @if (q.ring) { <circle [attr.r]="r - c * .075" fill="none" [attr.stroke]="kinds[t.kind].color" [attr.stroke-width]="c * .05" [attr.stroke-dasharray]="t.hidden ? c * .12 : null"/> }
          @if (q.ring; as b) { <g class="ct" [class.sec]="b.secret"><title>{{ b.label }}: {{ b.text }}</title><circle [attr.r]="b.r" fill="none" stroke="#0b1311" [attr.stroke-width]="b.w * 1.35"/><path [attr.d]="b.d" fill="none" [attr.stroke]="b.color" [attr.stroke-width]="b.w" [attr.stroke-dasharray]="b.secret ? b.w * .9 + ' ' + b.w * .35 : null"/>
            @if (b.num; as n) { <rect [attr.x]="-n.w / 2" [attr.y]="n.y - n.size * .55" [attr.width]="n.w" [attr.height]="n.size * 1.1" [attr.rx]="n.size * .55" fill="#0b1311" opacity=".88"/><text class="bt" [attr.font-size]="n.size" [attr.y]="n.y + n.size * .34">{{ n.text }}</text> }</g> }
          @for (k of t.conditions; track k) { <g [attr.transform]="'translate(' + (-r + c * .1 + $index * c * .24) + ' ' + r * .8 + ')'"><title>{{ k }}</title><circle [attr.r]="c * .115" fill="#5b3f91" stroke="#fff" [attr.stroke-width]="c * .015"/><text class="bt" [attr.font-size]="c * .12" [attr.y]="c * .042">{{ k.slice(0, 2) }}</text></g> }
          @for (b of q.dots; track $index) { <g class="ct" [class.sec]="b.secret" [attr.transform]="'translate(' + b.x + ' ' + b.y + ')'"><title>{{ b.label }}: {{ b.text }}</title><circle [attr.r]="b.r * 1.32" fill="#0b1311"/><path [attr.d]="b.d" fill="none" [attr.stroke]="b.color" [attr.stroke-width]="b.w" [attr.stroke-dasharray]="b.secret ? b.w * .9 + ' ' + b.w * .35 : null"/>@if (b.num; as n) { <text class="bt" [attr.font-size]="n.size" [attr.y]="n.y">{{ n.text }}</text> }</g> }
          <text class="nm" [attr.font-size]="c * .2" [attr.stroke-width]="c * .05" [attr.y]="q.out + c * .2">{{ t.name }}</text>
        </g>
      }
      @for (a of zones(); track a.by) { <text class="nm" [attr.x]="a.at.x" [attr.y]="a.at.y" [attr.font-size]="Math.max(s.grid.size * .24, 13 / v().k)" [attr.stroke-width]="Math.max(s.grid.size * .06, 3 / v().k)">{{ a.text }}</text> }
      @for (p of points(); track p.id) { <g class="pt" [attr.transform]="'translate(' + p.x + ' ' + p.y + ')'"><circle [attr.r]="s.grid.size * .9" fill="none" [attr.stroke]="p.dm ? '#dfab48' : '#6fb0d8'" [attr.stroke-width]="s.grid.size * .1"/><circle [attr.r]="s.grid.size * .12" [attr.fill]="p.dm ? '#dfab48' : '#6fb0d8'"/><text class="nm" [attr.font-size]="s.grid.size * .28" [attr.stroke-width]="s.grid.size * .06" [attr.y]="-s.grid.size * .3">{{ p.name }}</text></g> }
    </g></svg>@if (rule(); as r) { <output class="dist" [style.left.px]="r.b.x * v().k + v().x" [style.top.px]="r.b.y * v().k + v().y">{{ r.text }}</output> }
    @for (a of moves(); track a.id) { @let q = tag(a); <output class="dist go" [style.left.px]="q.x" [style.top.px]="q.y">{{ a.text }}</output> }}`,
  styles: `:host{display:block;position:relative;overflow:hidden;background:#0c1112 var(--around,none);min-width:0;min-height:0} svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab} svg.drag{cursor:grabbing}
    svg.paint,svg.paint .tk{cursor:crosshair} .rl{pointer-events:none} .dist{position:absolute;transform:translate(-50%,-190%);padding:.15rem .7rem;border-radius:99px;background:var(--brass);color:var(--brass-ink);font:700 1.05rem var(--sans);white-space:nowrap;pointer-events:none} .dist.go{transform:translate(-50%,-50%);box-shadow:0 3px 12px #000a} .map,canvas{pointer-events:none} .fog{position:absolute;inset:0;width:100%;height:100%} .art{position:absolute;left:0;top:0;max-width:none;transform-origin:0 0} .pv{fill:#dfab4833;stroke-width:3px;vector-effect:non-scaling-stroke;stroke-linejoin:round;pointer-events:none} canvas.dm{opacity:.62} canvas.dm.sh{opacity:.8} .ar{pointer-events:none} .ar path{fill-opacity:.26;stroke-width:3px;vector-effect:non-scaling-stroke;stroke-linejoin:round} .tk{cursor:pointer} .tk.still{transition:transform .14s linear} .pt{pointer-events:none} .pt circle:first-child{animation:pt 1.1s ease-out infinite} @keyframes pt{from{transform:scale(.1)}to{transform:scale(1);opacity:0}} .tk.hid{opacity:.55} .sec{opacity:.8} text{text-anchor:middle;font-family:var(--sans);font-weight:700;pointer-events:none} .ini{font-family:var(--serif)} .bt{fill:#fff} .nm{fill:#fff;stroke:#0b1311;paint-order:stroke;stroke-linejoin:round}`,
})
export class Board {
  readonly scene = input.required<Scene | null>(); readonly selected = input<string | null>(null); /** Objetivos del ataque que se prepara. */ readonly aimed = input<string[]>([]); readonly canMove = input<(t: Token) => boolean>(() => false);
  readonly remote = input<Record<string, P>>({}); readonly points = input<Point[]>([]); readonly pointed = output<P>();
  readonly areas = input<Area[]>([]);
  readonly zones = computed(() => { const g = this.scene()?.grid; return g ? this.areas().map((a) => ({ by: a.by, shape: a.shape, color: areaColor(a), d: areaPath(a, g), at: areaSpot(a, g), text: `${a.name} · ${(a.n * g.unit).toLocaleString('es', { maximumFractionDigits: 1 })} m` })) : []; });
  /** Fichas alcanzadas por alguna plantilla, con su color. Solo cuenta lo que esta persona ya ve. */
  readonly caught = computed(() => { const g = this.scene()?.grid, out: Record<string, string> = {}; if (g && this.areas().length) for (const t of this.shown()) for (const a of this.areas()) if (reached(a, g, t)) out[t.id] = areaColor(a); return out; });
  readonly measure = input(false); private readonly ends = signal<{ a: P; b: P } | null>(null);
  /** Distancia en metros (y casillas), con la regla básica: la diagonal cuenta como una casilla. */
  readonly rule = computed(() => { const e = this.ends(), g = this.scene()?.grid; if (!e || !g || !this.measure()) return null; return { ...e, text: far(g, e.a, e.b) }; });
  /** Fichas que se están arrastrando, por mí o por otro: de dónde salen, dónde caerían y cuántos metros son. */
  readonly moves = computed(() => {
    const s = this.scene(), d = this.drag(), to: Record<string, P> = { ...this.remote(), ...(d ? { [d.id]: d } : {}) }; if (!s) return [];
    return s.tokens.flatMap((t) => { const p = to[t.id], b = p && snap(s.grid, p.x, p.y, t.size); return b && Math.hypot(b.x - t.x, b.y - t.y) > s.grid.size * 0.05 ? [{ id: t.id, a: { x: t.x, y: t.y }, r: t.size * s.grid.size * 0.46, ...arrow(t, b, t.size * s.grid.size * 0.46, s.grid.size), p, text: far(s.grid, t, b) }] : []; });
  });
  /** El rótulo va por encima del dedo; si no hay sitio arriba, a un lado. */
  tag(m: { p: P; r: number }): P { const v = this.v(), { w } = this.box(), x = m.p.x * v.k + v.x, y = m.p.y * v.k + v.y, up = y - m.r * v.k - 46, side = m.r * v.k + 90; return up > 24 ? { x: Math.min(w - 80, Math.max(80, x)), y: up } : { x: x + (x > w / 2 ? -side : side), y: Math.max(24, y) }; }
  private mark(p: P) { const g = this.scene()!.grid; return snap({ ...g, snap: true }, p.x, p.y); }
  readonly tool = input<FogTool | null>(null); readonly seeFog = input(false); readonly drew = output<FogOp>(); readonly draft = signal<FogOp | null>(null); private from: P | null = null;
  readonly ops = computed(() => { const l = this.scene()?.fog.ops ?? [], d = this.draft(); return d ? [...l, d] : l; });
  readonly pen = input<Pen | null>(null); private inking = false; readonly artUnit = signal(1); readonly tapped = output<P>(); readonly picked = output<Token | null>(); readonly moved = output<{ id: string; x: number; y: number }>(); readonly dragging = output<{ id: string; x: number; y: number }>(); /** Arrastre abandonado: la ficha se queda donde estaba. */ readonly undrag = output<string>();
  readonly kinds = KINDS; readonly Math = Math; readonly gauges = gauges;
  readonly v = signal({ x: 0, y: 0, k: 1 }); readonly drag = signal<{ id: string; x: number; y: number } | null>(null);
  readonly pat = computed(() => { const s = this.scene(); return s && s.grid.type !== 'none' ? gridPattern(s.grid) : null; });
  readonly gridStroke = computed(() => Math.max(1, 1.2 / this.v().k));
  readonly shown = computed(() => { const d = this.drag(), rm = this.remote(), l = (this.scene()?.tokens ?? []).map((t) => (rm[t.id] ? { ...t, ...rm[t.id] } : t)); return d ? [...l.filter((t) => t.id !== d.id), ...l.filter((t) => t.id === d.id).map((t) => ({ ...t, x: d.x, y: d.y }))] : l; });
  readonly ghost = computed(() => { const d = this.drag(), s = this.scene(); if (!d || !s || !s.grid.snap || s.grid.type === 'none') return null; const t = s.tokens.find((x) => x.id === d.id); return t ? { ...snap(s.grid, d.x, d.y, t.size), r: t.size * s.grid.size * 0.46 } : null; });
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly box = signal({ w: 0, h: 0 });
  private pts = new Map<number, P>(); private start: P | null = null; private last: P = { x: 0, y: 0 }; private hit: Token | null = null; private off: P = { x: 0, y: 0 }; private far = false; private pinch = 0; private auto = true; private fitted = { w: 0, h: 0 }; private win = ''; private aim: { p: P; until: number } | null = null; private shifted: { from: { x: number; y: number; k: number }; to: object; box: { w: number; h: number } } | null = null; private hold: any;
  private readonly key = computed(() => { const s = this.scene(); return s && this.box().w ? `${s.id}:${s.width}:${s.height}` : ''; });

  constructor() {
    // Un panel que se abre o se cierra no mueve el mapa; al cambiar la ventana (girar el móvil) se reencuadra o se conserva el centro.
    const ro = new ResizeObserver(() => {
      const a = this.box(), b = { w: this.el.clientWidth, h: this.el.clientHeight }, win = `${innerWidth}x${innerHeight}`, panel = win === this.win;
      this.box.set(b); this.win = win;
      if (!a.w) return;
      if (this.aim && performance.now() < this.aim.until) { this.lookAt(this.aim.p); return; } // se pidió centrar mientras el panel aún se abría
      if (this.auto && (!panel || this.pen() || (b.w >= this.fitted.w && b.h >= this.fitted.h))) this.fit(); else if (panel) this.reveal(a, b); else this.v.update((v) => ({ ...v, x: v.x + (b.w - a.w) / 2, y: v.y + (b.h - a.h) / 2 }));
    });
    ro.observe(this.el); inject(DestroyRef).onDestroy(() => ro.disconnect());
    effect(() => this.drawFog());
    effect(() => { const v = this.sight(), s = this.scene(); if (!v?.eyes || !s) return; untracked(() => { this.drawFog(); this.mem?.m.add(v, s.width, s.height); }); });
    effect(() => { const c = this.art()?.nativeElement, d = this.scene()?.design; const over = !!this.scene()?.mapId, dm = this.seeFog(); if (!c || !d) return; cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => { drawDesign(c, d, { over, dm }); this.artUnit.set(c.width / d.cols); }); });
    effect(() => { if (this.key()) untracked(() => this.fit()); });
  }
  initials(n: string) { return n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase(); }
  fit() {
    this.auto = true;
    const s = this.scene(), { w, h } = this.box(); if (!s || !w) return;
    const k = Math.min(w / s.width, h / s.height) * 0.98;
    this.fitted = { w, h }; this.v.set({ k, x: (w - s.width * k) / 2, y: (h - s.height * k) / 2 });
  }
  /** Si al encoger de `a` a `b` el panel tapa la ficha elegida, desplaza el mapa lo justo para que se siga viendo. Al cerrarse lo devuelve a su sitio, salvo que se haya movido a mano. */
  private reveal(a: { w: number; h: number }, b: { w: number; h: number }) {
    const s = this.scene(), t = s?.tokens.find((x) => x.id === this.selected()), v = this.v(), mine = this.shifted?.to === v ? this.shifted : null;
    if (mine && b.w >= mine.box.w && b.h >= mine.box.h) { this.shifted = null; this.v.set(mine.from); return; }
    if (!s || !t) return;
    const x = t.x * v.k + v.x, y = t.y * v.k + v.y, r = (t.size * 0.5 + 0.35) * s.grid.size * v.k + 8; if (x < 0 || y < 0 || x > a.w || y > a.h) return;
    const dx = Math.min(0, b.w - Math.min(r, b.w / 2) - x), dy = Math.min(0, b.h - Math.min(r, b.h / 2) - y); if (!dx && !dy) return;
    const to = { ...v, x: v.x + dx, y: v.y + dy }; this.shifted = { from: mine?.from ?? v, box: mine?.box ?? a, to }; this.v.set(to);
  }
  zoom(f: number, at: P = { x: this.box().w / 2, y: this.box().h / 2 }) {
    this.auto = false;
    this.v.update((v) => { const k = Math.min(6, Math.max(0.05, v.k * f)), q = k / v.k; return { k, x: at.x - (at.x - v.x) * q, y: at.y - (at.y - v.y) * q }; });
  }
  center(): P { return this.toMap({ x: this.box().w / 2, y: this.box().h / 2 }); }
  /** Centra un punto y se acerca si hace falta. Solo a petición: elegir una ficha nunca mueve el mapa. */
  focus(p: P) { const k = Math.max(this.v().k, 70 / (this.scene()?.grid.size ?? 70)); this.auto = false; this.v.update((v) => ({ ...v, k })); this.aim = { p: { x: p.x, y: p.y }, until: performance.now() + 400 }; this.lookAt(p); }
  private lookAt(p: P) { const { w, h } = this.box(); this.v.update((v) => ({ ...v, x: w / 2 - p.x * v.k, y: h / 2 - p.y * v.k })); }
  private toMap(p: P): P { const v = this.v(); return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k }; }
  private at(e: MouseEvent): P { const b = this.el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  wheel(e: WheelEvent) { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), this.at(e)); }

  down(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.aim = null;
    const p = this.at(e); this.pts.set(e.pointerId, p);
    if (this.pts.size === 2) { clearTimeout(this.hold); if (this.inking) { this.inking = false; this.pen()?.cancel(); } this.giveUp(); this.draft.set(null); this.from = null; this.hit = null; this.start = null; this.pinch = this.spread(); return; }
    if (this.pen() && e.button === 0) { this.inking = true; this.pen()!.down(this.toMap(p)); return; }
    if (this.measure() && e.button === 0) { const a = this.mark(this.toMap(p)); this.from = a; this.ends.set({ a, b: a }); return; }
    if (this.tool() && e.button === 0) { this.from = this.toMap(p); this.paint(this.from); return; }
    const id = (e.target as Element).closest('[data-token]')?.getAttribute('data-token');
    this.hit = e.button === 0 ? this.scene()!.tokens.find((t) => t.id === id) ?? null : null;
    this.start = this.last = p; this.far = false;
    clearTimeout(this.hold); this.hold = setTimeout(() => { if (this.start && !this.far) { this.pointed.emit(this.toMap(p)); this.start = null; this.hit = null; } }, 550);
    if (this.hit) { const m = this.toMap(p); this.off = { x: this.hit.x - m.x, y: this.hit.y - m.y }; }
  }
  move(e: PointerEvent) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.at(e), prev = this.mid(); this.pts.set(e.pointerId, p);
    if (this.pts.size === 2) {
      const m = this.mid(), s = this.spread();
      this.v.update((v) => ({ ...v, x: v.x + m.x - prev.x, y: v.y + m.y - prev.y })); this.zoom(s / (this.pinch || s), m); this.pinch = s; return;
    }
    if (this.inking) { this.pen()?.move(this.toMap(p)); return; }
    if (this.from) { if (this.measure()) this.ends.set({ a: this.from, b: this.mark(this.toMap(p)) }); else this.paint(this.toMap(p)); return; }
    if (!this.start) return;
    if (!this.far && Math.hypot(p.x - this.start.x, p.y - this.start.y) < 6) return;
    this.far = true;
    if (this.hit && this.canMove()(this.hit)) {
      const m = this.toMap(p), s = this.scene()!, d = { id: this.hit.id, x: Math.min(s.width, Math.max(0, m.x + this.off.x)), y: Math.min(s.height, Math.max(0, m.y + this.off.y)) };
      this.drag.set(d); this.dragging.emit(d);
    } else { this.auto = false; this.v.update((v) => ({ ...v, x: v.x + p.x - this.last.x, y: v.y + p.y - this.last.y })); }
    this.last = p;
  }
  up(e: PointerEvent) {
    if (this.inking) { this.inking = false; this.pen()?.up(); this.cancel(e); return; }
    const o = this.draft(); if (o) this.drew.emit(o);
    const d = this.drag(), s = this.scene();
    if (d && s) { const t = s.tokens.find((x) => x.id === d.id); this.drag.set(null); if (t) this.moved.emit({ id: d.id, ...snap(s.grid, d.x, d.y, t.size) }); }
    else if (this.start && !this.far && e.button === 0) { if (!this.hit) this.tapped.emit(this.toMap(this.at(e))); this.picked.emit(this.hit); }
    this.cancel(e);
  }
  cancel(e: PointerEvent) { if (this.inking) { this.inking = false; this.pen()?.cancel(); } clearTimeout(this.hold); this.draft.set(null); this.from = null; this.pts.delete(e.pointerId); this.giveUp(); this.start = null; this.hit = null; }
  private giveUp() { const d = this.drag(); if (d) { this.drag.set(null); this.undrag.emit(d.id); } }
  private readonly art = viewChild<ElementRef<HTMLCanvasElement>>('art'); private raf = 0;
  private readonly cv = viewChild<ElementRef<HTMLCanvasElement>>('fog');
  /** La niebla va en un canvas entre el mapa y las fichas: las máscaras SVG dejan restos al repintar en Chrome. */
  private drawFog() {
    const c = this.cv()?.nativeElement, s = this.scene(), { w, h } = this.box(), v = this.v(), ops = this.ops(); if (!c || !s || !w || !h) return; const sight = this.sight();
    const d = Math.min(2, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); if (sight) this.drawShade(g, W, H, d); if (!s.fog.on) return;
    // Con sombras ya pintadas, la niebla se prepara aparte: destapar niebla no debe borrar las sombras.
    const g0 = g, own = sight ? this.layer(W, H) : null; if (own) { const t = own; g0.save(); this.fogOps(t, s, ops, v, d); g0.setTransform(1, 0, 0, 1, 0, 0); g0.globalCompositeOperation = 'source-over'; g0.drawImage(t.canvas, 0, 0); g0.restore(); return; }
    this.fogOps(g, s, ops, v, d);
  }
  private fogOps(g: CanvasRenderingContext2D, s: Scene, ops: FogOp[], v: { x: number; y: number; k: number }, d: number) {
    g.setTransform(v.k * d, 0, 0, v.k * d, v.x * d, v.y * d); g.beginPath(); g.rect(0, 0, s.width, s.height); g.save(); g.clip(); g.fillStyle = g.strokeStyle = '#070d0c'; g.lineCap = g.lineJoin = 'round'; g.fillRect(0, 0, s.width, s.height);
    for (const o of ops) {
      g.globalCompositeOperation = o.show ? 'destination-out' : 'source-over';
      if (o.t === 'rect') g.fillRect(o.x, o.y, o.w, o.h);
      else { g.lineWidth = o.r * 2; g.beginPath(); g.moveTo(o.p[0], o.p[1]); for (let i = 0; i < o.p.length; i += 2) g.lineTo(o.p[i], o.p[i + 1]); g.stroke(); }
    }
    g.restore();
  }
  /** Sombras: negro sobre lo nunca visto, penumbra en lo explorado y nada donde se ve ahora. */
  readonly sight = computed(() => { const s = this.scene(); return s ? sightOf(s, this.seeFog()) : null; });
  private mem?: { id: string; m: Memory }; private readonly memTick = signal(0); readonly who = input('');
  private readonly spare = document.createElement('canvas');
  private layer(w: number, h: number) { const c = this.spare; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); return g; }
  private drawShade(g: CanvasRenderingContext2D, W: number, H: number, d: number) {
    const s = this.scene()!, v = this.v(), sight = this.sight()!, t = this.layer(W, H), map = (c: CanvasRenderingContext2D) => c.setTransform(v.k * d, 0, 0, v.k * d, v.x * d, v.y * d);
    map(t); paintSeen(t, sight, s.width, s.height);
    map(g); g.fillStyle = sight.eyes ? '#060a0a' : 'rgba(4,8,14,.62)'; g.fillRect(0, 0, s.width, s.height); g.globalCompositeOperation = 'destination-out';
    if (sight.eyes) { this.memTick(); const key = `${s.id}:${s.width}:${s.height}:${this.who()}`; if (this.mem?.id !== key) this.mem = { id: key, m: new Memory(s, this.who(), () => this.memTick.update((n) => n + 1)) }; g.globalAlpha = 0.34; g.drawImage(this.mem.m.cv, 0, 0, s.width, s.height); g.globalAlpha = 1; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(t.canvas, 0, 0); g.globalCompositeOperation = 'source-over'; map(g); paintGlow(g, sight);
  }
  /** Trazo en curso. En cuadrícula de cuadrados, el rectángulo se ajusta a casillas enteras. */
  private paint(m: P) {
    const t = this.tool()!, a = this.from!, g = this.scene()!.grid;
    if (t.shape === 'brush') {
      const d = this.draft(), p = d?.t === 'brush' ? d.p : [], n = p.length;
      if (n && (n >= 800 || Math.hypot(p[n - 2] - m.x, p[n - 1] - m.y) < t.r / 4)) return;
      this.draft.set({ t: 'brush', p: [...p, Math.round(m.x), Math.round(m.y)], r: t.r, show: t.show }); return;
    }
    let [x1, x2, y1, y2] = [Math.min(a.x, m.x), Math.max(a.x, m.x), Math.min(a.y, m.y), Math.max(a.y, m.y)];
    if (g.type === 'square') { const lo = (v: number, o: number) => Math.floor((v - o) / g.size) * g.size + o, hi = (v: number, o: number) => Math.ceil((v - o) / g.size) * g.size + o; [x1, x2, y1, y2] = [lo(x1, g.ox), hi(x2, g.ox), lo(y1, g.oy), hi(y2, g.oy)]; }
    this.draft.set({ t: 'rect', x: x1, y: y1, w: Math.max(1, x2 - x1), h: Math.max(1, y2 - y1), show: t.show });
  }
  private mid(): P { const l = [...this.pts.values()]; return { x: l.reduce((a, p) => a + p.x, 0) / l.length, y: l.reduce((a, p) => a + p.y, 0) / l.length }; }
  private spread() { const [a, b] = [...this.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
}
