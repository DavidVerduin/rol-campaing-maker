import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Toast {
  readonly items = signal<{ id: number; text: string; bad: boolean }[]>([]);
  private n = 0;
  show(text: string, bad = false) {
    const id = ++this.n;
    this.items.update((l) => [...l.slice(-2), { id, text, bad }]);
    setTimeout(() => this.items.update((l) => l.filter((x) => x.id !== id)), bad ? 6000 : 3000);
  }
  /** Ejecuta una acción y muestra el error si falla. Devuelve undefined en ese caso. */
  async try<T>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> {
    try { const r = await fn(); if (ok) this.show(ok); return r; }
    catch (e: any) { this.show(e?.message || 'Algo ha fallado', true); return undefined; }
  }
}
