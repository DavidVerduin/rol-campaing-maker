import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Toast } from '../core/toast';
import { Mesa } from '../mesa/store';
import { Roll } from './model';
import { unlock } from './sound';

const read = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const save = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* sin almacenamiento */ } };

@Injectable()
export class Dice {
  private readonly m = inject(Mesa); private readonly toast = inject(Toast);
  readonly log = signal<Roll[]>([]); readonly muted = signal(read('dados:mudo')); readonly secret = signal(read('dados:secreto'));
  /** Lo registra el escenario: anima la tirada y avisa cuando se puede enseñar el resultado. */
  show: (r: Roll) => Promise<void> = async () => {};
  constructor() {
    this.m.listen('state', (s) => this.log.set(s.rolls ?? []));
    this.m.listen('roll', async ({ roll }) => { await this.show(roll); this.log.update((l) => (l.some((x) => x.id === roll.id) ? l : [roll, ...l].sort((a, b) => b.id - a.id).slice(0, 30))); });
    this.m.listen('error', (e) => this.toast.show(e.error, true));
    addEventListener('pointerdown', unlock); inject(DestroyRef).onDestroy(() => removeEventListener('pointerdown', unlock));
  }
  roll(r: { label?: string; expr: string; mode?: '' | 'adv' | 'dis' }, as?: string | null) {
    unlock(); if (!this.m.send({ t: 'roll', label: r.label ?? '', expr: r.expr, mode: r.mode ?? '', as, secret: this.secret(), init: r.label === 'Iniciativa' })) this.toast.show('Sin conexión: no se ha tirado', true);
  }
  mute(v = !this.muted()) { this.muted.set(v); save('dados:mudo', v); }
  setSecret(v: boolean) { this.secret.set(v); save('dados:secreto', v); }
}
