import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { get, patch, post } from './api';

export interface User { id: string; username: string; displayName: string; role: 'admin' | 'user'; /** Tutoriales vistos o rechazados. */ tours: string[]; /** Paleta y fondo que ha elegido. */ theme: string; backdrop: string; }

@Injectable({ providedIn: 'root' })
export class Session {
  readonly user = signal<User | null>(null);
  readonly registrationOpen = signal(true);
  private loaded?: Promise<void>;

  load() {
    return (this.loaded ??= get('/auth/session').then((s) => { this.user.set(s.user); this.registrationOpen.set(s.registrationOpen); })
      .catch((e) => { this.loaded = undefined; throw e; }));
  }
  async login(username: string, password: string) { this.user.set((await post('/auth/login', { username, password })).user); }
  async register(b: { username: string; displayName: string; password: string; invite?: string }) { this.user.set((await post('/auth/register', b)).user); }
  async update(b: object) { this.user.set((await patch('/auth/me', b)).user); }
  async logout() { await post('/auth/logout'); location.href = '/entrar'; }
}

export const authGuard: CanActivateFn = async (_r, state) => {
  const s = inject(Session), router = inject(Router);
  await s.load().catch(() => {});
  return s.user() ? true : router.createUrlTree(['/entrar'], { queryParams: state.url === '/' ? {} : { volver: state.url } });
};
export const adminGuard: CanActivateFn = () => inject(Session).user()?.role === 'admin' || inject(Router).createUrlTree(['/']);
