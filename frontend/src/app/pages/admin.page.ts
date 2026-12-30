import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { get, now, patch } from '../core/api';
import { Session } from '../core/session';
import { Toast } from '../core/toast';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-admin', imports: [Topbar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar back="/" heading="Administración"/>@if (data(); as d) {<main class="page">
    <section class="panel"><h2>Registro</h2><label class="check"><input type="checkbox" [checked]="d.registrationOpen" (change)="reg($any($event.target).checked)">Cualquiera puede crear una cuenta</label>
      <p class="small muted">Si lo cierras, solo podrá registrarse quien tenga un enlace de invitación a una campaña.</p></section>
    <section class="panel"><h2>Usuarios ({{ d.users.length }})</h2>
      @for (u of d.users; track u.id) { <div class="u" [class.off]="u.disabled">
        <div class="grow"><b>{{ u.displayName }}</b> @if (u.role === 'admin') { <span class="badge brass">admin</span> } @if (u.disabled) { <span class="badge">desactivado</span> }<div class="small muted ell">{{ u.username }} · {{ mb(u.usedBytes) }} MB usados</div></div>
        <label class="q small"><span class="muted">Cuota (MB)</span><input type="number" min="0" [value]="u.quotaMb ?? ''" [placeholder]="d.defaultQuotaMb" (change)="quota(u, $any($event.target).value)" [attr.aria-label]="'Cuota en MB de ' + u.displayName"></label>
        @if (u.id !== s.user()?.id) { <button class="btn" [class.danger]="!u.disabled" (click)="toggle(u)">{{ u.disabled ? 'Activar' : 'Desactivar' }}</button> }
      </div> }</section></main>}`,
  styles: `.u{display:flex;flex-wrap:wrap;gap:.8rem;align-items:center;border-top:1px solid var(--line);padding-top:.8rem} .u .grow{flex:1 1 220px} .u.off b{opacity:.6} .q{display:flex;align-items:center;gap:.5rem} .q input{width:100px}`,
})
export class AdminPage {
  readonly s = inject(Session); private readonly toast = inject(Toast); readonly data = signal<any>(null);
  constructor() { this.load(); }
  load() { return this.toast.try(async () => this.data.set(now('/admin') ?? await get('/admin'))); }
  mb(b: number) { return Math.round(b / 104857.6) / 10; }
  async reg(v: boolean) { await this.toast.try(() => patch('/admin/settings', { registrationOpen: v }), v ? 'Registro abierto' : 'Registro cerrado'); this.load(); }
  async quota(u: any, v: string) { await this.toast.try(() => patch(`/admin/users/${u.id}`, { quotaMb: v === '' ? null : Number(v) }), 'Cuota guardada'); this.load(); }
  async toggle(u: any) { await this.toast.try(() => patch(`/admin/users/${u.id}`, { disabled: !u.disabled })); this.load(); }
}
