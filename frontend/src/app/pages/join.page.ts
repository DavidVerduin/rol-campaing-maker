import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { get, now, post } from '../core/api';
import { Toast } from '../core/toast';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-join', imports: [Topbar, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar/><main class="page" style="max-width:560px">
    @if (inv(); as i) { <section class="panel"><p class="muted">{{ i.dmName }} te invita a jugar</p><h1>{{ i.name }}</h1><p style="white-space:pre-wrap">{{ i.description }}</p><button class="btn primary" (click)="join()">{{ i.joined ? 'Entrar en la campaña' : 'Unirme a la campaña' }}</button></section> }
    @if (error()) { <div class="empty"><p>{{ error() }}</p><p class="small">Pide a tu Dungeon Master un enlace nuevo.</p><a class="btn" routerLink="/">Ir a mis campañas</a></div> }</main>`,
})
export class JoinPage implements OnInit {
  readonly code = input.required<string>(); readonly inv = signal<any>(null); readonly error = signal('');
  private readonly router = inject(Router); private readonly toast = inject(Toast);
  async ngOnInit() { try { const u = `/invites/${this.code()}`; this.inv.set(now(u) ?? await get(u)); } catch (e: any) { this.error.set(e.message); } }
  async join() { const r = await this.toast.try(() => post(`/invites/${this.code()}`)); if (r) this.router.navigate(['/campana', r.id]); }
}
