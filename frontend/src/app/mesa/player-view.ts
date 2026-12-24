import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DiceStage } from '../dice/stage';
import { Dice } from '../dice/store';
import { DiceTray } from '../dice/tray';
import { MusicControl } from '../music/control';
import { NewCharacter } from '../pages/characters-tab';
import { define, GLOSSARY } from '../sheet/glossary';
import { SheetView } from '../sheet/sheet-view';
import { Icon } from '../ui/icon';
import { Board } from './board';
import { KINDS, Token } from './model';
import { Handout } from './handout';
import { TurnBar } from './turn-bar';
import { Mesa } from './store';

/** Mesa del jugador: escenario, su ficha y sus dudas. Nada más. */
@Component({
  selector: 'mesa-player', imports: [Board, SheetView, Icon, RouterLink, FormsModule, NewCharacter, DiceStage, DiceTray, MusicControl, TurnBar, Handout], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header><a class="btn ghost icon" [routerLink]="['/campana', m.campaign().id]" aria-label="Salir de la mesa"><ui-icon name="back"/></a><b class="ell grow">{{ m.scene()?.name ?? m.campaign().name }}</b>@if (!m.connected()) { <span class="badge off" role="status">Reconectando…</span> }<music-control/></header>
    <div class="stage"><mesa-board #board [scene]="m.scene()" [selected]="m.selectedId()" [canMove]="canMove" [measure]="measuring()" [who]="me()?.id ?? ''" [remote]="m.remote()" [points]="m.points()" (picked)="pick($event)" (moved)="m.move($event)" (dragging)="m.dragging($event)" (pointed)="m.send({ t: 'point', x: $event.x, y: $event.y })"/>
      @if (!m.scene()) { <div class="wait"><h2>Esperando al Dungeon Master</h2><p class="muted">El escenario aparecerá aquí en cuanto lo ponga en la mesa.</p></div> }
      @if (m.scene()?.light?.on && !m.scene()?.viewers?.length) { <div class="wait"><h2>Todo está oscuro</h2><p class="muted">Tu personaje aún no está en este escenario.</p></div> }
      <div class="fl">@if (token(); as t) { <button class="btn icon" (click)="find(t)" aria-label="Buscar mi ficha" title="Buscar mi ficha"><ui-icon name="user"/></button>@if (m.scene()?.light?.dark) { <button class="btn icon" [class.on]="t.light" [attr.aria-pressed]="!!t.light" (click)="m.send({ t: 'torch', id: t.id, on: !t.light })" aria-label="Antorcha" title="Encender o apagar tu antorcha"><ui-icon name="flame"/></button> } }<button class="btn icon" (click)="board.fit()" aria-label="Ver todo el escenario" title="Ver todo"><ui-icon name="fit"/></button><button class="btn icon" [class.on]="measuring()" [attr.aria-pressed]="measuring()" (click)="measuring.set(!measuring())" aria-label="Medir" title="Medir distancia"><ui-icon name="ruler"/></button></div>
      <turn-bar (picked)="board.focus($event)"/>
      @if (other(); as t) { <div class="oc" [class.low]="m.scene()?.combat" role="dialog" [attr.aria-label]="t.name"><div class="row"><span class="im" [style.border-color]="K[t.kind].color">@if (t.imageId) { <img [src]="'/api/media/' + t.imageId" alt=""> } @else { {{ t.name[0] }} }</span><div class="grow"><h3 class="ell">{{ t.name }}</h3><span class="small muted">{{ K[t.kind].label }}</span></div><button class="btn ghost icon" (click)="m.selectedId.set(null)" aria-label="Cerrar"><ui-icon name="close"/></button></div>
        @for (b of t.bars; track $index) { <p class="row between"><span>{{ b.label }}</span><b class="num">{{ b.value }} / {{ b.max }}</b></p> } @for (c of t.conditions; track c) { <p><b>{{ c }}.</b> <span class="small">{{ define(c) }}</span></p> }</div> }
      <dice-stage/><mesa-handout/></div>
    <aside [class.open]="tab()"><div class="pan">@switch (tab()) {
        @case ('ficha') { @if (me(); as c) { <div class="who">@if (c.portraitId) { <img [src]="'/api/media/' + c.portraitId" alt=""> }<div class="grow">@if (m.mine().length > 1) { <select aria-label="Personaje" (change)="meId.set($any($event.target).value)">@for (x of m.mine(); track x.id) { <option [value]="x.id" [selected]="x.id === c.id">{{ x.name }}</option> }</select> } @else { <h2 class="ell">{{ c.name }}</h2> }</div><a class="btn ghost icon" [routerLink]="['/personaje', c.id]" [queryParams]="{ editar: 1 }" aria-label="Editar ficha" title="Editar ficha"><ui-icon name="edit"/></a></div>
            <sheet-view [c]="c" [canRoll]="true" (roll)="dice.roll($event, c.id)" (changed)="m.saveSheet(c, $event)"/> }
          @else { <div class="empty"><h2>Aún no tienes personaje</h2><p>Créalo a mano o sube tu hoja en PDF.</p><button class="btn primary" (click)="creating.set(true)"><ui-icon name="plus"/>Crear personaje</button></div> } }
        @case ('dados') { <dice-tray/> }
        @case ('dudas') { <input type="search" placeholder="Buscar: ventaja, agarrado, esquivar…" aria-label="Buscar una regla" [ngModel]="q()" (ngModelChange)="q.set($event)">@for (g of rules(); track g.group) { <h3 class="muted">{{ g.group }}</h3>@for (i of g.items; track i.n) { <details [open]="q().length > 2"><summary>{{ i.n }}</summary><p>{{ i.d }}</p></details> } } @empty { <p class="muted">Nada con ese nombre. Pregunta a tu DM.</p> } }
      }</div>
      <nav role="tablist">@for (t of tabs; track t.id) { <button role="tab" [attr.aria-selected]="tab() === t.id" (click)="toggle(t.id)"><ui-icon [name]="t.icon"/>{{ t.label }}</button> }</nav></aside>
    @if (creating()) { <new-character [cid]="m.campaign().id" (closed)="creating.set(false)" (created)="creating.set(false)"/> }`,
  styles: `:host{display:grid;height:100dvh;overflow:clip;grid-template:auto 1fr auto/minmax(0,1fr)} header{grid-row:1;display:flex;align-items:center;gap:.5rem;padding:.3rem .6rem;background:var(--felt-2);border-bottom:1px solid var(--line);font-family:var(--serif)} .off{color:var(--wine);border-color:var(--wine)} .stage{position:relative;display:grid;min-height:0;min-width:0}
    .fl{position:absolute;right:.7rem;top:.7rem;display:grid;gap:.4rem} .wait{position:absolute;place-self:center;text-align:center;padding:1rem} .oc{position:absolute;left:.7rem;right:4.2rem;top:.7rem;max-width:340px;background:var(--felt-2);border:1px solid var(--line);border-radius:14px;padding:.7rem;display:grid;gap:.5rem;max-height:70%;overflow:auto} .oc.low{top:8.2rem} .im{width:44px;height:44px;border-radius:50%;border:2px solid;overflow:hidden;display:grid;place-items:center;font:700 1.1rem var(--serif);flex:none} .im img{width:100%;height:100%;object-fit:cover}
    aside{background:var(--felt-2);border-top:1px solid var(--line);display:grid;grid-template-rows:0fr auto;min-height:0;transition:grid-template-rows .2s} aside.open{grid-template-rows:56dvh auto} .pan{overflow-y:auto;overscroll-behavior:contain;min-height:0;padding:0 1rem} .open .pan{padding:.8rem 1rem} nav{display:flex;border-top:1px solid var(--line);padding-bottom:env(safe-area-inset-bottom)} nav button{flex:1;display:grid;justify-items:center;gap:.1rem;padding:.5rem 0;background:none;border:0;border-top:3px solid transparent;color:var(--muted);font:500 .95rem var(--sans);cursor:pointer} nav ui-icon{width:1.6em;height:1.6em} nav button[aria-selected=true]{color:var(--brass);border-color:var(--brass)}
    .who{display:flex;align-items:center;gap:.7rem;margin-bottom:.7rem} .who img{width:48px;height:48px;border-radius:50%;object-fit:cover} .pan>h3{margin:1rem 0 .2rem} details{border-bottom:1px solid var(--line)} summary{min-height:46px;display:flex;align-items:center;cursor:pointer;font-weight:500} details p{padding-bottom:.8rem;color:var(--muted)}
    @media(min-width:1000px){:host{grid-template:auto 1fr/1fr 420px} header{grid-column:1/-1} aside,aside.open{grid-template-rows:1fr;border-top:0;border-left:1px solid var(--line);grid-template-rows:auto 1fr} nav{order:-1;border-top:0;border-bottom:1px solid var(--line)} .pan,.open .pan{padding:1rem}}
    @media(max-height:500px) and (max-width:999px){:host{grid-template:auto 1fr/1fr auto} header{grid-column:1/-1} aside{border-top:0;grid-template-rows:none;grid-template-columns:0 auto} aside.open{grid-template-rows:none;grid-template-columns:min(380px,50vw) auto} aside .pan{padding:0} nav{flex-direction:column;border-top:0;border-left:1px solid var(--line)} nav button{padding:0 .8rem;align-content:center}}`,
})
export class PlayerView {
  readonly m = inject(Mesa); readonly dice = inject(Dice); readonly K = KINDS; readonly define = define; readonly board = viewChild.required(Board);
  private readonly wide = matchMedia('(min-width:1000px)').matches;
  readonly tab = signal(this.wide ? 'ficha' : ''); readonly creating = signal(false); readonly measuring = signal(false); readonly q = signal('');
  readonly tabs = [{ id: 'ficha', label: 'Mi ficha', icon: 'sheet' }, { id: 'dados', label: 'Dados', icon: 'dice' }, { id: 'dudas', label: 'Dudas', icon: 'help' }];
  readonly meId = linkedSignal(() => this.m.mine()[0]?.id ?? ''); readonly me = computed(() => this.m.mine().find((c) => c.id === this.meId()) ?? this.m.mine()[0] ?? null);
  readonly token = computed(() => this.m.scene()?.tokens.find((t) => t.characterId && t.characterId === this.me()?.id) ?? null);
  readonly other = computed(() => { const t = this.m.selected(); return t && !this.owns(t) ? t : null; });
  readonly rules = computed(() => { const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = n(this.q().trim()); return GLOSSARY.map((g) => ({ ...g, items: g.items.filter((i) => !q || n(i.n + i.d).includes(q)) })).filter((g) => g.items.length); });
  constructor() { this.dice.as = () => this.me()?.id ?? null; }
  private owns(t: Token) { return !!t.ownerId && this.m.mine().some((c) => c.id === t.characterId); }
  readonly canMove = (t: Token) => this.owns(t);
  toggle(id: string) { this.tab.update((t) => (t === id && !matchMedia('(min-width:1000px)').matches ? '' : id)); }
  pick(t: Token | null) { this.m.selectedId.set(t?.id ?? null); if (t && this.owns(t)) { this.meId.set(t.characterId!); this.tab.set('ficha'); } }
  find(t: Token) { this.board().focus(t, true); this.m.selectedId.set(t.id); }
}
