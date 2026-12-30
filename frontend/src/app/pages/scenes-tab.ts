import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { api, del, get, post } from '../core/api';
import { Toast } from '../core/toast';
import { generate, GENERATORS } from '../mesa/design-gen';
import { MapCanvas } from '../mesa/map-canvas';
import { mapDims } from '../mesa/scene-panel';
import { SceneItem } from '../mesa/model';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { ImageField } from '../ui/library';

@Component({
  selector: 'scenes-tab', imports: [MapCanvas, Icon, Dialog, ImageField, FormsModule, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="row between"><h2>Escenarios</h2><button class="btn primary" data-tour="nuevo-escenario" (click)="creating.set(true)"><ui-icon name="plus"/>Nuevo escenario</button></div>
    @if (list(); as l) { @if (!l.length) { <div class="empty"><p>Un escenario es un lugar de la aventura: su mapa, sus fichas y su música. También puede ser un diálogo, con sus personajes en grande.</p></div> }
    <div class="cards">@for (s of l; track s.id; let i = $index) { <article><a class="th" [routerLink]="['/mesa', cid()]" [queryParams]="{ escena: s.id }" [attr.aria-label]="'Abrir ' + s.name">@if (s.mapId) { <img [src]="'/api/media/' + s.mapId" alt="" loading="lazy"> } @else if (s.design) { <map-canvas [design]="s.design"/> } @else { <ui-icon [name]="s.kind === 'talk' ? 'talk' : 'map'"/> } @if (s.id === active()) { <span class="badge brass">En la mesa</span> }</a>
      <div class="b"><h3 class="ell">{{ s.name }}</h3><p class="small muted">@if (s.kind === 'talk') { Diálogo · {{ s.tokens }} {{ s.tokens === 1 ? 'personaje' : 'personajes' }} } @else { {{ s.tokens }} {{ s.tokens === 1 ? 'ficha' : 'fichas' }} }</p>
        <div class="ac"><button class="btn ghost icon" [disabled]="!i" (click)="move(i, -1)" [attr.aria-label]="'Adelantar ' + s.name"><ui-icon name="up"/></button><button class="btn ghost icon" [disabled]="i === l.length - 1" (click)="move(i, 1)" [attr.aria-label]="'Retrasar ' + s.name"><ui-icon name="down"/></button><button class="btn ghost icon" (click)="copy(s)" [attr.aria-label]="'Duplicar ' + s.name"><ui-icon name="copy"/></button><button class="btn ghost icon danger" (click)="remove(s)" [attr.aria-label]="'Borrar ' + s.name"><ui-icon name="trash"/></button></div></div></article> }</div> }
    @if (creating()) { <ui-dialog heading="Nuevo escenario" (closed)="creating.set(false)"><form class="f" (ngSubmit)="create()"><label class="field"><span>Nombre</span><input name="n" [(ngModel)]="name" maxlength="80" required placeholder="La taberna del Dragón Verde"></label>
      <div class="how" role="radiogroup" aria-label="Tipo de escenario">@for (k of types; track k.id) { <button type="button" role="radio" [attr.aria-checked]="type() === k.id" (click)="type.set(k.id)"><ui-icon [name]="k.icon"/><b>{{ k.name }}</b><small class="muted">{{ k.hint }}</small></button> }</div>
      @if (type() === 'talk') { <ui-image-field label="Fondo (opcional)" [value]="map()" (changed)="map.set($event)"/> } @else { <div class="how" role="radiogroup" aria-label="Mapa">@for (k of kinds; track k.id) { <button type="button" role="radio" [attr.aria-checked]="kind() === k.id" (click)="kind.set(k.id)"><ui-icon [name]="k.icon"/><b>{{ k.name }}</b><small class="muted">{{ k.hint }}</small></button> }</div>@if (kind() === 'imagen') { <ui-image-field label="Mapa" [value]="map()" (changed)="map.set($event)"/> } }<button class="btn primary" [disabled]="!name.trim()">Crear y preparar</button></form></ui-dialog> }`,
  styles: `:host{display:grid;gap:1rem} .how{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:.5rem} .how button{display:grid;justify-items:start;gap:.1rem;padding:.7rem .8rem;border:2px solid var(--line);border-radius:12px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer} .how button[aria-checked=true]{border-color:var(--brass);background:var(--felt-3)} .how ui-icon{color:var(--brass);width:1.6em;height:1.6em} .th map-canvas{width:100%;height:100%} .f{display:grid;gap:1rem} article{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--felt-2)} .th{position:relative;aspect-ratio:16/9;display:grid;place-items:center;background:var(--felt-3);color:var(--muted);overflow:hidden;font-size:2rem} .th img{width:100%;height:100%;object-fit:cover} .th .badge{position:absolute;left:.4rem;top:.6rem;background:var(--felt)} .b{padding:.7rem .9rem .5rem} .ac{display:flex;margin:.3rem -.6rem 0}`,
})
export class ScenesTab implements OnInit {
  readonly cid = input.required<string>(); private readonly toast = inject(Toast); private readonly router = inject(Router);
  readonly list = signal<SceneItem[] | null>(null); readonly active = signal<string | null>(null); readonly creating = signal(false); readonly map = signal<string | null>(null); name = '';
  readonly types = [{ id: 'map', name: 'Mapa', hint: 'Para explorar y combatir', icon: 'map' }, { id: 'talk', name: 'Diálogo', hint: 'Personajes que conversan', icon: 'talk' }]; readonly type = signal('map');
  readonly kinds = [{ id: 'dibujar', name: 'Dibujarlo', hint: 'Empieza con el lienzo vacío', icon: 'brush' }, ...GENERATORS.map((g) => ({ id: g.id as string, name: `${g.name} al azar`, hint: g.hint, icon: 'shuffle' })), { id: 'imagen', name: 'Usar una imagen', hint: 'Un mapa que ya tengas', icon: 'image' }]; readonly kind = signal('dibujar');
  ngOnInit() { this.load(); }
  load() { return this.toast.try(async () => { const r = await get(`/campaigns/${this.cid()}/scenes`); this.list.set(r.scenes); this.active.set(r.activeId); }); }
  async create() {
    const talk = this.type() === 'talk', map = talk || this.kind() === 'imagen' ? this.map() : null, gen = talk ? undefined : GENERATORS.find((g) => g.id === this.kind());
    const s = await this.toast.try(async () => {
      const s = await post(`/campaigns/${this.cid()}/scenes`, { name: this.name, kind: this.type(), mapId: map, ...(map && !talk ? await mapDims(map) : { width: 1960, height: 1400 }), ...(gen?.dark ? { light: { on: true, dark: true } } : {}) });
      if (gen) await api('PUT', `/scenes/${s.id}/design`, { design: generate(gen.id, Math.floor(Math.random() * 2 ** 31), { cols: 28, rows: 20, cell: 70 }) });
      return s;
    });
    if (s) this.router.navigate(['/mesa', this.cid()], { queryParams: { escena: s.id, ...(map || talk ? {} : { dibujar: 1 }) } });
  }
  async move(i: number, d: number) { const l = [...this.list()!]; [l[i], l[i + d]] = [l[i + d], l[i]]; this.list.set(l); await this.toast.try(() => api('PUT', `/campaigns/${this.cid()}/scenes/order`, { ids: l.map((s) => s.id) })); }
  async copy(s: SceneItem) { await this.toast.try(() => post(`/scenes/${s.id}/duplicate`), 'Escenario duplicado'); this.load(); }
  async remove(s: SceneItem) { if (confirm(`¿Borrar «${s.name}» y sus fichas? No se puede deshacer.`)) { await this.toast.try(() => del(`/scenes/${s.id}`)); this.load(); } }
}
