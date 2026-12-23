import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { api, del, get, post } from '../core/api';
import { Toast } from '../core/toast';
import { mapDims } from '../mesa/scene-panel';
import { SceneItem } from '../mesa/model';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { ImageField } from '../ui/library';

@Component({
  selector: 'scenes-tab', imports: [Icon, Dialog, ImageField, FormsModule, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="row between"><h2>Escenarios</h2><button class="btn primary" (click)="creating.set(true)"><ui-icon name="plus"/>Nuevo escenario</button></div>
    @if (list(); as l) { @if (!l.length) { <div class="empty"><p>Un escenario es un lugar de la aventura: su mapa, su cuadrícula, sus fichas y su música.</p></div> }
    <div class="cards">@for (s of l; track s.id; let i = $index) { <article><a class="th" [routerLink]="['/mesa', cid()]" [queryParams]="{ escena: s.id }" [attr.aria-label]="'Abrir ' + s.name">@if (s.mapId) { <img [src]="'/api/media/' + s.mapId" alt="" loading="lazy"> } @else { <ui-icon name="map"/> } @if (s.id === active()) { <span class="badge brass">En la mesa</span> }</a>
      <div class="b"><h3 class="ell">{{ s.name }}</h3><p class="small muted">{{ s.tokens }} {{ s.tokens === 1 ? 'ficha' : 'fichas' }}</p>
        <div class="ac"><button class="btn ghost icon" [disabled]="!i" (click)="move(i, -1)" [attr.aria-label]="'Adelantar ' + s.name"><ui-icon name="up"/></button><button class="btn ghost icon" [disabled]="i === l.length - 1" (click)="move(i, 1)" [attr.aria-label]="'Retrasar ' + s.name"><ui-icon name="down"/></button><button class="btn ghost icon" (click)="copy(s)" [attr.aria-label]="'Duplicar ' + s.name"><ui-icon name="copy"/></button><button class="btn ghost icon danger" (click)="remove(s)" [attr.aria-label]="'Borrar ' + s.name"><ui-icon name="trash"/></button></div></div></article> }</div> }
    @if (creating()) { <ui-dialog heading="Nuevo escenario" (closed)="creating.set(false)"><form class="f" (ngSubmit)="create()"><label class="field"><span>Nombre</span><input name="n" [(ngModel)]="name" maxlength="80" required placeholder="La taberna del Dragón Verde"></label><ui-image-field label="Mapa (opcional)" [value]="map()" (changed)="map.set($event)"/><button class="btn primary" [disabled]="!name.trim()">Crear y preparar</button></form></ui-dialog> }`,
  styles: `:host{display:grid;gap:1rem} .f{display:grid;gap:1rem} article{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--felt-2)} .th{position:relative;aspect-ratio:16/9;display:grid;place-items:center;background:var(--felt-3);color:var(--muted);overflow:hidden;font-size:2rem} .th img{width:100%;height:100%;object-fit:cover} .th .badge{position:absolute;left:.4rem;top:.6rem;background:var(--felt)} .b{padding:.7rem .9rem .5rem} .ac{display:flex;margin:.3rem -.6rem 0}`,
})
export class ScenesTab implements OnInit {
  readonly cid = input.required<string>(); private readonly toast = inject(Toast); private readonly router = inject(Router);
  readonly list = signal<SceneItem[] | null>(null); readonly active = signal<string | null>(null); readonly creating = signal(false); readonly map = signal<string | null>(null); name = '';
  ngOnInit() { this.load(); }
  load() { return this.toast.try(async () => { const r = await get(`/campaigns/${this.cid()}/scenes`); this.list.set(r.scenes); this.active.set(r.activeId); }); }
  async create() {
    const s = await this.toast.try(async () => post(`/campaigns/${this.cid()}/scenes`, { name: this.name, mapId: this.map(), ...(this.map() ? await mapDims(this.map()!) : {}) }));
    if (s) this.router.navigate(['/mesa', this.cid()], { queryParams: { escena: s.id } });
  }
  async move(i: number, d: number) { const l = [...this.list()!]; [l[i], l[i + d]] = [l[i + d], l[i]]; this.list.set(l); await this.toast.try(() => api('PUT', `/campaigns/${this.cid()}/scenes/order`, { ids: l.map((s) => s.id) })); }
  async copy(s: SceneItem) { await this.toast.try(() => post(`/scenes/${s.id}/duplicate`), 'Escenario duplicado'); this.load(); }
  async remove(s: SceneItem) { if (confirm(`¿Borrar «${s.name}» y sus fichas? No se puede deshacer.`)) { await this.toast.try(() => del(`/scenes/${s.id}`)); this.load(); } }
}
