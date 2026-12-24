import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, output, signal } from '@angular/core';
import { Tour } from '../tour/tour';
import { Icon } from '../ui/icon';
import type { Pen } from './board';
import { blank, Design, EdgeKind, edgeLine, edgeNear, edgesAlong, flood, MapLabel, MapObject, MAX_SIDE, resize, setCells, STYLES, StyleId, TERRAINS, VOID } from './design';
import { GenKind, generate, GENERATORS } from './design-gen';
import { GROUPS, OBJECTS } from './design-objects';
import { LightOptions } from './light-options';
import { MapCanvas } from './map-canvas';
import { Mesa } from './store';

type Tool = 'suelo' | 'muro' | 'puerta' | 'objeto' | 'rotulo' | 'borrar';
interface P { x: number; y: number; }
const TOOLS: { id: Tool; name: string; icon: string; help: string }[] = [
  { id: 'suelo', name: 'Suelo', icon: 'brush', help: 'Arrastra para crear una sala. Los muros salen solos.' }, { id: 'muro', name: 'Muros', icon: 'wall', help: 'Arrastra de esquina a esquina. En diagonal también vale.' },
  { id: 'puerta', name: 'Puertas', icon: 'door', help: 'Pulsa sobre un muro. Durante la partida, púlsala para abrirla.' }, { id: 'objeto', name: 'Objetos', icon: 'chair', help: 'Elige y pulsa en el mapa. Arrastra uno ya puesto para moverlo.' },
  { id: 'rotulo', name: 'Rótulos', icon: 'text', help: 'Escribe y pulsa en el mapa.' }, { id: 'borrar', name: 'Borrar', icon: 'eraser', help: 'Pasa por encima de muros, puertas, objetos y rótulos.' },
];
const DOORS: { id: EdgeKind; name: string }[] = [{ id: 'door', name: 'Puerta' }, { id: 'secret', name: 'Secreta' }, { id: 'window', name: 'Ventana' }, { id: 'gap', name: 'Hueco' }];

