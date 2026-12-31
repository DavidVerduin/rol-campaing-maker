import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { api } from '../core/api';
import { Session } from '../core/session';
import { Toast } from '../core/toast';
import { Character, Sheet } from '../sheet/model';
import type { Area } from './area';
import type { Design } from './design';
import { lifeOf } from './gauges';
import { Combat, FogOp, Scene, SceneItem, Token } from './model';

type Shown = Pick<Token, 'bars' | 'conditions'>; type Body = Pick<Sheet, 'hp' | 'resources'>;
export interface Point { id: number; x: number; y: number; name: string; dm: boolean; }

/** Estado de la mesa. Las escrituras van por HTTP (salvo mover) y los cambios llegan a todos por WebSocket. */
@Injectable()
export class Mesa {
  private readonly toast = inject(Toast); private readonly router = inject(Router); private readonly session = inject(Session);
  readonly campaign = signal<any>(null); readonly scenes = signal<SceneItem[]>([]); readonly activeId = signal<string | null>(null); readonly scene = signal<Scene | null>(null);
  readonly characters = signal<Character[]>([]); readonly online = signal<string[]>([]); readonly connected = signal(false); readonly ready = signal(false);
  readonly remote = signal<Record<string, { x: number; y: number }>>({}); readonly points = signal<Point[]>([]); readonly areas = signal<Area[]>([]);
  readonly selectedId = signal<string | null>(null);
  readonly selected = computed(() => this.scene()?.tokens.find((t) => t.id === this.selectedId()) ?? null);
  /** Orden de turnos que se enseña mientras ruedan los dados de iniciativa: el de antes, para no adelantar el resultado. */
  readonly hold = signal<Combat | null>(null); readonly fight = computed(() => this.hold() ?? this.scene()?.combat ?? null);
  readonly isDM = computed(() => !!this.campaign()?.isDM);
  readonly mine = computed(() => this.characters().filter((c) => c.kind === 'pc' && c.ownerId === this.session.user()?.id));

