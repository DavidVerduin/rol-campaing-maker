import { ChangeDetectionStrategy, Component, computed, inject, Injectable, input, output, signal } from '@angular/core';
import { del, get, now } from '../core/api';
import { Toast } from '../core/toast';
import { Asset, upload } from '../core/upload';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { ALL_ICONS, GENERIC, PC_ICONS, plate } from './icons';

/** Medios y espacio de la cuenta. Es uno solo: al borrar o subir en una biblioteca, las demás abiertas muestran lo mismo. */
@Injectable({ providedIn: 'root' })
export class Media {
  private readonly toast = inject(Toast); readonly data = signal<any>(null);
  load() { return this.toast.try(async () => this.data.set(now('/assets') ?? await get('/assets'))); }
}

/** Biblioteca de medios. Con `pick` cada elemento se puede elegir; sin él sirve para gestionarla. */
@Component({
  selector: 'ui-library', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (data(); as d) {
    <div class="quota"><div class="row between small"><span>{{ mb(d.usedBytes) }} de {{ mb(d.quotaBytes) }} MB usados</span><span class="muted">{{ kind() === 'audio' ? 'Audio hasta ' + d.maxAudioMb : 'Imagen hasta ' + d.maxImageMb }} MB</span></div>
      <div class="bar" role="meter" aria-label="Espacio usado" [attr.aria-valuenow]="pct()" aria-valuemin="0" aria-valuemax="100"><i [style.width.%]="pct()" [class.hot]="pct() > 90"></i></div></div>
    <label class="drop" [class.over]="over()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="$event.preventDefault(); over.set(false); send($event.dataTransfer?.files)">
      <ui-icon name="upload"/><span>{{ busy() ? 'Subiendo ' + busy() + '…' : kind() === 'audio' ? 'Subir música (MP3, OGG, M4A…)' : 'Subir imágenes' }}</span>
      <input type="file" multiple [accept]="kind() === 'audio' ? 'audio/*' : 'image/png,image/jpeg,image/webp,image/gif'" (change)="send($any($event.target).files); $any($event.target).value = ''"></label>
    <div [class]="kind()">@for (a of items(); track a.id) { <figure>
      @if (a.kind === 'image') { @if (pick()) { <button type="button" class="th" (click)="picked.emit(a)" [attr.aria-label]="'Elegir ' + a.name"><img [src]="'/api/media/' + a.id" alt="" loading="lazy"></button> } @else { <div class="th"><img [src]="'/api/media/' + a.id" alt="" loading="lazy"></div> } }
      @else { <audio controls preload="none" [src]="'/api/media/' + a.id"></audio> }
      <figcaption><span class="grow ell" [title]="a.name">{{ a.name }}</span><span class="small muted">{{ mb(a.size) }} MB</span>
        @if (pick() && a.kind === 'audio') { <button type="button" class="btn" (click)="picked.emit(a)">Elegir</button> }
        @if (!pick()) { <button type="button" class="btn ghost icon danger" (click)="remove(a)" [attr.aria-label]="'Borrar ' + a.name"><ui-icon name="trash"/></button> }</figcaption></figure> }
    @empty { <p class="muted small">{{ kind() === 'audio' ? 'Aún no has subido música.' : 'Aún no has subido imágenes.' }}</p> }</div> }`,
  styles: `:host{display:grid;gap:1rem} .bar{height:8px;border-radius:9px;background:var(--felt);overflow:hidden;margin-top:.35rem} .bar i{display:block;height:100%;background:var(--leaf)} .bar i.hot{background:var(--wine)}
    .drop{border:2px dashed var(--line);border-radius:12px;min-height:72px;display:flex;align-items:center;justify-content:center;gap:.6rem;cursor:pointer;position:relative;color:var(--muted)} .drop.over,.drop:hover,.drop:focus-within{border-color:var(--brass);color:var(--paper)} .drop input{position:absolute;inset:0;opacity:0;cursor:pointer;height:100%}
    .image{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:.8rem} .audio{display:grid;gap:.8rem} figure{margin:0;min-width:0} .th{width:100%;aspect-ratio:1;border:1px solid var(--line);border-radius:10px;overflow:hidden;padding:0;background:var(--felt)} button.th{cursor:pointer} button.th:hover{border-color:var(--brass)} .th img{width:100%;height:100%;object-fit:cover}
    figcaption{display:flex;align-items:center;gap:.4rem;min-height:44px} audio{width:100%;height:40px}`,
})
export class Library {
  readonly kind = input<'image' | 'audio'>('image'); readonly pick = input(false); readonly max = input(4096); readonly picked = output<Asset>();
  private readonly media = inject(Media); readonly data = this.media.data; readonly busy = signal(''); readonly over = signal(false); private readonly toast = inject(Toast);
  constructor() { this.load(); }
  items() { return (this.data()?.items ?? []).filter((a: Asset) => a.kind === this.kind()); }
  pct() { const d = this.data(); return d.quotaBytes ? Math.min(100, Math.round((d.usedBytes / d.quotaBytes) * 100)) : 100; }
  mb(n: number) { const v = n / 1048576; return v && v < 0.1 ? '<0,1' : v.toLocaleString('es', { maximumFractionDigits: 1 }); }
  load() { return this.media.load(); }
  async send(files?: FileList | null) {
    const list = [...(files ?? [])]; let last: Asset | undefined;
    for (const f of list) {
      this.busy.set(f.name);
      const limit = this.kind() === 'audio' ? this.data().maxAudioMb : 0;
      if (limit && f.size > limit * 1048576) { this.toast.show(`${f.name}: supera el máximo de ${limit} MB`, true); continue; }
      last = (await this.toast.try(() => upload(f, this.kind(), this.max()))) ?? last;
    }
    this.busy.set(''); void this.load();
    if (last && this.pick() && list.length === 1) this.picked.emit(last);
  }
  async remove(a: Asset) { if (confirm(`¿Borrar «${a.name}»? Desaparecerá de donde la estés usando.`)) { await this.toast.try(() => del(`/assets/${a.id}`)); this.load(); } }
}

/** Campo de imagen: miniatura + elegir o quitar. Con `icons` ofrece además los de la aplicación (los doce de personaje o todos); con `detail`, sus láminas en grande. */
@Component({
  selector: 'ui-image-field', imports: [Dialog, Library, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="row"><button type="button" class="pv" [class.round]="round()" [class.tall]="detail()" (click)="open.set(true)" [attr.aria-label]="'Elegir ' + label()">@if (value()) { <img [src]="'/api/media/' + value()" alt=""> } @else { <ui-icon name="image"/> }</button>
    <div><div class="small muted">{{ label() }}</div><button type="button" class="btn ghost" (click)="open.set(true)">{{ value() ? 'Cambiar' : 'Elegir imagen' }}</button>@if (removable() && value() && value() !== generic) { <button type="button" class="btn ghost" (click)="changed.emit(null)">Quitar</button> }</div></div>
    @if (open()) { <ui-dialog heading="Elegir imagen" [wide]="true" (closed)="open.set(false)">@if (icons()) { <h3>{{ detail() ? 'Láminas' : 'Iconos' }}</h3><div class="ics" [class.pls]="detail()">@for (i of set(); track i.id) { <button type="button" [class.on]="i.id === value()" [attr.aria-label]="(detail() ? 'Lámina ' : 'Icono ') + i.name" [title]="i.name" (click)="open.set(false); changed.emit(i.id)"><img [src]="'/api/media/' + i.id" alt="" loading="lazy"></button> }</div>
      @if (!detail()) { <p class="small muted">Dibujos de <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a> (Lorc, Delapouite, Caro Asercion, Carl Olsen, Skoll y Sparker), con licencia <a href="https://creativecommons.org/licenses/by/3.0/deed.es" target="_blank" rel="noopener">CC BY 3.0</a>, recoloreados.</p> }<h3>Tus imágenes</h3> }<ui-library [pick]="true" [max]="max()" (picked)="open.set(false); changed.emit($event.id)"/></ui-dialog> }`,
  styles: `.pv{width:72px;height:72px;border:1px dashed var(--line);border-radius:12px;background:var(--felt);color:var(--muted);display:grid;place-items:center;padding:0;overflow:hidden;cursor:pointer} .pv.round{border-radius:50%} .pv.tall{height:96px} .pv img{width:100%;height:100%;object-fit:cover}
    .ics{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:.5rem;justify-items:center} .ics button{width:56px;height:56px;padding:0;border:2px solid transparent;border-radius:50%;overflow:hidden;background:none;cursor:pointer} .ics img{width:100%;height:100%;display:block} .ics button:hover{border-color:var(--muted)} .ics .on{border-color:var(--brass)} .pls{grid-template-columns:repeat(auto-fill,minmax(84px,1fr))} .pls button{width:84px;height:112px;border-radius:10px} h3{margin:.2rem 0} p a{color:inherit}`,
})
export class ImageField { readonly generic = GENERIC; readonly icons = input<'' | 'pc' | 'all'>(''); readonly detail = input(false); readonly removable = input(true); readonly set = computed(() => { const l = this.icons() === 'pc' ? PC_ICONS : ALL_ICONS; return this.detail() ? l.map((i) => ({ ...i, id: plate(i.id) })) : l; }); readonly label = input('Imagen'); readonly value = input<string | null>(null); readonly round = input(false); readonly max = input(4096); readonly changed = output<string | null>(); readonly open = signal(false); }
