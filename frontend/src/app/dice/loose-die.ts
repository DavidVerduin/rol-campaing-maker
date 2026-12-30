import { AmbientLight, CanvasTexture, CircleGeometry, DirectionalLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { Model, model, texture } from './dice3d';
import { knock, unlock } from './sound';
import { R, REST, Tumble } from './tumble';

const COLORS = [[38, 62], [205, 48], [265, 48], [350, 48], [150, 48]], TAN = Math.tan(Math.PI / 12), PUSH = 14;
const rnd = (a: number) => (Math.random() * 2 - 1) * a, any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
/** Vértices del dado, sin repetir. */
export function corners(m: Model) { const out: Vector3[] = []; for (const f of m.faces) for (const [x, y] of f.pts) { const p = f.c.clone().addScaledVector(f.right, x).addScaledVector(f.up, y); if (!out.some((q) => q.distanceTo(p) < .01)) out.push(p); } return out; }
type Motion = { requestPermission?: () => Promise<string> };

/** Un d20 suelto detrás de la página: rueda al abrirla, al tocarlo y al agitar el móvil. Los bordes de la pantalla son las paredes. */
export class LooseDie {
  private readonly m = model('20'); private readonly body: Tumble; private readonly ghost: Tumble; private readonly r: WebGLRenderer; private readonly scene = new Scene(); private readonly cam = new PerspectiveCamera(30, 1, 1, 200);
  private readonly mesh: Mesh<Model['geo'], MeshStandardMaterial>; private readonly shade: Mesh<CircleGeometry, MeshBasicMaterial>; private readonly off = new AbortController(); 
  private readonly still = matchMedia('(prefers-reduced-motion:reduce)').matches; private raf = 0; private last = 0; private rang = 0; private w = 0; private h = 0; private f = 1; private side = 1; private held = false; private asked = false; private g: number[] | null = null;
  /** `page` recoge los toques; `covers`, lo que tapa el dado, de más a menos importante. */
  constructor(private readonly page: HTMLElement, private readonly canvas: HTMLCanvasElement, private readonly covers: HTMLElement[]) {
    this.r = new WebGLRenderer({ canvas, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    const sun = new DirectionalLight('#fff3da', 3); sun.position.set(-5, 8, 12); this.scene.add(new AmbientLight('#cfe0ff', 1.5), sun);
    const [hue, sat] = any(COLORS), cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, '#000c'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.mesh = new Mesh(this.m.geo, new MeshStandardMaterial({ map: texture(this.m, '20', hue, sat), roughness: .38, metalness: .12 })); this.shade = new Mesh(new CircleGeometry(1.5, 24), new MeshBasicMaterial({ map: new CanvasTexture(cv), transparent: true, depthWrite: false })); this.scene.add(this.shade, this.mesh);
    const v = corners(this.m), n = this.m.faces.map((f) => f.n); this.body = new Tumble(v, n, 1, 1); this.ghost = new Tumble(v, n, 1, 1); this.fit();
    // Entra desde un punto cualquiera, cada vez con otra cara arriba.
    this.body.p.set(rnd(Math.max(0, this.body.hw - R)), rnd(Math.max(0, this.body.hh - R)), REST + 2); this.body.q.set(rnd(1), rnd(1), rnd(1), rnd(1)).normalize(); this.launch(); canvas.classList.add('on');
    const o = { signal: this.off.signal }; page.addEventListener('pointerdown', (e) => { this.held = this.over(e); }, o); page.addEventListener('click', (e) => this.tap(e), o);
    page.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') page.style.cursor = this.over(e) ? 'pointer' : ''; }, o); addEventListener('devicemotion', (e) => this.motion(e), o);
    document.addEventListener('visibilitychange', () => this.run(), o); addEventListener('resize', () => { this.fit(); this.run(); }, o);
  }
  /** Encaja la cámara y las paredes en la página. El lienzo es un cuadrado que sigue al dado: pintar la pantalla entera gastaría mucho más. */
  private fit() {
    const w = document.documentElement.clientWidth || 1, h = innerHeight || 1; if (w === this.w && h === this.h) return; this.w = w; this.h = h; const unit = Math.min(54, Math.max(34, Math.min(w, h) / 11)); this.f = h / 2 / TAN;
    this.side = Math.ceil(unit * R * 4.6); this.r.setSize(this.side, this.side); this.cam.aspect = w / h; this.cam.position.z = this.f / unit + REST; this.body.resize(w / 2 / unit, h / 2 / unit);
  }
  /** Dónde se ve en la pantalla y con qué radio. */
  private spot(p: Vector3) { const k = this.f / (this.cam.position.z - p.z); return { x: this.w / 2 + p.x * k, y: this.h / 2 - p.y * k, r: R * k }; }
  /** El formulario siempre manda: lo que se toque encima no es para el dado. */
  private over(e: MouseEvent) { if ((e.target as Element).closest('form,a,button')) return false; const s = this.spot(this.body.p); return Math.hypot(e.clientX - s.x, e.clientY - s.y) < s.r * 1.1; }
  private tap(e: MouseEvent) {
    if (!this.held && !this.over(e)) return; this.held = false; unlock();
    // iOS solo deja pedir el sensor tras un toque.
    const M = (globalThis as { DeviceMotionEvent?: Motion }).DeviceMotionEvent; if (!this.still && !this.asked && typeof M?.requestPermission === 'function') { this.asked = true; void M.requestPermission().catch(() => {}); }
    this.launch();
  }
  /** Empujón al azar. Prueba unos cuantos antes de soltarlo para que no acabe escondido detrás del formulario; después, la física manda. */
  private launch() {
    const boxes = this.covers.map((x) => x.getBoundingClientRect()), t0 = performance.now(); let best: Parameters<Tumble['push']> | null = null, least = Infinity;
    for (let i = 0; i < 14 && least > .05 && (i < 5 || performance.now() - t0 < 50); i++) {
      const k: Parameters<Tumble['push']> = [Math.random() * 2 * Math.PI, 26 + Math.random() * 10, new Vector3(rnd(6), rnd(6), rnd(6)), 7]; this.ghost.copy(this.body).push(...k); this.ghost.settle(); const s = this.spot(this.ghost.p);
      const hid = boxes.reduce((n, b, j) => n + (Math.max(0, Math.min(s.x + s.r, b.right) - Math.max(s.x - s.r, b.left)) * Math.max(0, Math.min(s.y + s.r, b.bottom) - Math.max(s.y - s.r, b.top))) / (4 * s.r * s.r) / (1 + j * 2), 0);
      if (hid < least) { least = hid; best = k; }
    }
    if (this.still) { this.body.push(...best!); this.body.settle(); this.draw(); } else { this.body.push(...best!); this.run(); }
  }
  /** Dentro de un móvil que se agita, el dado va hacia el lado contrario. */
  private motion(e: DeviceMotionEvent) {
    const lin = e.acceleration?.x != null, a = lin ? e.acceleration! : e.accelerationIncludingGravity; if (this.still || document.hidden || a?.x == null) return;
    let v = [a.x, a.y ?? 0, a.z ?? 0]; if (!lin) { const g = (this.g = this.g ? this.g.map((x, i) => x * .9 + v[i] * .1) : v); v = v.map((x, i) => x - g[i]); }
    if (Math.hypot(...v) < (this.body.asleep ? 6 : 2.5)) return; // caminar no lo despierta
    const t = ((screen.orientation?.angle ?? 0) * Math.PI) / 180, k = -PUSH * Math.min(.05, e.interval > 1 ? e.interval / 1000 : e.interval || 1 / 60);
    this.body.nudge(new Vector3((v[0] * Math.cos(t) - v[1] * Math.sin(t)) * k, (v[0] * Math.sin(t) + v[1] * Math.cos(t)) * k, Math.abs(v[2] * k) * .5)); this.run();
  }
  private run() {
    cancelAnimationFrame(this.raf); this.last = 0; if (document.hidden) return;
    const tick = (t: number) => { const s = this.last ? (t - this.last) / 1000 : 0; this.last = t; this.body.advance(s, (v) => this.hit(v)); this.draw(); if (!this.body.asleep) this.raf = requestAnimationFrame(tick); };
    this.raf = requestAnimationFrame(tick);
  }
  private hit(v: number) { const t = performance.now(); if (t - this.rang < 45) return; this.rang = t; let mute = false; try { mute = localStorage.getItem('dados:mudo') === '1'; } catch { /* sin almacenamiento */ } if (!mute) knock(Math.min(1, Math.max(.05, (v - 2) / 26))); }
  private draw() {
    const { p, q, asleep } = this.body, d = this.canvas.dataset; this.mesh.position.copy(p); this.mesh.quaternion.copy(q);
    const up = p.z - REST; this.shade.position.set(p.x + .25 + up * .15, p.y - .3 - up * .2, .02); this.shade.material.opacity = Math.max(0, 1 - up * .15); this.shade.scale.setScalar(1.15 + up * .1); const s = this.spot(p), a = Math.round(s.x - this.side / 2), b = Math.round(s.y - this.side / 2);
    this.cam.setViewOffset(this.w, this.h, a, b, this.side, this.side); this.canvas.style.transform = `translate(${a}px,${b}px)`; this.r.render(this.scene, this.cam);
    d['state'] = asleep ? 'quieto' : 'rodando'; if (!asleep) return;
    const z = this.m.faces.map((f) => f.n.clone().applyQuaternion(q as Quaternion).z); Object.assign(d, { x: s.x.toFixed(1), y: s.y.toFixed(1), r: s.r.toFixed(1), face: this.m.labels[z.indexOf(Math.max(...z))] });
  }
  dispose() { cancelAnimationFrame(this.raf); this.off.abort(); this.page.style.cursor = ''; this.m.geo.dispose(); this.mesh.material.map?.dispose(); this.mesh.material.dispose(); this.shade.geometry.dispose(); this.shade.material.map?.dispose(); this.shade.material.dispose(); this.r.dispose(); }
}