/** Creador de mapas. Dibuja sobre el escenario abierto; cada trazo se ve al momento y se guarda solo. */
@Component({
  selector: 'map-editor', imports: [Icon, MapCanvas, LightOptions], changeDetection: ChangeDetectionStrategy.OnPush, host: { '(document:keydown)': 'key($event)' },
  template: `<div class="hd"><h2 class="grow">Crear mapa</h2><button class="btn icon" [disabled]="!past().length" (click)="undo()" aria-label="Deshacer" title="Deshacer (Ctrl+Z)"><ui-icon name="undo"/></button><button class="btn icon" [disabled]="!future().length" (click)="redo()" aria-label="Rehacer" title="Rehacer (Ctrl+Y)"><ui-icon name="redo"/></button><button class="btn ghost icon" (click)="tour.start('mapa')" aria-label="Ver el tutorial" title="Ver el tutorial"><ui-icon name="help"/></button><button class="btn primary" data-tour="mapa-listo" (click)="closed.emit()">Listo</button></div>
    <div class="tools" role="radiogroup" aria-label="Herramienta">@for (t of tools; track t.id) { <button role="radio" [attr.aria-checked]="tool() === t.id" (click)="use(t.id)"><ui-icon [name]="t.icon"/>{{ t.name }}</button> }</div>
    <p class="small muted">{{ help() }}</p>
    @switch (tool()) {
      @case ('suelo') { <div class="sw">@for (t of terrains; track t.id) { <button [class.on]="terrain() === t.id" [attr.aria-pressed]="terrain() === t.id" (click)="terrain.set(t.id)"><map-canvas [terrain]="t.id" [look]="d().style"/>{{ t.name }}</button> }<button [class.on]="terrain() === '.'" [attr.aria-pressed]="terrain() === '.'" (click)="terrain.set('.')"><i class="void"></i>Vacío</button></div>
        <div class="seg" role="radiogroup" aria-label="Forma">@for (s of shapes; track s.id) { <button role="radio" [attr.aria-checked]="shape() === s.id" (click)="shape.set(s.id)">{{ s.name }}</button> }</div>
        @if (shape() === 'brush') { <label class="field"><span>Grosor: {{ size() }} {{ size() === 1 ? 'casilla' : 'casillas' }}</span><input type="range" min="1" max="6" [value]="size()" (input)="size.set(+$any($event.target).value)"></label> } }
      @case ('puerta') { <div class="seg" role="radiogroup" aria-label="Tipo">@for (t of doors; track t.id) { <button role="radio" [attr.aria-checked]="door() === t.id" (click)="door.set(t.id)">{{ t.name }}</button> }</div>@if (door() === 'secret') { <p class="small muted">Los jugadores ven un muro hasta que la abras.</p> } }
      @case ('objeto') { @if (selObject(); as o) { <div class="sel"><b class="grow ell">{{ objects[o.t].name }}</b><button class="btn icon" (click)="edit({ r: (o.r + 45) % 360 })" aria-label="Girar" title="Girar (R)"><ui-icon name="rotate"/></button><button class="btn icon danger" (click)="removeSel()" aria-label="Quitar" title="Quitar (Supr)"><ui-icon name="trash"/></button>
            <label class="field all"><span>Tamaño</span><input type="range" min="0.4" max="3" step="0.1" [value]="o.s" (input)="edit({ s: +$any($event.target).value })"></label><label class="check all"><input type="checkbox" [checked]="o.gm" (change)="edit({ gm: $any($event.target).checked })">Solo lo veo yo</label></div> }
        @for (g of groups; track g) { <h3 class="muted">{{ g }}</h3><div class="sw ob">@for (o of inGroup(g); track o) { <button [class.on]="object() === o" [attr.aria-pressed]="object() === o" (click)="object.set(o); sel.set(null)"><map-canvas [object]="o" [look]="d().style"/>{{ objects[o].name }}</button> }</div> } }
      @case ('rotulo') { @if (selLabel(); as l) { <label class="field"><span>Texto</span><input [value]="l.text" maxlength="60" (change)="edit({ text: $any($event.target).value.trim() || l.text })"></label><label class="field"><span>Tamaño</span><input type="range" min="0.3" max="2.5" step="0.1" [value]="l.s" (input)="edit({ s: +$any($event.target).value })"></label><label class="check"><input type="checkbox" [checked]="l.gm" (change)="edit({ gm: $any($event.target).checked })">Solo lo veo yo</label><div class="row"><button class="btn danger" (click)="removeSel()"><ui-icon name="trash"/>Quitar</button><button class="btn" (click)="sel.set(null)">Otro rótulo</button></div> }
        @else { <label class="field"><span>Texto del rótulo</span><input [value]="text()" maxlength="60" placeholder="Sala del trono" (input)="text.set($any($event.target).value)"></label> } }
    }
    <hr><h3>Mapa al azar</h3><div class="gen">@for (g of gens; track g.id) { <button class="btn" (click)="random(g.id)" [attr.aria-label]="g.name + ' al azar'" [title]="g.hint"><ui-icon name="shuffle"/>{{ g.name }}</button> }</div><p class="small muted">Cada pulsación da uno distinto. Con «Deshacer» recuperas el anterior.</p>
    <h3>Acabado</h3><div class="looks" role="radiogroup" aria-label="Acabado">@for (s of styles; track s.id) { <button role="radio" [attr.aria-checked]="d().style === s.id" (click)="look(s.id)"><map-canvas [terrain]="'s'" [look]="s.id"/><span><b>{{ s.name }}</b><small class="muted">{{ s.hint }}</small></span></button> }</div>
    @if (m.scene()?.mapId) { <label class="check"><input type="checkbox" [checked]="d().show" (change)="commit({ show: $any($event.target).checked })">Los jugadores ven los muros dibujados sobre la imagen</label> }
    @else { <h3>Tamaño</h3><div class="row sz"><label class="field"><span>Ancho</span><input type="number" min="5" [max]="max" [value]="d().cols" (change)="side('cols', $event)"></label><label class="field"><span>Alto</span><input type="number" min="5" [max]="max" [value]="d().rows" (change)="side('rows', $event)"></label><span class="muted small">casillas</span></div> }
    <light-options/>
    <button class="btn danger" (click)="clear()"><ui-icon name="trash"/>Vaciar el mapa</button>`,
  styles: `:host{display:grid;gap:.8rem;align-content:start} .hd{display:flex;align-items:center;gap:.4rem;position:sticky;top:-1rem;z-index:2;background:var(--felt-2);margin:-1rem -1rem 0;padding:.6rem 1rem;border-bottom:1px solid var(--line)} .tools{display:grid;grid-template-columns:repeat(6,1fr);gap:.3rem} .tools button{display:grid;justify-items:center;gap:.15rem;padding:.5rem 0;border:1px solid var(--line);border-radius:10px;background:var(--felt-3);color:var(--muted);font:500 .78rem var(--sans);cursor:pointer;min-width:0} .tools ui-icon{width:1.7em;height:1.7em} .tools button[aria-checked=true]{border-color:var(--brass);color:var(--brass)}
    .sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:.4rem} .sw button{display:grid;gap:.2rem;justify-items:center;align-content:start;padding:.25rem;border:2px solid transparent;border-radius:10px;background:none;color:var(--paper);font:400 .8rem/1.15 var(--sans);cursor:pointer;min-width:0} .sw map-canvas,.void{width:100%;aspect-ratio:1;border-radius:7px;overflow:hidden} .sw button:hover{background:var(--felt-3)} .sw .on{border-color:var(--brass);background:var(--felt-3)} .void{background:repeating-linear-gradient(45deg,#1f1a16 0 6px,#2b241e 6px 12px)} .ob map-canvas{background:#6f6a60;padding:2px}
    .seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{flex:1;min-height:44px;padding:0 .3rem;border:0;background:none;color:var(--muted);font:500 .95rem var(--sans);cursor:pointer} .seg button[aria-checked=true]{background:var(--felt-3);color:var(--brass)} .gen{display:grid;grid-template-columns:1fr 1fr;gap:.4rem} hr{width:100%;border:0;border-top:1px solid var(--line);margin:.2rem 0}
    .looks{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:.4rem} .looks button{display:flex;align-items:center;gap:.6rem;padding:.4rem;border:2px solid var(--line);border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer} .looks button[aria-checked=true]{border-color:var(--brass)} .looks map-canvas{width:42px;height:42px;border-radius:7px;overflow:hidden;flex:none} .looks b,.looks small{display:block;line-height:1.15} .sz{flex-wrap:nowrap;align-items:end} .sz .small{padding-bottom:.7rem} .sel{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;padding:.6rem .8rem;border:1px solid var(--brass);border-radius:12px} .all{flex-basis:100%}`,
})
export class MapEditor implements OnDestroy {
  readonly tour = inject(Tour);
  readonly m = inject(Mesa); readonly closed = output<void>();
  readonly tools = TOOLS; readonly terrains = TERRAINS; readonly styles = STYLES; readonly gens = GENERATORS; readonly doors = DOORS; readonly objects = OBJECTS; readonly groups = GROUPS; readonly max = MAX_SIDE;
  readonly shapes = [{ id: 'rect' as const, name: 'Sala' }, { id: 'brush' as const, name: 'Pincel' }, { id: 'fill' as const, name: 'Rellenar' }];
  readonly tool = signal<Tool>('suelo'); readonly terrain = signal('s'); readonly shape = signal<'rect' | 'brush' | 'fill'>('rect'); readonly size = signal(1); readonly door = signal<EdgeKind>('door'); readonly object = signal('mesa'); readonly text = signal('');
  readonly sel = signal<{ k: 'objects' | 'labels'; i: number } | null>(null); readonly past = signal<Design[]>([]); readonly future = signal<Design[]>([]);
  private readonly fresh = computed(() => { const s = this.m.scene(); if (!s) return blank(); const c = s.grid.type === 'none' ? 70 : s.grid.size, o = (v: number) => (v % c > 0 ? (v % c) - c : v % c), ox = s.mapId ? o(s.grid.ox) : 0, oy = s.mapId ? o(s.grid.oy) : 0, n = (v: number) => Math.min(MAX_SIDE, Math.max(5, s.mapId ? Math.ceil(v / c) : Math.round(v / c))); return { ...blank(n(s.width - ox), n(s.height - oy), c), ox, oy, show: !s.mapId }; });
  readonly d = computed(() => this.m.scene()?.design ?? this.fresh());
  readonly help = computed(() => (this.tool() === 'suelo' && this.shape() !== 'rect' ? (this.shape() === 'brush' ? 'Arrastra para pintar casilla a casilla.' : 'Pulsa una zona para cambiar todo su suelo.') : TOOLS.find((t) => t.id === this.tool())!.help));
  readonly selObject = computed(() => { const s = this.sel(); return s?.k === 'objects' ? this.d().objects[s.i] ?? null : null; }); readonly selLabel = computed(() => { const s = this.sel(); return s?.k === 'labels' ? this.d().labels[s.i] ?? null : null; });
  inGroup(g: string) { return Object.keys(OBJECTS).filter((k) => OBJECTS[k].group === g); }
  use(t: Tool) { this.tool.set(t); this.sel.set(null); }

