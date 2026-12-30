import { Quaternion, Vector3 } from 'three';

/** Radio del d20 (centro a vértice) y altura de su centro cuando descansa sobre una cara. */
export const R = 1.45, REST = R * .7947;
const DT = 1 / 240, G = 34, INERTIA = .29 * R * R, SLOP = .01, MAX = 60;
const FLOOR = { bounce: .5, grip: .18 }, WALL = { bounce: .62, grip: .12 };
interface Contact { n: Vector3; r: Vector3; k: number; back: number; j: number; t: Vector3; grip: number; pen: number; }

/**
 * Un d20 suelto sobre una mesa con cuatro paredes: choca por sus vértices, resbala, rueda y se para sobre una cara.
 * El icosaedro tiene la misma inercia en todos los ejes, así que basta un número. El suelo es z = 0 y las paredes, ±hw y ±hh.
 * Con el mismo empujón hace siempre lo mismo: eso permite mirar antes dónde acabaría.
 */
export class Tumble {
  readonly p = new Vector3(0, 0, REST); readonly v = new Vector3(); readonly q = new Quaternion(); readonly w = new Vector3(); asleep = true;
  private calm = 0; private left = 0;
  constructor(private readonly verts: Vector3[], private readonly faces: Vector3[], public hw: number, public hh: number) {}
  copy(o: Tumble) { this.p.copy(o.p); this.v.copy(o.v); this.q.copy(o.q); this.w.copy(o.w); this.hw = o.hw; this.hh = o.hh; this.asleep = o.asleep; this.calm = o.calm; this.left = o.left; return this; }
  /** Sale rodando hacia `angle`. `twist` añade un giro que no es el de rodar, para que no caiga siempre igual. */
  push(angle: number, speed: number, twist: Vector3, hop = 9) { this.v.set(Math.cos(angle) * speed, Math.sin(angle) * speed, hop); this.w.set(-this.v.y / R, this.v.x / R, 0).add(twist); this.wake(); }
  /** Suma velocidad: una sacudida o una pared que empuja. */
  nudge(dv: Vector3) { this.v.add(dv).clampLength(0, MAX); this.w.add(new Vector3(-dv.y, dv.x, 0).multiplyScalar(.5 / R)).clampLength(0, MAX / R); this.wake(); }
  private wake() { this.asleep = false; this.calm = 0; }
  /** Cambia la habitación. Si el dado queda fuera, la pared lo empuja hacia dentro. */
  resize(hw: number, hh: number) {
    this.hw = hw; this.hh = hh; const x = Math.max(0, hw - R), y = Math.max(0, hh - R), dx = Math.min(x, Math.max(-x, this.p.x)) - this.p.x, dy = Math.min(y, Math.max(-y, this.p.y)) - this.p.y;
    if (dx || dy) { this.p.x += dx; this.p.y += dy; this.nudge(new Vector3(Math.sign(dx) * 14, Math.sign(dy) * 14, 5)); }
  }
  /** Avanza `s` segundos en pasos fijos. `hit` recibe la velocidad de cada golpe. */
  advance(s: number, hit?: (speed: number) => void) { this.left = Math.min(this.left + s, .1); while (this.left >= DT && !this.asleep) { this.left -= DT; this.step(hit); } }
  /** Lo lleva hasta que se para. Devuelve los segundos que ha tardado. */
  settle(max = 12) { let n = 0; for (; !this.asleep && n < max / DT; n++) this.step(); return n * DT; }

  private readonly a = new Vector3(); private readonly b = new Vector3();
  private at(r: Vector3) { return this.a.copy(this.w).cross(r).add(this.v); }
  private hitBy(r: Vector3, j: Vector3) { this.v.add(j); this.w.addScaledVector(this.b.copy(r).cross(j), 1 / INERTIA); }
  private step(hit?: (speed: number) => void) {
    this.v.z -= G * DT; const list: Contact[] = []; let loud = 0;
    for (const u of this.verts) {
      const r = u.clone().applyQuaternion(this.q), x = this.p.x + r.x, y = this.p.y + r.y, z = this.p.z + r.z;
      const add = (nx: number, ny: number, nz: number, pen: number, m: typeof WALL) => { if (pen < 0) return; const n = new Vector3(nx, ny, nz), vn = this.at(r).dot(n); loud = Math.max(loud, -vn); list.push({ n, r, pen, grip: m.grip, k: 1 + this.b.copy(r).cross(n).lengthSq() / INERTIA, back: vn < -2.5 ? -vn * m.bounce : 0, j: 0, t: new Vector3() }); };
      add(0, 0, 1, -z, FLOOR); add(-1, 0, 0, x - this.hw, WALL); add(1, 0, 0, -this.hw - x, WALL); add(0, -1, 0, y - this.hh, WALL); add(0, 1, 0, -this.hh - y, WALL);
    }
    for (let i = 0; i < 8 && list.length; i++) for (const c of list) {
      const was = c.j; c.j = Math.max(0, was + (c.back - this.at(c.r).dot(c.n)) / c.k); this.hitBy(c.r, c.n.clone().multiplyScalar(c.j - was));
      // Rozamiento: frena lo que resbala, hasta el límite de lo que aprieta.
      const s = this.at(c.r).clone(); s.addScaledVector(c.n, -s.dot(c.n)); const l = s.length(); if (l < 1e-6) continue;
      const old = c.t.clone(), k = 1 + this.b.copy(c.r).cross(s).lengthSq() / (l * l * INERTIA); c.t.addScaledVector(s, -1 / k).clampLength(0, c.grip * c.j); this.hitBy(c.r, c.t.clone().sub(old));
    }
    if (loud > 2.5) hit?.(loud);
    this.v.multiplyScalar(1 - .08 * DT); this.w.multiplyScalar(1 - .1 * DT);
    this.p.addScaledVector(this.v, DT); const h = DT / 2; this.q.set(this.q.x + h * (this.w.x * this.q.w + this.w.y * this.q.z - this.w.z * this.q.y), this.q.y + h * (this.w.y * this.q.w + this.w.z * this.q.x - this.w.x * this.q.z), this.q.z + h * (this.w.z * this.q.w + this.w.x * this.q.y - this.w.y * this.q.x), this.q.w - h * (this.w.x * this.q.x + this.w.y * this.q.y + this.w.z * this.q.z)).normalize();
    // Lo que se haya hundido sale poco a poco, sin ganar velocidad.
    const deep = new Map<string, Contact>(); for (const c of list) { const key = `${c.n.x}${c.n.y}${c.n.z}`; if (c.pen > (deep.get(key)?.pen ?? SLOP)) deep.set(key, c); } for (const c of deep.values()) this.p.addScaledVector(c.n, (c.pen - SLOP) * .25);
    this.calm = this.v.lengthSq() < .12 && this.w.lengthSq() < .12 ? this.calm + DT : 0;
    if (this.calm > .2) this.rest();
  }
  /** Cara de abajo, si está plana contra el suelo. */
  private rest() {
    const n = this.faces.map((f) => f.clone().applyQuaternion(this.q)).reduce((a, b) => (b.z < a.z ? b : a));
    if (n.z > -.995) { this.nudge(new Vector3(-Math.sign(this.p.x || 1) * 3, -Math.sign(this.p.y || 1) * 3, 4)); return; } // apoyado de canto contra una pared
    this.q.premultiply(new Quaternion().setFromUnitVectors(n, new Vector3(0, 0, -1))).normalize(); this.p.z = REST; this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.asleep = true; this.left = 0;
  }
}
