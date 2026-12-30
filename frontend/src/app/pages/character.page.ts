import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { del, get, now, patch } from '../core/api';
import { Toast } from '../core/toast';
import { Character, Sheet, subtitle } from '../sheet/model';
import { SheetEdit } from '../sheet/sheet-edit';
import { SheetView } from '../sheet/sheet-view';
import { Icon } from '../ui/icon';
import { ImageField } from '../ui/library';
import { Look } from '../core/look';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-character', imports: [Topbar, SheetView, SheetEdit, Icon, ImageField], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (c(); as c) { <ui-topbar [back]="'/campana/' + c.campaignId" [heading]="c.name">@if (c.canEdit) { <button class="btn" [class.primary]="edit()" (click)="edit.set(!edit())"><ui-icon [name]="edit() ? 'check' : 'edit'"/>{{ edit() ? 'Listo' : 'Editar' }}</button> }</ui-topbar>
    <main class="page" [class.narrow]="!edit()">
      @if (!edit()) { <div class="hd">@if (c.portraitId) { <img [src]="'/api/media/' + c.portraitId" alt="" width="96" height="96"> }<div><h1>{{ c.name }}</h1><p class="muted">{{ subtitle(c) }}{{ c.ownerName ? ' · ' + c.ownerName : '' }}</p></div></div>
        @if (c.sheet) { <section class="panel"><sheet-view [c]="c" (changed)="save($event)"/></section> } @else { <p class="muted">Solo su jugador y el Dungeon Master ven la ficha completa.</p> } }
      @else { <section class="panel"><label class="field"><span>Nombre</span><input [value]="c.name" maxlength="60" (change)="set({ name: $any($event.target).value })"></label><ui-image-field label="Retrato (también es la imagen de su ficha)" [round]="true" [icons]="c.kind === 'pc' ? 'pc' : 'all'" [max]="512" [value]="c.portraitId" (changed)="set({ portraitId: $event })"/>
          @if (camp()?.isDM && c.kind === 'pc') { <label class="field"><span>Jugador</span><select (change)="set({ ownerId: $any($event.target).value || null })"><option value="">Sin jugador</option>@for (m of camp().members; track m.id) { <option [value]="m.id" [selected]="m.id === c.ownerId">{{ m.displayName }}</option> }</select></label> }</section>
        <sheet-edit [c]="c" (changed)="save($event)"/><div><button class="btn danger" (click)="remove()"><ui-icon name="trash"/>Borrar personaje</button></div> }</main> }`,
  styles: `.narrow{max-width:760px} .hd{display:flex;align-items:center;gap:1rem} .hd img{border-radius:50%;object-fit:cover;width:96px;height:96px;border:2px solid var(--brass)}`,
})
export class CharacterPage implements OnInit {
  readonly id = input.required<string>(); readonly editar = input<string>(); private readonly look = inject(Look); private readonly toast = inject(Toast); private readonly router = inject(Router);
  readonly c = signal<Character | null>(null); readonly camp = signal<any>(null); readonly edit = signal(false); readonly subtitle = subtitle; private queue: Promise<unknown> = Promise.resolve();
  async ngOnInit() {
    const url = `/characters/${this.id()}`, c = now<Character>(url) ?? await this.toast.try(() => get<Character>(url)); if (!c) { this.router.navigate(['/']); return; }
    this.c.set(c); this.edit.set(!!this.editar() && c.canEdit); this.camp.set(await get(`/campaigns/${c.campaignId}`)); this.look.set(this.camp().theme, this.camp().backdrop);
  }
  /** Los guardados van en cola para que una respuesta lenta no pise un cambio posterior. */
  set(b: object) { this.queue = this.queue.then(() => this.toast.try(async () => this.c.set(await patch(`/characters/${this.id()}`, b)))); }
  save(sheet: Partial<Sheet>) { this.c.update((c) => c && { ...c, sheet: { ...c.sheet!, ...sheet } }); this.set({ sheet }); }
  async remove() { const c = this.c()!; if (confirm(`¿Borrar a ${c.name}? No se puede deshacer.`) && (await this.toast.try(() => del(`/characters/${c.id}`), 'Personaje borrado'))) this.router.navigate(['/campana', c.campaignId], { queryParams: { tab: 'personajes' } }); }
}
