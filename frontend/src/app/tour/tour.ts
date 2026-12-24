import { inject, Injectable, signal } from '@angular/core';
import { patch } from '../core/api';
import { Session } from '../core/session';
import { Step, TourId, TOURS } from './steps';

const shown = (s: string) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length);

/** Qué tutorial está en marcha. Lo ya visto se guarda en la cuenta, para no repetirlo en otro dispositivo. */
@Injectable({ providedIn: 'root' })
export class Tour {
  private readonly session = inject(Session);
  readonly id = signal<TourId | null>(null); readonly steps = signal<Step[]>([]); readonly i = signal(0);
  /** Lo propone solo la primera vez, y espera a que la pantalla esté montada. */
  offer(id: TourId) { setTimeout(() => { if (this.id() !== id && !this.session.user()?.tours.includes(id) && !document.querySelector('dialog[open]')) this.open(id, 0); }, 500); }
  /** Lo ha pedido la persona: sin pregunta previa. */
  start(id: TourId) { this.open(id, 1); this.seen([id]); }
  private open(id: TourId, i: number) { this.steps.set(TOURS[id].filter((s) => !s.at || shown(s.tab ?? s.at))); this.i.set(i); this.id.set(id); }
  begin() { this.seen([this.id()!]); this.i.set(1); }
  close(all = false) { const id = this.id(); this.id.set(null); if (id) this.seen(all ? (Object.keys(TOURS) as TourId[]) : [id]); }
  /** Al salir de la pantalla. Si aún no se había contestado, se volverá a ofrecer. */
  leave(id: TourId) { if (this.id() === id) this.id.set(null); }
  private seen(ids: TourId[]) {
    const u = this.session.user(); if (!u) return; const tours = [...new Set([...u.tours, ...ids])]; if (tours.length === u.tours.length) return;
    this.session.user.set({ ...u, tours }); patch('/auth/me', { tours }).catch(() => {}); // si falla, como mucho se ofrecerá otra vez
  }
}
