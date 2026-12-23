import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Session } from '../core/session';

@Component({
  selector: 'page-auth', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main><div class="hero"><img src="favicon.svg" alt="" width="72" height="72"><h1>Mesa de Rol</h1><p class="muted">Prepara la aventura. Reúne al grupo. Tira los dados.</p></div>
    <form class="panel" (ngSubmit)="send()">
      <h2>{{ signup() ? 'Crear cuenta' : 'Entrar' }}</h2>
      @if (invite()) { <p class="small">Te han invitado a una campaña. {{ signup() ? 'Crea tu cuenta' : 'Entra' }} para unirte.</p> }
      <label class="field"><span>Usuario</span><input name="u" [(ngModel)]="username" autocomplete="username" autocapitalize="none" required></label>
      @if (signup()) { <label class="field"><span>Nombre que verán los demás</span><input name="d" [(ngModel)]="displayName" autocomplete="nickname"></label> }
      <label class="field"><span>Contraseña{{ signup() ? ' (mínimo 8 caracteres)' : '' }}</span><input name="p" type="password" [(ngModel)]="password" [autocomplete]="signup() ? 'new-password' : 'current-password'" required></label>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <button class="btn primary" [disabled]="busy()">{{ signup() ? 'Crear cuenta' : 'Entrar' }}</button>
      @if (canSignup()) { <button class="btn ghost" type="button" (click)="signup.set(!signup()); error.set('')">{{ signup() ? 'Ya tengo cuenta' : 'Crear una cuenta nueva' }}</button> }
      @else { <p class="small muted">El registro está cerrado. Pide un enlace de invitación a tu Dungeon Master.</p> }
    </form></main>`,
  styles: `main{min-height:100dvh;display:grid;gap:2rem;align-content:center;justify-content:center;grid-template-columns:min(380px,calc(100vw - 2rem));padding:2rem 0;background:radial-gradient(ellipse at 50% 20%,#27443c,var(--felt) 65%)}
    .hero{display:grid;gap:.5rem;justify-items:center;text-align:center} @media(min-width:900px){main{grid-template-columns:380px 380px;align-items:center;gap:5rem}.hero{justify-items:start;text-align:left}h1{font-size:3.4rem}}`,
})
export class AuthPage {
  private readonly s = inject(Session); private readonly router = inject(Router);
  readonly volver = input<string>();
  readonly invite = computed(() => /^\/unirse\/([\w-]+)/.exec(this.volver() ?? '')?.[1]);
  readonly canSignup = computed(() => this.s.registrationOpen() || !!this.invite());
  readonly signup = signal(false); readonly error = signal(''); readonly busy = signal(false);
  username = ''; displayName = ''; password = '';
  constructor() { this.s.load().then(() => { if (this.s.user()) this.go(); else if (this.invite()) this.signup.set(true); }).catch(() => {}); }
  private go() { const v = this.volver(); this.router.navigateByUrl(v && /^\/(?!\/)/.test(v) ? v : '/'); }
  async send() {
    this.busy.set(true); this.error.set('');
    try {
      if (this.signup()) await this.s.register({ username: this.username, displayName: this.displayName || this.username, password: this.password, invite: this.invite() });
      else await this.s.login(this.username, this.password);
      this.go();
    } catch (e: any) { this.error.set(e.message); } finally { this.busy.set(false); }
  }
}
