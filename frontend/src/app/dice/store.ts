import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Toast } from '../core/toast';
import { Mesa } from '../mesa/store';
import { Roll } from './model';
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
  constructor() {
    this.m.listen('state', (s) => this.log.set(s.rolls ?? []));
    this.m.listen('roll', async ({ roll }) => { await this.show(roll); this.log.update((l) => (l.some((x) => x.id === roll.id) ? l : [roll, ...l].sort((a, b) => b.id - a.id).slice(0, 30))); });
    this.m.listen('notice', (n) => this.toast.show(n.text));
    this.m.listen('error', (e) => this.toast.show(e.error, true));
    addEventListener('pointerdown', unlock); inject(DestroyRef).onDestroy(() => removeEventListener('pointerdown', unlock));
  }
  roll(r: { label?: string; expr: string; mode?: '' | 'adv' | 'dis'; crit?: boolean; attack?: string }, as?: string | null) {
    unlock(); if (!this.m.send({ t: 'roll', label: r.label ?? '', expr: r.expr, mode: r.mode ?? '', crit: r.crit, attack: r.attack, as, secret: this.secret(), init: r.label === 'Iniciativa' })) this.toast.show('Sin conexión: no se ha tirado', true);
  }
  clearCup() { this.pool.set({}); this.mod.set(0); this.mode.set(''); }
  /** Tras tirar se vacía: lo normal es que la siguiente tirada sea otra. */
  rollCup() { this.roll({ expr: this.expr(), mode: !this.any() || this.pool()[20] ? this.mode() : '' }, this.as()); this.clearCup(); }
  mute(v = !this.muted()) { this.muted.set(v); save('dados:mudo', v); }
  setSecret(v: boolean) { this.secret.set(v); save('dados:secreto', v); }
}