  readonly handout = signal<{ imageId: string } | null>(null); readonly preview = signal(false);
  private ws?: WebSocket; private id = ''; private want?: string | null; private tries = 0; private dead = false; private timer: any; private watch: any; private n = 0;
  /** Otras piezas (dados, música…) reciben aquí sus mensajes. */
  readonly on: Record<string, (m: any) => void> = {
    state: (m) => {
      this.campaign.set(m.campaign); this.scenes.set(m.scenes); this.activeId.set(m.activeId); this.characters.set(m.characters); this.handout.set(m.handout); this.preview.set(false); this.veils.clear(); this.act.set(null); this.setScene(m.scene); this.areas.set(m.areas ?? []); this.ready.set(true);
      const back = this.want; if (m.campaign.isDM && back && back !== m.scene?.id) this.send({ t: 'view', id: back }); // tras reconectar, el DM sigue donde estaba
    },
    scene: (m) => { this.setScene(m.scene); if (!m.scene && this.isDM() && this.scenes()[0]) this.view(this.scenes()[0].id); },
    areas: (m) => this.areas.update((l) => (this.holding ? [...m.areas.filter((a: Area) => a.by !== this.myId()), ...l.filter((a) => a.by === this.myId())] : m.areas)), // mientras arrastro, la mía manda
    scenes: (m) => { this.scenes.set(m.scenes); this.activeId.set(m.activeId); },
    handout: (m) => this.handout.set(m.handout),
    characters: (m) => this.characters.set(m.characters.map((c: Character) => { const v = c.sheet && [...this.veils.values()].find((x) => x.cid === c.id); if (!v) return c; v.realBody = c.sheet!; return { ...c, sheet: { ...c.sheet!, ...v.body } }; })),
    presence: (m) => { this.online.set(m.online); this.campaign.update((c) => ({ ...c, members: m.members })); },
    drag: (m) => this.remote.update((r) => ({ ...r, [m.id]: { x: m.x, y: m.y } })),
    undrag: (m) => this.remote.update(({ [m.id]: _, ...r }) => r),
    point: (m) => { const p = { ...m, id: ++this.n }; this.points.update((l) => [...l.slice(-5), p]); setTimeout(() => this.points.update((l) => l.filter((x) => x !== p)), 2600); },
  };
  /** Ataque que se está contando: quién lo hace y contra quién. Mientras dura, la pareja de la barra de turnos los enseña a ellos. */
  readonly act = signal<{ from: string | null; to: string | null; fx?: 'lost' | 'miss'; lost?: number; state?: string } | null>(null);
  /** La vida y los estados de los objetivos, como estaban antes del ataque que se está contando. `n`: golpes que faltan por contar. `real`: lo último que ha dicho el servidor. */
  private readonly veils = new Map<string, { n: number; shown: Shown; real: Shown; cid?: string; body?: Body; realBody?: Body }>();
  veil(id: string) {
    const v = this.veils.get(id), t = this.scene()?.tokens.find((x) => x.id === id); if (v) { v.n++; return; } if (!t) return;
    const c = t.linked ? this.characters().find((x) => x.id === t.characterId && x.sheet) : undefined, shown = { bars: t.bars, conditions: t.conditions }, body = c && { hp: c.sheet!.hp, resources: c.sheet!.resources };
    this.veils.set(id, { n: 1, shown, real: shown, cid: c?.id, body, realBody: body });
  }
  /** Un golpe contado: baja lo que ha quitado y, si era el último, se enseña lo real. */
  unveil(id: string, lost = 0, state = '') { const v = this.veils.get(id); if (v) { v.n--; this.wound(id, lost, state); } }
  /** Baja en lo que se enseña una parte de un golpe que aún no se ha contado entero. */
  wound(id: string, lost: number, state = '') {
    const v = this.veils.get(id); if (!v) return;
    if (v.n) { if (state && !v.shown.conditions.includes(state)) v.shown = { ...v.shown, conditions: [...v.shown.conditions, state] }; const life = lifeOf(v.shown.bars), hp = v.body?.hp, temp = Math.min(hp?.temp ?? 0, lost); v.shown = { ...v.shown, bars: v.shown.bars.map((b) => (b === life ? { ...b, value: Math.max(0, b.value - lost + temp) } : b)) }; if (hp) v.body = { ...v.body!, hp: { ...hp, temp: hp.temp - temp, value: Math.max(0, hp.value - lost + temp) } }; }
    else { this.veils.delete(id); v.shown = v.real; v.body = v.realBody && { hp: v.realBody.hp, resources: v.realBody.resources }; }
    this.local(id, v.shown); if (v.cid) this.characters.update((l) => l.map((c) => (c.id === v.cid && c.sheet ? { ...c, sheet: { ...c.sheet, ...v.body } } : c)));
  }
  /** Añade un oyente para un tipo de mensaje sin quitar los que ya haya. */
  listen(t: string, fn: (m: any) => void) { const prev = this.on[t]; this.on[t] = (m) => { prev?.(m); fn(m); }; }
  constructor() {
    const wake = () => { if (!document.hidden && !this.connected() && this.id) { clearTimeout(this.timer); this.connect(); } }; // al volver al móvil, reconecta ya
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
    inject(DestroyRef).onDestroy(() => { this.dead = true; clearTimeout(this.timer); clearTimeout(this.watch); this.ws?.close(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); });
  }
  open(id: string, sceneId?: string | null) { this.id = id; this.want = sceneId; this.connect(); }
  private setScene(s: Scene | null) {
    const old = this.scene();
    // Sin `design` es que no ha cambiado; mientras se dibuja, manda lo que hay en pantalla.
    if (s && old?.id === s.id && (s.design === undefined || this.unsaved?.id === s.id)) s = { ...s, design: old.design, ...(this.unsaved ? { width: old.width, height: old.height } : {}) };
    if (s && this.veils.size) s = { ...s, tokens: s.tokens.map((t) => { const v = this.veils.get(t.id); if (!v) return t; v.real = { bars: t.bars, conditions: t.conditions }; return { ...t, ...v.shown }; }) };
    if (old?.id !== s?.id) { this.selectedId.set(null); this.hold.set(null); } this.scene.set(s); this.remote.set({}); if (s && this.isDM() && this.ready()) this.want = s.id; }
  private connect() {
    if (this.dead || (this.ws && this.ws.readyState < 2)) return;
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?c=${encodeURIComponent(this.id)}`));
    const alive = () => { clearTimeout(this.watch); this.watch = setTimeout(() => ws.close(), 45_000); };
    ws.onmessage = (e) => { alive(); const m = JSON.parse(e.data); if (m.t === 'state') { this.connected.set(true); this.tries = 0; } this.on[m.t]?.(m); };
    ws.onclose = (e) => {
      clearTimeout(this.watch); this.connected.set(false);
      if (this.dead || this.ws !== ws) return;
      if (e.code === 4003) { this.dead = true; this.toast.show('Ya no formas parte de esta campaña', true); this.router.navigate(['/']); return; }
      if (e.code === 4001) { location.href = `/entrar?volver=${encodeURIComponent(location.pathname)}`; return; }
      // Si nunca ha llegado a entrar, puede que no exista o que la sesión haya caducado.
      if (!this.ready() && ++this.tries > 2) { api('GET', `/campaigns/${this.id}`).then(() => {}, (x) => { if (x.status) { this.dead = true; this.toast.show(x.message, true); this.router.navigate(['/']); } }); }
      this.timer = setTimeout(() => this.connect(), Math.min(8000, 400 * 2 ** this.tries++));
    };
  }
  send(m: object) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; }
  /** El servidor manda al DM lo mismo que recibiría un jugador. */
  asPlayer(on: boolean) { if (this.send({ t: 'preview', on })) { this.preview.set(on); this.selectedId.set(null); } }
  showImage(imageId: string | null) { return this.write('PUT', `/campaigns/${this.campaign().id}/handout`, { imageId }); }
  readonly myId = computed(() => this.session.user()?.id ?? ''); private areaAt = 0;
  /** Mi plantilla de área: se ve al momento y viaja a la mesa como mucho 15 veces por segundo mientras se arrastra. */
  putArea(b: Pick<Area, 'shape' | 'x' | 'y' | 'a' | 'n'>, done = true) {
    const { shape, x, y, a, n } = b, me: Area = { shape, x, y, a, n, by: this.myId(), dm: this.isDM(), name: this.session.user()?.displayName ?? '' };
    this.holding = !done; this.areas.update((l) => [...l.filter((o) => o.by !== me.by), me]);
    const t = performance.now(); if (done || t - this.areaAt > 66) { this.areaAt = t; this.send({ t: 'area', shape, x, y, a, n }); }
  }
  private holding = false;
  clearArea(all = false) { this.send({ t: 'area', off: all ? 'all' : 'mine' }); }
  view(id: string) { this.want = id; this.send({ t: 'view', id }); }
  write<T = any>(method: string, url: string, body?: unknown): Promise<T | undefined> { return this.toast.try(() => api<T>(method, url, body)); }
  patchScene(b: object) { return this.write('PATCH', `/scenes/${this.scene()!.id}`, b); }
  /** Se pinta al momento y el servidor confirma. */
  fog(b: { on?: boolean; add?: FogOp; undo?: true; reset?: 'show' | 'hide' }) {
    if (b.add) this.scene.update((s) => s && { ...s, fog: { ...s.fog, ops: [...s.fog.ops, b.add!] } });
    return this.write('PATCH', `/scenes/${this.scene()!.id}/fog`, b);
  }
  private unsaved: { id: string; design: Design | null } | null = null; private drawTimer: any;
  /** Mapa dibujado: se pinta al momento y se guarda entero cuando la mano descansa. */
  draw(design: Design | null) {
    const s = this.scene(); if (!s) return; if (this.unsaved && this.unsaved.id !== s.id) void this.flushDesign();
    const own = design && !s.mapId; this.scene.set({ ...s, design, ...(own ? { width: Math.max(200, Math.round(design.cols * design.cell)), height: Math.max(200, Math.round(design.rows * design.cell)) } : {}) });
    this.unsaved = { id: s.id, design }; clearTimeout(this.drawTimer); this.drawTimer = setTimeout(() => this.flushDesign(), 350);
  }
  async flushDesign() {
    clearTimeout(this.drawTimer); const u = this.unsaved; if (!u) return;
    await this.write('PUT', `/scenes/${u.id}/design`, { design: u.design }); if (this.unsaved === u) this.unsaved = null;
  }
  combat(method: 'POST' | 'PATCH' | 'DELETE', b?: object) { return this.write(method, `/scenes/${this.scene()!.id}/combat`, b); }
  /** Dice qué turno termina: si ya había pasado, no se salta otro. */
  endTurn() { const s = this.scene()!; return this.write('POST', `/scenes/${s.id}/combat/end-turn`, { turn: s.combat?.current }); }
  /** Un cambio hecho mientras se cuenta un ataque parte de la vida real, no de la que se está enseñando. */
  patchToken(id: string, b: Partial<Token>) {
    const v = this.veils.get(id); if (v && b.bars) b = { ...b, bars: b.bars.map((x, i) => ({ ...x, value: Math.max(0, x.value + (v.real.bars[i]?.value ?? 0) - (v.shown.bars[i]?.value ?? 0)) })) };
    if (v && b.conditions) b = { ...b, conditions: [...b.conditions, ...v.real.conditions.filter((c) => !v.shown.conditions.includes(c))] }; if (v) v.shown = { bars: b.bars ?? v.shown.bars, conditions: b.conditions ?? v.shown.conditions };
    this.local(id, b); return this.write('PATCH', `/tokens/${id}`, b);
  }
  private local(id: string, b: Partial<Token>) { this.scene.update((s) => s && { ...s, tokens: s.tokens.map((t) => (t.id === id ? { ...t, ...b } : t)) }); }
  move(e: { id: string; x: number; y: number }) { clearTimeout(this.tail); if (this.send({ t: 'move', ...e })) this.local(e.id, { x: e.x, y: e.y }); else this.toast.show('Sin conexión: no se ha movido', true); }
  private sent = 0; private tail: any;
  /** Posición mientras se arrastra: como mucho 20 veces por segundo, y siempre la última al parar la mano. */
  dragging(e: { id: string; x: number; y: number }) { clearTimeout(this.tail); const go = () => { this.sent = performance.now(); this.send({ t: 'move', ...e, drag: true }); }, left = 50 - (performance.now() - this.sent); if (left <= 0) go(); else this.tail = setTimeout(go, left); }
  undrag(id: string) { clearTimeout(this.tail); this.send({ t: 'undrag', id }); }
  activate(id: string) { return this.write('PUT', `/campaigns/${this.campaign().id}/active-scene`, { id }); }
  private queue: Promise<unknown> = Promise.resolve();
  saveSheet(c: Character, sheet: Partial<Sheet>) {
    const v = [...this.veils.values()].find((x) => x.cid === c.id); if (v?.body && sheet.hp) { const d = (k: 'value' | 'temp') => Math.max(0, sheet.hp![k] + v.realBody!.hp[k] - v.body!.hp[k]); sheet = { ...sheet, hp: { ...sheet.hp, value: d('value'), temp: d('temp') } }; v.body = { ...v.body, hp: sheet.hp! }; }
    this.characters.update((l) => l.map((x) => (x.id === c.id ? { ...x, sheet: { ...x.sheet!, ...sheet } } : x)));
    this.queue = this.queue.then(() => this.write('PATCH', `/characters/${c.id}`, { sheet }));
  }
}
