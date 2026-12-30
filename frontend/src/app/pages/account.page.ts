import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Session } from '../core/session';
import { Toast } from '../core/toast';
import { Icon } from '../ui/icon';
import { Library } from '../ui/library';
import { LookPicker } from '../ui/look-picker';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-account', imports: [FormsModule, Topbar, Icon, Library, LookPicker], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar back="/" heading="Mi cuenta"/><main class="page" style="max-width:560px">
    <form class="panel" (ngSubmit)="save()"><h2>Perfil</h2><p class="muted">Usuario: {{ s.user()?.username }}</p>
      <label class="field"><span>Nombre que verán los demás</span><input name="d" [(ngModel)]="name" maxlength="40" required></label><button class="btn primary">Guardar nombre</button></form>
    <section class="panel"><h2>Aspecto</h2><p class="muted">Combina los colores y el fondo que quieras. Solo cambian para ti, en todas tus campañas y dispositivos.</p><ui-look-picker/></section>
    <form class="panel" (ngSubmit)="change()"><h2>Contraseña</h2>
      <label class="field"><span>Contraseña actual</span><input name="c" type="password" [(ngModel)]="current" autocomplete="current-password" required></label>
      <label class="field"><span>Contraseña nueva (mínimo 8 caracteres)</span><input name="n" type="password" [(ngModel)]="next" autocomplete="new-password" required></label>
      <p class="small muted">Al cambiarla se cierran tus sesiones en otros dispositivos.</p><button class="btn">Cambiar contraseña</button></form>
    <section class="panel"><h2>Mis imágenes</h2><p class="muted">Lo que has subido en cualquier campaña. Borra lo que no uses para liberar espacio.</p><ui-library kind="image"/></section>
    <section class="panel"><h2>Mi música</h2><ui-library kind="audio"/></section>
    <button class="btn danger" (click)="s.logout()"><ui-icon name="out"/>Cerrar sesión</button></main>`,
})
export class AccountPage {
  readonly s = inject(Session); private readonly toast = inject(Toast);
  name = this.s.user()?.displayName ?? ''; current = ''; next = '';
  save() { return this.toast.try(() => this.s.update({ displayName: this.name }), 'Nombre guardado'); }
  async change() {
    const ok = await this.toast.try(async () => { await this.s.update({ password: this.next, currentPassword: this.current }); return true; }, 'Contraseña cambiada');
    if (ok) this.current = this.next = '';
  }
}
