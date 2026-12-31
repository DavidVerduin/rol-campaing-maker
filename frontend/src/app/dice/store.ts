import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Toast } from '../core/toast';
import { Mesa } from '../mesa/store';
import { Roll } from './model';
type Mode = '' | 'adv' | 'dis';
import { unlock } from './sound';

const read = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const save = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* sin almacenamiento */ } };

export const SIDES = [4, 6, 8, 10, 12, 20, 100];

@Injectable()
export class Dice {
  private readonly m = inject(Mesa); private readonly toast = inject(Toast);
  readonly log = signal<Roll[]>([]); readonly muted = signal(read('dados:mudo')); readonly secret = signal(read('dados:secreto'));
  /** Bandeja: vive aquí para poder tirarla (al sacudir) aunque su pestaña esté cerrada. */
  readonly pool = signal<Record<number, number>>({}); readonly mod = signal(0); readonly mode = signal<'' | 'adv' | 'dis'>('');
  readonly any = computed(() => Object.keys(this.pool()).length > 0);
  readonly expr = computed(() => (this.any() ? SIDES.filter((d) => this.pool()[d]).map((d) => `${this.pool()[d]}d${d}`).join('+') : '1d20') + (this.mod() ? (this.mod() > 0 ? '+' : '') + this.mod() : ''));
  /** Personaje en cuyo nombre se tira la bandeja. */
  as: () => string | null = () => null;
  /** Lo registra el escenario: anima la tirada y avisa cuando se puede enseñar el resultado. */
  show: (r: Roll) => Promise<void> = async () => {};
  /** También lo registra el escenario: vuelve a enseñar un resultado que ha cambiado, sin dados. */
  again: (r: Roll) => void = () => {};
  /** Combate fácil: lo registra la pantalla que cuenta el ataque por pasos. */
  tell: (r: Roll) => Promise<void> = async () => {};
  private readonly newer = signal<Record<number, Roll>>({});
  latest(r: Roll) { return this.newer()[r.id] ?? r; }
  constructor() {
    this.m.listen('state', (s) => this.log.set(s.rolls ?? []));
    this.m.listen('roll', async ({ roll }) => { await (roll.steps ? this.tell(roll) : this.show(roll)); this.log.update((l) => (l.some((x) => x.id === roll.id) ? l : [this.latest(roll), ...l].sort((a, b) => b.id - a.id).slice(0, 30))); });
    // El DM ha decidido sobre un ataque ya tirado. Puede llegar mientras aquí los dados aún ruedan.
    this.m.listen('rolled', ({ roll }) => { this.newer.update((l) => ({ ...l, [roll.id]: roll })); const old = this.log().find((x) => x.id === roll.id); this.log.update((l) => l.map((x) => (x === old ? roll : x)));
      if (old?.hits?.some((h, i) => (h.hit === null && roll.hits[i].hit !== null) || (h.save?.ok === null && roll.hits[i].save.ok !== null))) this.again(roll); }); // no se sabía si acertaba o si se salvaba y ya se sabe
    this.m.listen('notice', (n) => this.toast.show(n.text));
    this.m.listen('error', (e) => this.toast.show(e.error, true));
    addEventListener('pointerdown', unlock); inject(DestroyRef).onDestroy(() => removeEventListener('pointerdown', unlock));
  }
  roll(r: { label?: string; expr: string; mode?: '' | 'adv' | 'dis'; crit?: boolean; attack?: string }, as?: string | null) {
    unlock(); if (!this.m.send({ t: 'roll', label: r.label ?? '', expr: r.expr, mode: r.mode ?? '', crit: r.crit, attack: r.attack, as, secret: this.secret(), init: r.label === 'Iniciativa' })) this.toast.show('Sin conexión: no se ha tirado', true);
  }
  attack(as: string, list: { i: number; attack: string; target: string }[], mode: Mode) { unlock(); if (!this.m.send({ t: 'attack', as, list, mode, secret: this.secret() })) this.toast.show('Sin conexión: no se ha atacado', true); }
  /** Solo el DM: aplica el ataque, lo descarta, lo deshace o dice si el objetivo se salva. */
  damage(l: { roll: number; i: number }[], how: { skip?: boolean; undo?: true; save?: boolean }) { if (!this.m.send({ t: 'damage', list: l.map(({ roll, i }) => ({ roll, i })), ...how })) this.toast.show('Sin conexión: no se ha cambiado la vida', true); }
  clearCup() { this.pool.set({}); this.mod.set(0); this.mode.set(''); }
  /** Tras tirar se vacía: lo normal es que la siguiente tirada sea otra. */
  rollCup() { this.roll({ expr: this.expr(), mode: !this.any() || this.pool()[20] ? this.mode() : '' }, this.as()); this.clearCup(); }
  mute(v = !this.muted()) { this.muted.set(v); save('dados:mudo', v); }
  setSecret(v: boolean) { this.secret.set(v); save('dados:secreto', v); }
}