  // Historial: se guarda el mapa de antes de cada trazo
  private keep(prev = this.d()) { this.past.update((l) => [...l.slice(-59), prev]); this.future.set([]); }
  commit(p: Partial<Design>) { this.keep(); this.m.draw({ ...this.d(), ...p }); }
  undo() { const l = this.past(); if (!l.length) return; this.future.update((f) => [...f, this.d()]); this.past.set(l.slice(0, -1)); this.sel.set(null); this.m.draw(l.at(-1)!); }
  redo() { const l = this.future(); if (!l.length) return; this.past.update((f) => [...f, this.d()]); this.future.set(l.slice(0, -1)); this.sel.set(null); this.m.draw(l.at(-1)!); }
  random(k: GenKind) { const d = this.d(); this.keep(); this.sel.set(null); this.m.draw(generate(k, Math.floor(Math.random() * 2 ** 31), d)); }
  look(style: StyleId) { this.commit({ style }); }
  side(k: 'cols' | 'rows', e: Event) { const el = e.target as HTMLInputElement, v = Math.min(MAX_SIDE, Math.max(5, Math.round(+el.value) || this.d()[k])); el.value = String(v); const d = this.d(); this.keep(); this.m.draw(resize(d, k === 'cols' ? v : d.cols, k === 'rows' ? v : d.rows)); }
  clear() { const d = this.d(); this.sel.set(null); this.commit({ cells: VOID.repeat(d.cols * d.rows), edges: {}, lines: [], objects: [], labels: [] }); }
  edit(p: Partial<MapObject> & Partial<MapLabel>) { const s = this.sel(); if (s) this.commit({ [s.k]: (this.d()[s.k] as object[]).map((o, i) => { if (i !== s.i) return o; const n = { ...o, ...p } as MapObject; if (!n.gm) delete n.gm; return n; }) }); }
  removeSel() { const s = this.sel(); if (!s) return; this.sel.set(null); this.commit({ [s.k]: (this.d()[s.k] as object[]).filter((_, i) => i !== s.i) }); }
  key(e: KeyboardEvent) {
    if ((e.target as Element).closest('input:not([type=checkbox]):not([type=range]),textarea,select')) return;
    const k = e.key.toLowerCase(), o = this.selObject();
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'y' || e.shiftKey) this.redo(); else this.undo(); }
    else if (e.ctrlKey || e.metaKey || e.altKey) return;
    else if (k === 'r' && o) this.edit({ r: (o.r + 45) % 360 }); else if ((k === 'delete' || k === 'backspace') && this.sel()) this.removeSel(); else if (TOOLS[+k - 1]) this.use(TOOLS[+k - 1].id);
  }
  ngOnDestroy() { void this.m.flushDesign(); }

  // Trazos sobre el tablero
  private readonly mark = signal<{ d: string; tint: string } | null>(null); private from: P | null = null; private before: Design | null = null; private grab: { dx: number; dy: number } | null = null;
  private readonly box = computed(() => { const o = this.selObject(), l = this.selLabel(); if (!o && !l) return null; const w = o ? Math.max(OBJECTS[o.t].w, OBJECTS[o.t].h) * o.s : Math.max(1, l!.text.length * l!.s * 0.5), h = o ? w : l!.s * 1.4, x = (o ?? l)!.x - w / 2, y = (o ?? l)!.y - h / 2; return { d: `M${x} ${y}h${w}v${h}h${-w}Z`, tint: '#dfab48' }; });
  readonly pen: Pen = {
    preview: computed(() => { const p = this.mark() ?? this.box(), d = this.d(); return p && { ...p, ox: d.ox, oy: d.oy, cell: d.cell }; }),
    down: (p) => this.down(this.cell(p)), move: (p) => this.move(this.cell(p)), up: () => this.up(),
    cancel: () => { if (this.before && this.before !== this.d()) this.m.draw(this.before); this.reset(); },
  };
  private cell(p: P): P { const d = this.d(); return { x: (p.x - d.ox) / d.cell, y: (p.y - d.oy) / d.cell }; }
  private reset() { this.from = this.before = this.grab = null; this.mark.set(null); }
  private near(l: { x: number; y: number }[], p: P, r: (i: number) => number) { for (let i = l.length - 1; i >= 0; i--) if (Math.hypot(l[i].x - p.x, l[i].y - p.y) <= r(i)) return i; return -1; }
  private objectAt(p: P) { const l = this.d().objects; return this.near(l, p, (i) => Math.max(0.35, (Math.min(OBJECTS[l[i].t].w, OBJECTS[l[i].t].h) / 2) * l[i].s)); }
  private labelAt(p: P) { const l = this.d().labels; return this.near(l, p, (i) => Math.max(0.4, l[i].s * 0.8)); }
  private readonly snapHalf = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v * 2) / 2));

  private down(p: P) {
    const d = this.d(), t = this.tool(), inside = p.x >= 0 && p.y >= 0 && p.x < d.cols && p.y < d.rows; this.before = d; this.from = p;
    if (t === 'suelo') { if (this.shape() === 'fill') { if (inside) this.m.draw(flood(d, Math.floor(p.x), Math.floor(p.y), this.terrain())); this.from = null; } else this.move(p); }
    else if (t === 'muro') { this.from = { x: this.snapHalf(p.x, d.cols), y: this.snapHalf(p.y, d.rows) }; }
    else if (t === 'puerta' && inside) { const k = edgeNear(d, p.x, p.y), e = { ...d.edges }; if (e[k] === this.door()) delete e[k]; else e[k] = this.door(); this.m.draw({ ...d, edges: e }); this.from = null; }
    else if (t === 'objeto' || t === 'rotulo') {
      const k = t === 'objeto' ? 'objects' : 'labels', i = t === 'objeto' ? this.objectAt(p) : this.labelAt(p);
      if (i >= 0) { const o = d[k][i]; this.sel.set({ k, i }); this.grab = { dx: o.x - p.x, dy: o.y - p.y }; return; }
      if (!inside) { this.sel.set(null); return; }
      if (t === 'objeto') { this.m.draw({ ...d, objects: [...d.objects, { t: this.object(), ...this.settle(p), r: 0, s: 1, ...(this.object() === 'trampa' ? { gm: true } : {}) }] }); this.sel.set({ k, i: d.objects.length }); this.grab = { dx: 0, dy: 0 }; }
      else if (this.selLabel()) this.sel.set(null);
      else if (this.text().trim()) { this.m.draw({ ...d, labels: [...d.labels, { text: this.text().trim(), x: this.r2(p.x), y: this.r2(p.y), s: 0.8 }] }); this.text.set(''); this.sel.set({ k, i: d.labels.length }); this.grab = { dx: 0, dy: 0 }; }
    } else if (t === 'borrar') this.move(p);
  }
  private r2(v: number) { return Math.round(v * 100) / 100; }
  /** Imán suave: los objetos se colocan a cuartos de casilla. */
  private settle(p: P): P { const d = this.d(), f = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v * 4) / 4)); return { x: f(p.x, d.cols), y: f(p.y, d.rows) }; }
  private move(p: P) {
    const a = this.from; if (!a) return; const d = this.d(), t = this.tool(), tint = '#dfab48';
    if (t === 'suelo' && this.shape() === 'rect') { const q = this.rect(a, p); this.mark.set({ d: `M${q.x} ${q.y}h${q.w}v${q.h}h${-q.w}Z`, tint }); }
    else if (t === 'suelo') {
      const s = this.size(), n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) * 2)); let q = d;
      for (let k = 0; k <= n; k++) { const x = a.x + ((p.x - a.x) * k) / n, y = a.y + ((p.y - a.y) * k) / n; q = setCells(q, (i, j) => (s === 1 ? i === Math.floor(x) && j === Math.floor(y) : Math.hypot(i + 0.5 - x, j + 0.5 - y) <= s / 2), this.terrain()); }
      this.from = p; if (q !== d) this.m.draw(q);
    } else if (t === 'muro') { const b = this.wallEnd(a, p); this.mark.set({ d: `M${a.x} ${a.y}L${b.x} ${b.y}`, tint }); }
    else if (this.grab && this.sel()) { const s = this.sel()!, q = this.settle({ x: p.x + this.grab.dx, y: p.y + this.grab.dy }); const o = d[s.k][s.i]; if (o && (o.x !== q.x || o.y !== q.y)) this.m.draw({ ...d, [s.k]: (d[s.k] as MapObject[]).map((x, i) => (i === s.i ? { ...x, ...q } : x)) }); }
    else if (t === 'borrar') this.erase(p);
  }
  /** Los trazos casi rectos se enderezan: así van por la cuadrícula y admiten puertas. */
  private wallEnd(a: P, p: P): P { const d = this.d(), b = { x: this.snapHalf(p.x, d.cols), y: this.snapHalf(p.y, d.rows) }; if (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) * 4) b.y = a.y; else if (Math.abs(b.y - a.y) > Math.abs(b.x - a.x) * 4) b.x = a.x; return b; }
  private last: P = { x: 0, y: 0 };
  private rect(a: P, b: P) { const d = this.d(), c = (v: number, m: number) => Math.min(m - 1, Math.max(0, Math.floor(v))); this.last = b; const x = Math.min(c(a.x, d.cols), c(b.x, d.cols)), y = Math.min(c(a.y, d.rows), c(b.y, d.rows)); return { x, y, w: Math.max(c(a.x, d.cols), c(b.x, d.cols)) - x + 1, h: Math.max(c(a.y, d.rows), c(b.y, d.rows)) - y + 1 }; }
  private erase(p: P) {
    const d = this.d(), o = this.objectAt(p); if (o >= 0) { this.m.draw({ ...d, objects: d.objects.filter((_, i) => i !== o) }); return; }
    const l = this.labelAt(p); if (l >= 0) { this.m.draw({ ...d, labels: d.labels.filter((_, i) => i !== l) }); return; }
    const dist = ([x1, y1, x2, y2]: number[]) => { const dx = x2 - x1, dy = y2 - y1, q = dx * dx + dy * dy, k = q ? Math.min(1, Math.max(0, ((p.x - x1) * dx + (p.y - y1) * dy) / q)) : 0; return Math.hypot(p.x - x1 - k * dx, p.y - y1 - k * dy); };
    const k = edgeNear(d, p.x, p.y); if (d.edges[k] && dist(edgeLine(k)) < 0.3) { const e = { ...d.edges }; delete e[k]; this.m.draw({ ...d, edges: e }); return; }
    const i = d.lines.findIndex((x) => dist(x) < 0.3); if (i >= 0) this.m.draw({ ...d, lines: d.lines.filter((_, j) => j !== i) });
  }
  private up() {
    const a = this.from, d = this.d(), t = this.tool(), prev = this.before;
    if (a && t === 'suelo' && this.shape() === 'rect' && this.mark()) { const q = this.rect(a, this.last); this.m.draw(setCells(d, (x, y) => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h, this.terrain())); }
    if (a && t === 'muro' && this.mark()) {
      const [x1, y1, x2, y2] = this.mark()!.d.slice(1).split(/[ L]/).map(Number), l = edgesAlong(x1, y1, x2, y2);
      if (l) { if (l.length) this.m.draw({ ...d, edges: { ...d.edges, ...Object.fromEntries(l.map((k) => [k, 'wall' as const])) } }); } else if (x1 !== x2 || y1 !== y2) this.m.draw({ ...d, lines: [...d.lines, [x1, y1, x2, y2]] });
    }
    if (prev && prev !== this.d()) this.keep(prev);
    this.reset();
  }
}
