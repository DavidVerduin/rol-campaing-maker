import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { api, get, post } from '../core/api';
import { Session } from '../core/session';
import { Toast } from '../core/toast';
import { BESTIARY } from '../sheet/bestiary';
import { CharWizard } from '../sheet/wizard';
import { Character, Sheet, subtitle } from '../sheet/model';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';

/** Alta de personaje: paso a paso, desde un PDF relleno o en blanco. Se usa en la campaña y en la mesa. */
@Component({
  selector: 'new-character', imports: [Dialog, Icon, FormsModule, CharWizard], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-dialog heading="Nuevo personaje" [wide]="guided()" (closed)="closed.emit()">@if (guided()) { @defer (on immediate) { <char-wizard (cancelled)="guided.set(false)" (done)="make($event)"/> } } @else { <div class="f">
      @if (!sheet()) { <button class="btn primary big" (click)="guided.set(true)"><ui-icon name="user"/><span><b>Crearlo paso a paso</b><small>Cinco pasos, sin saber reglas</small></span></button> }
      <label class="drop"><ui-icon name="upload"/><b>{{ busy() ? 'Leyendo el PDF…' : 'Tengo la hoja en PDF' }}</b><span class="small muted">Hoja de 5e con los campos rellenos</span><input type="file" accept="application/pdf,.pdf" [disabled]="busy()" (change)="pdf($any($event.target))" aria-label="Subir hoja en PDF"></label>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (sheet(); as s) { <div class="ok"><b><ui-icon name="check"/> PDF leído. Revísalo:</b><p>{{ s.className || 'Sin clase' }} · nivel {{ s.level }} · {{ s.race || 'sin raza' }}</p><p>CA {{ s.ac }} · Vida {{ s.hp?.value }}/{{ s.hp?.max }}</p><p class="small">FUE {{ s.abilities?.str }} · DES {{ s.abilities?.dex }} · CON {{ s.abilities?.con }} · INT {{ s.abilities?.int }} · SAB {{ s.abilities?.wis }} · CAR {{ s.abilities?.cha }}</p><p class="small muted">{{ s.attacks?.length }} ataques, {{ s.spells?.length }} conjuros. Podrás corregir lo que falte en la ficha.</p></div> }
      @else { <p class="or">o empieza con una hoja en blanco</p> }
      <form class="f" (ngSubmit)="create()"><label class="field"><span>Nombre del personaje</span><input name="n" [(ngModel)]="name" maxlength="60" required></label><button class="btn" [class.primary]="sheet()" [disabled]="!name.trim() || busy()">Crear personaje</button></form></div> }</ui-dialog>`,
  styles: `.f{display:grid;gap:1rem} .big{min-height:68px;gap:.8rem;justify-content:flex-start;font-size:1.1rem} .big span{display:grid;text-align:left} .big small{font-weight:400} .big ui-icon{width:1.8em;height:1.8em} .drop{position:relative;display:grid;justify-items:center;gap:.2rem;padding:1.1rem;border:2px dashed var(--line);border-radius:12px;cursor:pointer} .drop:hover,.drop:focus-within{border-color:var(--brass)} .drop input{position:absolute;inset:0;opacity:0;height:100%;cursor:pointer} .or{text-align:center;color:var(--muted)} .ok{border:1px solid var(--leaf);border-radius:12px;padding:.8rem 1rem}`,
})
export class NewCharacter {
  readonly cid = input.required<string>(); readonly closed = output<void>(); readonly created = output<Character>(); private readonly toast = inject(Toast);
  readonly guided = signal(false); readonly busy = signal(false); readonly error = signal(''); readonly sheet = signal<Partial<Sheet> | null>(null); name = '';
  async pdf(el: HTMLInputElement) {
    const f = el.files?.[0]; el.value = ''; if (!f) return;
    this.error.set(''); this.sheet.set(null);
    if (f.size > 10 * 1048576) { this.error.set('El PDF supera los 10 MB'); return; }
    this.busy.set(true);
    try { const r = await post('/characters/import-pdf', new Blob([f], { type: 'application/pdf' })); this.sheet.set(r.sheet); this.name = r.name || this.name; }
    catch (e: any) { this.error.set(e.message); } finally { this.busy.set(false); }
  }
  async make(b: { name: string; portraitId: string | null; detailId: string | null; sheet: Partial<Sheet> }) { const c = await this.toast.try(() => post<Character>(`/campaigns/${this.cid()}/characters`, { kind: 'pc', ...b }), `${b.name} se une a la aventura`); if (c) this.created.emit(c); }
  async create() { const c = await this.toast.try(() => post<Character>(`/campaigns/${this.cid()}/characters`, { kind: 'pc', name: this.name, sheet: this.sheet() ?? {} })); if (c) this.created.emit(c); }
}

@Component({
  selector: 'characters-tab', imports: [Icon, Dialog, NewCharacter, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="row between"><h2>{{ dm() ? 'Personajes jugadores' : 'Personajes' }}</h2><button class="btn primary" (click)="creating.set(true)"><ui-icon name="plus"/>Crear personaje</button></div>
    @if (list()) { @if (!of('pc').length) { <div class="empty"><p>{{ dm() ? 'Cada jugador creará el suyo al entrar en la campaña. También puedes crearlo tú y asignárselo.' : 'Crea tu personaje paso a paso o sube tu hoja en PDF.' }}</p></div> }
    <div class="cards">@for (c of of('pc'); track c.id) { <button class="c" [class.mine]="c.ownerId === s.user()?.id" (click)="open(c)"><span class="im">@if (c.portraitId) { <img [src]="'/api/media/' + c.portraitId" alt=""> } @else { {{ c.name[0] }} }</span><span class="grow"><b class="ell">{{ c.name }}</b><span class="small muted ell">{{ subtitle(c) || 'Sin rellenar' }}</span><span class="small muted ell">{{ c.ownerName ? 'Lo lleva ' + c.ownerName : 'Sin jugador' }}</span></span></button> }</div>
    @if (dm()) { <div class="row between"><h2>PNJ y enemigos</h2><div class="row"><button class="btn" (click)="beasts.set(true)"><ui-icon name="search"/>Bestiario</button><button class="btn" (click)="npc()"><ui-icon name="plus"/>Desde cero</button></div></div>
      @if (!others().length) { <div class="empty"><p>Añade criaturas del bestiario o crea las tuyas. Luego las colocas en cualquier escenario.</p></div> }
      <div class="cards">@for (c of others(); track c.id) { <button class="c" (click)="open(c)"><span class="im" [class.foe]="c.kind === 'enemy'">@if (c.portraitId) { <img [src]="'/api/media/' + c.portraitId" alt=""> } @else { {{ c.name[0] }} }</span><span class="grow"><b class="ell">{{ c.name }}</b><span class="small muted ell">{{ subtitle(c) || (c.kind === 'npc' ? 'PNJ' : 'Enemigo') }}</span><span class="small muted">Vida {{ c.summary.hp.max }}</span></span></button> }</div> } }
    @if (creating()) { <new-character [cid]="cid()" (closed)="creating.set(false)" (created)="open($event)"/> }
    @if (beasts()) { <ui-dialog heading="Bestiario" [wide]="true" (closed)="beasts.set(false)"><input type="search" placeholder="Buscar criatura" aria-label="Buscar criatura" [ngModel]="q()" (ngModelChange)="q.set($event)">
      <div class="cards">@for (b of found(); track b.name) { <button class="c" (click)="addBeast(b)"><span class="im foe"><img [src]="'/api/media/' + b.icon" alt="" loading="lazy"></span><span class="grow"><b>{{ b.name }}</b><span class="small muted">{{ b.sheet.race }} · CR {{ b.sheet.cr }} · CA {{ b.sheet.ac }} · Vida {{ b.sheet.hp!.max }}</span></span><ui-icon name="plus"/></button> }</div>
      <p class="small muted">Contiene material del System Reference Document 5.1 (SRD 5.1) de Wizards of the Coast LLC, disponible en dndbeyond.com/srd, con licencia Creative Commons Attribution 4.0. Traducido y resumido.</p></ui-dialog> }`,
  styles: `:host{display:grid;gap:1rem} .c{display:flex;align-items:center;gap:.9rem;padding:.7rem .9rem;border:1px solid var(--line);border-radius:14px;background:var(--felt-2);color:inherit;font:inherit;text-align:left;cursor:pointer;min-width:0} .c:hover{border-color:var(--brass)} .c.mine{border-color:var(--sky)} .c .grow>*{display:block} .im{width:60px;height:60px;border-radius:50%;overflow:hidden;background:var(--felt-3);display:grid;place-items:center;font:700 1.6rem var(--serif);color:var(--sky);border:2px solid currentColor;flex:none} .im.foe{color:var(--wine)} .im img{width:100%;height:100%;object-fit:cover}`,
})
export class CharactersTab implements OnInit {
  readonly cid = input.required<string>(); readonly dm = input(false); readonly s = inject(Session); private readonly toast = inject(Toast); private readonly router = inject(Router);
  readonly list = signal<Character[] | null>(null); readonly creating = signal(false); readonly beasts = signal(false); readonly q = signal(''); readonly subtitle = subtitle;
  readonly others = computed(() => (this.list() ?? []).filter((c) => c.kind !== 'pc'));
  readonly found = computed(() => { const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return BESTIARY.filter((b) => n(`${b.name} ${b.sheet.race}`).includes(n(this.q()))); });
  ngOnInit() { this.load(); }
  of(k: string) { return (this.list() ?? []).filter((c) => c.kind === k); }
  load() { return this.toast.try(async () => this.list.set(await get(`/campaigns/${this.cid()}/characters`))); }
  open(c: Character) { this.router.navigate(['/personaje', c.id]); }
  async npc() { const c = await this.toast.try(() => post<Character>(`/campaigns/${this.cid()}/characters`, { kind: 'npc', name: 'Nuevo PNJ' })); if (c) this.router.navigate(['/personaje', c.id], { queryParams: { editar: 1 } }); }
  async addBeast(b: (typeof BESTIARY)[number]) { await this.toast.try(() => api('POST', `/campaigns/${this.cid()}/characters`, { kind: 'enemy', name: b.name, portraitId: b.icon, sheet: b.sheet }), `${b.name} añadido`); this.load(); }
}
