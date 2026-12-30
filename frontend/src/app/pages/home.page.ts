import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { get, now, post } from '../core/api';
import { Look } from '../core/look';
import { Toast } from '../core/toast';
import { Tour } from '../tour/tour';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-home', imports: [Topbar, RouterLink, Icon, Dialog, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar tour="inicio"/><main class="page">
    <div class="row between"><h1>Mis campañas</h1>@if (list()?.length) { <button class="btn primary" data-tour="nueva" (click)="creating.set(true)"><ui-icon name="plus"/>Nueva campaña</button> }</div>
    @if (list(); as l) {
      @if (!l.length) { <div class="empty"><h2>Tu mesa está vacía</h2><p>Crea una campaña para dirigirla, o abre el enlace de invitación que te haya pasado tu Dungeon Master.</p><button class="btn primary" data-tour="nueva" (click)="creating.set(true)"><ui-icon name="plus"/>Nueva campaña</button></div> }
      @for (g of groups(); track g.title) { @if (g.items.length) { <section><h2>{{ g.title }}</h2><div class="cards">
        @for (c of g.items; track c.id) { <a class="card" [routerLink]="['/campana', c.id]">
          <div class="cover" [style.background-image]="c.coverId ? 'url(/api/media/' + c.coverId + ')' : null">@if (!c.coverId) { <span>{{ c.name[0] }}</span> }</div>
          <div class="b"><h3>{{ c.name }}</h3><p class="small muted">{{ c.isDM ? '' : 'Dirige ' + c.dmName + ' · ' }}{{ c.players }} {{ c.players === 1 ? 'jugador' : 'jugadores' }}</p></div></a> }
      </div></section> } }
    }</main>
    @if (creating()) { <ui-dialog heading="Nueva campaña" (closed)="creating.set(false)"><form class="f" (ngSubmit)="create()">
      <label class="field"><span>Nombre</span><input name="n" [(ngModel)]="name" maxlength="80" required placeholder="La mina perdida"></label>
      <label class="field"><span>Descripción (la verán los jugadores)</span><textarea name="d" [(ngModel)]="description" maxlength="2000"></textarea></label>
      <button class="btn primary" [disabled]="!name.trim()">Crear campaña</button></form>
      <label class="btn imp"><ui-icon name="upload"/>{{ busy() ? 'Importando…' : 'O importar una copia (.tar)' }}<input type="file" accept=".tar" [disabled]="busy()" (change)="restore($any($event.target))"></label></ui-dialog> }`,
  styles: `section{display:grid;gap:.8rem} .f{display:grid;gap:1rem} .imp{position:relative} .imp:focus-within{outline:2px solid var(--brass)} .imp input{position:absolute;inset:0;height:100%;opacity:0;cursor:pointer} .card{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--felt-2);color:inherit;text-decoration:none;transition:border-color .15s,transform .15s}
    .card:hover{border-color:var(--brass);transform:translateY(-2px)} .cover{aspect-ratio:16/8;background:linear-gradient(140deg,#2c5247,#1a2f2a) center/cover;display:grid;place-items:center} .cover span{font:700 3.5rem var(--serif);color:#dfab4866} .b{padding:.8rem 1rem 1rem;display:grid;gap:.2rem}`,
})
export class HomePage {
  private readonly plain = inject(Look).set(); // fuera de una campaña, los colores de fábrica
  private readonly toast = inject(Toast); private readonly router = inject(Router);
  readonly list = signal<any[] | null>(null); readonly creating = signal(false); name = ''; description = '';
  readonly groups = computed(() => [{ title: 'Diriges', items: (this.list() ?? []).filter((c) => c.isDM) }, { title: 'Juegas', items: (this.list() ?? []).filter((c) => !c.isDM) }]);
  private readonly tour = inject(Tour);
  constructor() { this.toast.try(async () => { this.list.set(now('/campaigns') ?? await get('/campaigns')); this.tour.offer('inicio'); }); inject(DestroyRef).onDestroy(() => this.tour.leave('inicio')); }
  readonly busy = signal(false);
  async restore(i: HTMLInputElement) {
    const f = i.files?.[0]; i.value = ''; if (!f) return; this.busy.set(true);
    const c = await this.toast.try(() => post('/campaigns/import', new Blob([f], { type: 'application/octet-stream' })), 'Campaña importada'); this.busy.set(false);
    if (c) this.router.navigate(['/campana', c.id]);
  }
  async create() {
    const c = await this.toast.try(() => post('/campaigns', { name: this.name, description: this.description }));
    if (c) this.router.navigate(['/campana', c.id]);
  }
}
