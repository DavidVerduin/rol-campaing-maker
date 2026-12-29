import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { del, get, now, patch, post } from '../core/api';
import { Session } from '../core/session';
import { Look } from '../core/look';
import { watchMembers } from '../core/members';
import { BACKDROPS, tile } from '../core/backdrops';
import { THEMES } from '../core/themes';
import { Toast } from '../core/toast';
import { Tour } from '../tour/tour';
import { Icon } from '../ui/icon';
import { ImageField, Library } from '../ui/library';
import { Topbar } from '../ui/topbar';
import { CharactersTab } from './characters-tab';
import { ScenesTab } from './scenes-tab';

@Component({
  selector: 'page-campaign', imports: [Topbar, Icon, FormsModule, Library, ImageField, ScenesTab, CharactersTab, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar back="/" [heading]="c()?.name ?? ''" [tour]="c()?.isDM ? 'campana' : null">@if (c()) { <a class="btn primary" data-tour="mesa" [routerLink]="['/mesa', id()]"><ui-icon name="play"/>{{ c().isDM ? 'Abrir mesa' : 'Jugar' }}</a> }</ui-topbar>@if (c(); as c) {
    <nav role="tablist" aria-label="Secciones de la campaña">@for (t of tabs(); track t.id) { <button role="tab" [attr.data-tour]="t.id" [attr.aria-selected]="tab() === t.id" (click)="go(t.id)"><ui-icon [name]="t.icon"/>{{ t.label }}</button> }</nav>
    <main class="page">@switch (tab()) {
      @case ('escenarios') { <scenes-tab [cid]="id()"/> }
      @case ('personajes') { <characters-tab [cid]="id()" [dm]="c.isDM"/> }
      @case ('jugadores') {
        @if (c.isDM) { <section class="panel"><h2>Invitar jugadores</h2><p class="muted">Pasa este enlace a tu grupo. Quien lo abra podrá crear su cuenta y unirse.</p>
          <div class="row"><input class="grow" readonly [value]="link()" aria-label="Enlace de invitación" (focus)="$any($event.target).select()"><button class="btn primary" (click)="copy()"><ui-icon name="copy"/>Copiar</button></div>
          <div><button class="btn ghost" (click)="regen()">Crear un enlace nuevo y anular este</button></div></section> }
        <section class="panel"><h2>En la mesa</h2><div class="m"><span class="av">{{ c.dm.displayName[0] }}</span><b class="grow ell">{{ c.dm.displayName }}</b><span class="badge brass">Dungeon Master</span></div>
          @for (m of c.members; track m.id) { <div class="m"><span class="av">{{ m.displayName[0] }}</span><span class="grow ell">{{ m.displayName }}</span>
            @if (c.isDM) { <button class="btn danger" (click)="kick(m)">Expulsar</button> } @else if (m.id === s.user()?.id) { <button class="btn danger" (click)="leave()">Abandonar</button> }</div> }
          @if (!c.members.length) { <p class="muted">Aún no se ha unido nadie.</p> }</section> }
      @case ('medios') { <section class="panel"><h2>Imágenes</h2><p class="muted">Mapas y retratos. Tu biblioteca sirve para todas tus campañas.</p><ui-library kind="image"/></section>
        <section class="panel"><h2>Música</h2><ui-library kind="audio"/></section> }
      @case ('ajustes') { <form class="panel" (ngSubmit)="save()"><h2>Datos de la campaña</h2>
          <label class="field"><span>Nombre</span><input name="n" [(ngModel)]="name" maxlength="80" required></label>
          <label class="field"><span>Descripción (la ven los jugadores)</span><textarea name="d" rows="6" [(ngModel)]="description" maxlength="2000"></textarea></label><ui-image-field label="Portada" [value]="c.coverId" [max]="1280" (changed)="cover($event)"/><div><button class="btn primary">Guardar</button></div></form>
        <section class="panel"><h2>Aspecto</h2><p class="muted">Combina los colores y el fondo que quieras. Cada muestra enseña cómo quedaría: tócala y cambia al momento para toda la mesa.</p>
          <h3>Colores</h3><div class="pals" role="radiogroup" aria-label="Paleta">@for (t of themes; track t.id) { <button class="pal" role="radio" [attr.aria-checked]="c.theme === t.id" (click)="paint({ theme: t.id })" [style.background-color]="t.vars['felt']" [style.background-image]="tile(c.backdrop, t.vars['felt-3'])" [style.color]="t.vars['paper']" [style.border-color]="c.theme === t.id ? t.vars['brass'] : t.vars['line']"><b>{{ t.name }}</b><span class="small" [style.color]="t.vars['muted']">{{ t.hint }}</span><span class="dots" aria-hidden="true">@for (k of ['brass', 'wine', 'leaf', 'sky', 'violet']; track k) { <i [style.background]="t.vars[k]"></i> }</span></button> }</div>
          <h3>Fondo</h3><div class="pals bk" role="radiogroup" aria-label="Fondo">@for (b of backdrops; track b.id) { <button class="pal" role="radio" [attr.aria-checked]="c.backdrop === b.id" (click)="paint({ backdrop: b.id })" [style.background-image]="tile(b.id, ink())"><b>{{ b.name }}</b></button> }</div></section>
        <section class="panel"><h2>Copia de la campaña</h2><p class="muted">Un fichero con los escenarios, personajes, notas, música e imágenes. Puedes importarlo desde «Mis campañas», aquí o en otro servidor. No incluye los jugadores ni las tiradas.</p><div><a class="btn" [href]="'/api/campaigns/' + id() + '/export'" download><ui-icon name="down"/>Descargar copia</a></div></section>
        <section class="panel"><h2>Borrar campaña</h2><p class="muted">Se borran sus escenarios, personajes y tiradas. Tus imágenes y músicas se conservan. No se puede deshacer.</p>
          <label class="field"><span>Escribe «{{ c.name }}» para confirmar</span><input name="x" [(ngModel)]="confirmName"></label><div><button class="btn danger" [disabled]="confirmName !== c.name" (click)="remove()"><ui-icon name="trash"/>Borrar campaña</button></div></section> }
    }</main>}`,
  styles: `nav{display:flex;gap:.2rem;overflow-x:auto;border-bottom:1px solid var(--line);padding:0 clamp(.4rem,3vw,1.4rem);background:var(--felt-2);scrollbar-width:none}
    nav button{display:flex;align-items:center;gap:.45rem;min-height:48px;padding:0 .9rem;background:none;border:0;border-bottom:3px solid transparent;color:var(--muted);font:500 1rem var(--sans);cursor:pointer;white-space:nowrap} nav button[aria-selected=true]{color:var(--paper);border-color:var(--brass)}
    .m{display:flex;align-items:center;gap:.8rem;min-height:48px} .av{width:38px;height:38px;border-radius:50%;background:var(--felt-3);display:grid;place-items:center;font:700 1.1rem var(--serif);color:var(--brass);flex:none}
    .pals{display:grid;gap:.7rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr))} .pal{display:grid;gap:.25rem;align-content:start;padding:.8rem .9rem;border:2px solid;border-radius:12px;font:inherit;text-align:left;cursor:pointer} .pal b{font:700 1.15rem var(--serif)} .bk{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))} .bk .pal{min-height:96px;align-content:end;background-color:var(--felt);border-color:var(--line);color:var(--paper)} .bk .pal[aria-checked=true]{border-color:var(--brass)} .dots{display:flex;gap:.35rem;margin-top:.3rem} .dots i{width:18px;height:18px;border-radius:50%}`,
})
export class CampaignPage implements OnInit {
  readonly id = input.required<string>(); readonly s = inject(Session); private readonly toast = inject(Toast); private readonly router = inject(Router);
  private readonly look = inject(Look); private readonly tour = inject(Tour); readonly themes = THEMES; readonly backdrops = BACKDROPS; readonly tile = tile; readonly ink = computed(() => (THEMES.find((t) => t.id === this.c()?.theme) ?? THEMES[0]).vars['felt-3']);
  readonly c = signal<any>(null); name = ''; description = ''; confirmName = '';
  readonly tabs = computed(() => [{ id: 'escenarios', label: 'Escenarios', icon: 'map', dm: true }, { id: 'personajes', label: 'Personajes', icon: 'sheet', dm: false }, { id: 'jugadores', label: 'Jugadores', icon: 'users', dm: false }, { id: 'medios', label: 'Medios', icon: 'image', dm: true }, { id: 'ajustes', label: 'Ajustes', icon: 'gear', dm: true }].filter((t) => !t.dm || this.c()?.isDM));
  private readonly chosen = signal(new URLSearchParams(location.search).get('tab') ?? '');
  readonly tab = computed(() => (this.tabs().find((t) => t.id === this.chosen()) ?? this.tabs()[0]).id);
  go(id: string) { this.chosen.set(id); this.router.navigate([], { queryParams: { tab: id }, replaceUrl: true }); }
  readonly link = computed(() => `${location.origin}/unirse/${this.c()?.inviteCode}`);
  private stop?: () => void;
  constructor() { inject(DestroyRef).onDestroy(() => { this.stop?.(); this.tour.leave('campana'); }); }
  ngOnInit() {
    this.load(); this.watch();
  }
  /** Solo cambia la lista: lo que se esté escribiendo en «Ajustes» no se toca. */
  private watch() { this.stop?.(); this.stop = watchMembers(this.id(), (members) => this.c.update((c) => c && { ...c, members }), () => { this.toast.show('Ya no formas parte de esta campaña', true); this.router.navigate(['/']); }); }
  /** Irse o borrar la campaña cierra el aviso en vivo: sin pararlo antes parecería una expulsión. */
  private async quit(url: string, done?: string) { this.stop?.(); if (await this.toast.try(() => del(url), done)) this.router.navigate(['/']); else this.watch(); }
  async load() {
    const url = `/campaigns/${this.id()}`, c = now(url) ?? await this.toast.try(() => get(url));
    if (!c) { this.router.navigate(['/']); return; }
    this.c.set(c); this.look.set(c.theme, c.backdrop); if (c.isDM) this.tour.offer('campana'); this.name = c.name; this.description = c.description;
  }
  async copy() {
    try { await navigator.clipboard.writeText(this.link()); }
    catch { const i = document.querySelector<HTMLInputElement>('input[readonly]')!; i.select(); document.execCommand('copy'); } // sin HTTPS no hay portapapeles moderno
    this.toast.show('Enlace copiado');
  }
  async regen() { if (await this.toast.try(() => post(`/campaigns/${this.id()}/invite`), 'Enlace nuevo creado')) this.load(); }
  async kick(m: any) { if (confirm(`¿Expulsar a ${m.displayName}? El enlace de invitación cambiará para que no pueda volver.`) && await this.toast.try(() => del(`/campaigns/${this.id()}/members/${m.id}`))) this.load(); }
  async leave() { if (confirm('¿Abandonar la campaña?')) await this.quit(`/campaigns/${this.id()}/members/${this.s.user()!.id}`); }
  async save() { if (await this.toast.try(() => patch(`/campaigns/${this.id()}`, { name: this.name, description: this.description }), 'Cambios guardados')) this.load(); }
  async cover(coverId: string | null) { if (await this.toast.try(() => patch(`/campaigns/${this.id()}`, { coverId }))) this.c.update((c) => ({ ...c, coverId })); }
  async paint(p: { theme?: string; backdrop?: string }) { if (await this.toast.try(() => patch(`/campaigns/${this.id()}`, p))) { this.c.update((c) => ({ ...c, ...p })); this.look.set(this.c().theme, this.c().backdrop); } }
  remove() { return this.quit(`/campaigns/${this.id()}`, 'Campaña borrada'); }
}
