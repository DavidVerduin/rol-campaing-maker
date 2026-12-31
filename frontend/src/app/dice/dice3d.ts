import { AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, DirectionalLight, DodecahedronGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PerspectiveCamera, Quaternion, Scene, SRGBColorSpace, TetrahedronGeometry, Vector3, WebGLRenderer } from 'three';
import type { Die } from './model';
import { bounce } from './sector';

/** Dados 3D. No hay física: el servidor ya ha decidido el resultado y cada dado rueda hasta enseñar esa cara. */
interface Face { n: Vector3; c: Vector3; up: Vector3; right: Vector3; pts: [number, number][]; rad: number; }
export interface Model { geo: BufferGeometry; faces: Face[]; labels: string[]; }
type Kind = '4' | '6' | '8' | '10' | '12' | '20' | 'tens' | 'ones';
const FONT: Record<Kind, number> = { 4: .3, 6: .5, 8: .32, 10: .34, 12: .44, 20: .27, tens: .27, ones: .34 };

function kiteGeometry(r: number) {
  const c = Math.cos(Math.PI / 5), h = r * (1 - c) / (1 + c), ring = Array.from({ length: 10 }, (_, i) => new Vector3(r * Math.cos((i * Math.PI) / 5), r * Math.sin((i * Math.PI) / 5), i % 2 ? h : -h)), out: number[] = [];
  for (let i = 0; i < 10; i++) { const apex = new Vector3(0, 0, i % 2 ? -r : r), a = ring[(i + 9) % 10], b = ring[i], d = ring[(i + 1) % 10]; for (const p of [apex, a, b, apex, b, d]) out.push(p.x, p.y, p.z); }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(out, 3));
}
/** Agrupa los triángulos en caras y le da a cada una su trozo de textura con el número. */
export function model(kind: Kind): Model {
  const src = { 4: () => new TetrahedronGeometry(1.55), 6: () => new BoxGeometry(1.75, 1.75, 1.75), 8: () => new OctahedronGeometry(1.45), 12: () => new DodecahedronGeometry(1.35), 20: () => new IcosahedronGeometry(1.45), 10: () => kiteGeometry(1.45), tens: () => kiteGeometry(1.45), ones: () => kiteGeometry(1.45) }[kind]();
  const pos = (src.index ? src.toNonIndexed() : src).attributes['position'], groups: { n: Vector3; p: Vector3[] }[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos as any, i + k)), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.dot(a) < 0) n.negate();
    let g = groups.find((x) => x.n.dot(n) > .999); if (!g) groups.push((g = { n, p: [] }));
    for (const q of [a, b, c]) if (!g.p.some((x) => x.distanceTo(q) < .01)) g.p.push(q);
  }
  const faces = groups.map(({ n, p }): Face => {
    const c = p.reduce((s, q) => s.add(q), new Vector3()).divideScalar(p.length);
    const near = p.length === 4 && kind === '6' ? p[0].clone().add(p.slice(1).sort((x, y) => x.distanceTo(p[0]) - y.distanceTo(p[0]))[0]).multiplyScalar(.5) : p.length === 4 ? p.reduce((m, q) => (Math.abs(q.z) > Math.abs(m.z) ? q : m)) : p[0];
    const up = near.clone().sub(c).normalize(), right = up.clone().cross(n), pts = p.map((q) => { const v = q.clone().sub(c); return [v.dot(right), v.dot(up)] as [number, number]; }).sort((x, y) => Math.atan2(x[1], x[0]) - Math.atan2(y[1], y[0]));
    return { n, c, up, right, pts, rad: Math.max(...pts.map((x) => Math.hypot(...x))) };
  });
  // Como en un dado de verdad, las caras opuestas suman siempre lo mismo.
  const N = faces.length, num: number[] = Array(N).fill(0); let k = 1;
  faces.forEach((f, i) => { if (num[i]) return; const o = faces.findIndex((g) => g.n.dot(f.n) < -.99); num[i] = k; if (o >= 0) num[o] = N + 1 - k; k++; });
  const cols = Math.ceil(Math.sqrt(N)), rows = Math.ceil(N / cols), P: number[] = [], U: number[] = [], M: number[] = [];
  faces.forEach((f, i) => f.pts.forEach((a, j) => { const b = f.pts[(j + 1) % f.pts.length]; for (const [x, y] of [[0, 0], a, b]) {
    const v = f.c.clone().addScaledVector(f.right, x).addScaledVector(f.up, y); P.push(v.x, v.y, v.z); M.push(f.n.x, f.n.y, f.n.z);
    U.push(((i % cols) + .5 + x / (2 * f.rad)) / cols, 1 - (Math.floor(i / cols) + .5 - y / (2 * f.rad)) / rows);
  } }));
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new Float32BufferAttribute(M, 3)); geo.setAttribute('uv', new Float32BufferAttribute(U, 2));
  return { geo, faces, labels: num.map((v) => (kind === 'tens' ? `${v % 10}0` : kind === 'ones' ? `${v % 10}` : `${v}`)) };
}
export function texture(m: Model, kind: Kind, hue: number, sat: number) {
  const N = m.faces.length, cols = Math.ceil(Math.sqrt(N)), rows = Math.ceil(N / cols), S = 192, cv = document.createElement('canvas'); cv.width = cols * S; cv.height = rows * S;
  const g = cv.getContext('2d')!; g.fillStyle = `hsl(${hue} ${sat}% 36%)`; g.fillRect(0, 0, cv.width, cv.height); g.textAlign = 'center'; g.textBaseline = 'middle';
  m.faces.forEach((f, i) => {
    g.save(); g.translate(((i % cols) + .5) * S, (Math.floor(i / cols) + .5) * S);
    g.beginPath(); f.pts.forEach(([x, y]) => g.lineTo((x * S) / (2 * f.rad), (-y * S) / (2 * f.rad))); g.closePath(); g.lineWidth = 7; g.strokeStyle = `hsl(${hue} ${sat}% 62%)`; g.stroke();
    const l = m.labels[i], size = FONT[kind] * S; g.fillStyle = '#fff8e6'; g.font = `700 ${size}px Alegreya, Georgia, serif`; const box = g.measureText(l); g.fillText(l, 0, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2 - 0);
    if (N > 6 && (l === '6' || l === '9')) g.fillRect(-size * .22, size * .4, size * .44, 5);
    g.restore();
  });
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
const out = (x: number) => 1 - (1 - x) ** 3;
interface Moving { o: Mesh; sh: Mesh; mat: MeshStandardMaterial; from: Vector3; to: Vector3; q: Quaternion; axis: Vector3; turns: number; t0: number; dur: number; drop: boolean; hits: number[]; /** Recorrido propio, en vez de la recta de `from` a `to`. */ path?: (e: number) => { x: number; y: number }; }

export class DiceScene {
  private readonly r: WebGLRenderer; private readonly scene = new Scene(); private readonly cam = new PerspectiveCamera(30, 1, 1, 60); private readonly stage = new Group();
  private readonly models = new Map<Kind, Model>(); private readonly tex = new Map<string, CanvasTexture>(); private list: Moving[] = []; private raf = 0;
  private readonly shadow = new CircleGeometry(1.5, 24); private readonly blob: CanvasTexture;
  constructor(private readonly canvas: HTMLCanvasElement) {
    this.r = new WebGLRenderer({ canvas, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.cam.position.z = 24;
    const sun = new DirectionalLight('#fff3da', 3); sun.position.set(-5, 8, 12); this.scene.add(new AmbientLight('#cfe0ff', 1.5), sun, this.stage);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, '#000c'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); this.blob = new CanvasTexture(cv);
  }
  /** Lanza los dados. `hit` avisa de cada golpe contra la mesa (0 a 1); `pace` menor que 1 los acelera. Devuelve cuánto dura, en ms. */
  roll(dice: Die[], color: { hue: number; sat: number }, hit: (force: number) => void, pace = 1) {
    this.clear();
    const items = dice.flatMap((d): { kind: Kind; label: string; drop: boolean }[] => { const drop = !!d.drop; return d.d === 100 ? [{ kind: 'tens', label: `${Math.floor((d.v % 100) / 10)}0`, drop }, { kind: 'ones', label: `${d.v % 10}`, drop }] : [{ kind: `${d.d}` as Kind, label: `${d.v}`, drop }]; });
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    const H = 2 * 24 * Math.tan(Math.PI / 12), W = H * this.cam.aspect, gap = 3.1, free = Math.max(.5, (h - 105) / h); let cols = 1, k = 0;
    for (let c = 1; c <= items.length; c++) { const s = Math.min(1, (W * .92) / (c * gap), (H * free * .95) / (Math.ceil(items.length / c) * gap)); if (s > k + .001) { k = s; cols = c; } }
    this.stage.scale.setScalar(k); this.stage.position.y = (H * (1 - free)) / 2; // deja sitio abajo para el resultado
    const rows = Math.ceil(items.length / cols), now = performance.now(), side = Math.random() < .5 ? -1 : 1; let max = 0;
    items.forEach((it, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, items.length - row * cols), to = new Vector3(((i % cols) - (inRow - 1) / 2) * gap, ((rows - 1) / 2 - row) * gap, 0), from = new Vector3((side * W * .65) / k, (-H * (.35 + Math.random() * .4)) / k, 0);
      const dur = (1050 + Math.random() * 350 + Math.min(300, i * 25)) * pace, axis = new Vector3(Math.random() - .5, side + (Math.random() - .5), Math.random() - .5).normalize(); max = Math.max(max, dur);
      this.list.push({ ...this.die(it.kind, it.label, color), from, to, axis, turns: 9 + Math.random() * 7, t0: now, dur, drop: it.drop });
    });
    this.play(hit, [4.5, 2.4, .9, .25]); return max;
  }
  /** Un d20 por sector: rueda y rebota en las paredes del suyo, que no se ven. Centros y medidas, en píxeles del lienzo. */
  apart(dice: { v: number; hue: number; sat: number; x: number; y: number }[], cell: { a: number; b: number; size: number }, hit: (force: number) => void) {
    this.clear();
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    const px = (2 * 24 * Math.tan(Math.PI / 12)) / h, k = Math.min(1.3, (cell.size * .27 * px) / 1.45), u = px / k, a = (cell.a * u) / 2 - 1.55, b = (cell.b * u) / 2 - 1.55, now = performance.now(); let max = 0;
    this.stage.scale.setScalar(k); this.stage.position.y = 0;
    for (const d of dice) {
      const at = new Vector3(d.x * u, d.y * u, 0), angle = Math.random() * Math.PI * 2, dist = 5 + Math.random() * 3 + (a + b) * 2.5, dur = 1350 + Math.random() * 450, axis = new Vector3(-Math.sin(angle), Math.cos(angle), Math.random() - .5).normalize(); max = Math.max(max, dur);
      this.list.push({ ...this.die('20', `${d.v}`, d), from: at, to: at, axis, turns: 8 + Math.random() * 5, t0: now, dur, drop: false, path: (e) => { const p = bounce(e, a, b, angle, dist); return { x: at.x + p.x, y: at.y + p.y }; } });
    }
    this.play(hit, [1.5, .8, .3, .1]); return max;
  }
  private die(kind: Kind, label: string, color: { hue: number; sat: number }) {
    let m = this.models.get(kind); if (!m) this.models.set(kind, (m = model(kind)));
    const tk = `${kind}:${color.hue}:${color.sat}`; let t = this.tex.get(tk); if (!t) this.tex.set(tk, (t = texture(m, kind, color.hue, color.sat)));
    const mat = new MeshStandardMaterial({ map: t, roughness: .38, metalness: .12, transparent: true }), o = new Mesh(m.geo, mat), sh = new Mesh(this.shadow, new MeshBasicMaterial({ map: this.blob, transparent: true, depthWrite: false }));
    const f = m.faces[Math.max(0, m.labels.indexOf(label))], q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(f.right, f.up, f.n)).invert().premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (Math.random() - .5) * .7)).premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, .6, 0).normalize(), -.16));
    this.stage.add(sh, o); return { o, sh, mat, q, hits: [.35, .62, .82].map((x) => x + (Math.random() - .5) * .04) };
  }
  /** Anima lo que haya en la lista. `jump` es la altura de cada bote. */
  private play(hit: (force: number) => void, jump: number[]) {
    const tick = () => {
      const t = performance.now(); let busy = false;
      for (const d of this.list) {
        const x = Math.min(1, (t - d.t0) / d.dur), e = out(x); if (x < 1 || t - d.t0 < d.dur + 250) busy = true;
        // Cada bote es una parábola más baja que la anterior.
        const cuts = [0, ...d.hits, 1]; let z = 0; for (let j = 0; j < 4; j++) if (x >= cuts[j] && x < cuts[j + 1]) { const u = (x - cuts[j]) / (cuts[j + 1] - cuts[j]); z = 4 * u * (1 - u) * jump[j]; if (j === 0) z += (1 - u) * jump[0] / 3; }
        if (d.path) { const p = d.path(e), s = 1 - (z * this.stage.scale.x) / 24; d.o.position.set(p.x * s, p.y * s, z); } else { d.o.position.lerpVectors(d.from, d.to, e); d.o.position.z = z; } // `s` compensa la perspectiva: al botar no se sale de su sector
         d.o.quaternion.copy(d.q).premultiply(new Quaternion().setFromAxisAngle(d.axis, (1 - e) * d.turns));
        d.sh.position.set(d.o.position.x + .25 + z * .15, d.o.position.y - .3 - z * .2, -1.6); (d.sh.material as MeshBasicMaterial).opacity = 1 - z * .14; d.sh.scale.setScalar(1.15 + z * .12);
        if (d.drop && x === 1) d.mat.opacity = Math.max(.28, 1 - (t - d.t0 - d.dur) / 250);
      }
      this.r.render(this.scene, this.cam); this.raf = busy ? requestAnimationFrame(tick) : 0;
    };
    tick();
    this.list.slice(0, 8).forEach((d) => d.hits.forEach((x, j) => this.timers.push(setTimeout(() => hit([1, .6, .3][j]), x * d.dur))));
  }
  private timers: any[] = [];
  clear() { cancelAnimationFrame(this.raf); this.timers.forEach(clearTimeout); this.timers = []; for (const d of this.list) { this.stage.remove(d.o, d.sh); d.mat.dispose(); (d.sh.material as MeshBasicMaterial).dispose(); } this.list = []; }
  dispose() { this.clear(); this.models.forEach((m) => m.geo.dispose()); this.tex.forEach((t) => t.dispose()); this.blob.dispose(); this.shadow.dispose(); this.r.dispose(); }
}
