import { ChangeDetectionStrategy, Component, effect, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Toast } from '../core/toast';
import { Board } from '../mesa/board';
import { Token } from '../mesa/model';
import { ScenePanel } from '../mesa/scene-panel';
import { Mesa } from '../mesa/store';
import { TokensPanel } from '../mesa/tokens-panel';
import { Icon } from '../ui/icon';

@Component({
  selector: 'page-mesa', imports: [Board, Icon, RouterLink, ScenePanel, TokensPanel], providers: [Mesa], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header><a class="btn ghost icon" [routerLink]="['/campana', id()]" aria-label="Salir de la mesa"><ui-icon name="back"/></a>
      <select class="sc" aria-label="Escenario" [value]="m.scene()?.id" (change)="m.view($any($event.target).value)">@for (s of m.scenes(); track s.id) { <option [value]="s.id" [selected]="s.id === m.scene()?.id">{{ s.id === m.activeId() ? '● ' : '' }}{{ s.name }}</option> }</select>
      @if (m.scene(); as s) { @if (s.id === m.activeId()) { <span class="badge brass live">En la mesa</span> } @else { <button class="btn primary" (click)="m.activate(s.id)"><ui-icon name="eye"/><span class="wide">Mostrar a los jugadores</span><span class="slim">Mostrar</span></button> } }</header>
    <div class="body"><div class="stage"><mesa-board #board [scene]="m.scene()" [selected]="m.selectedId()" [canMove]="canMove" (picked)="pick($event)" (moved)="m.patchToken($event.id, { x: $event.x, y: $event.y })"/>
        <div class="zoom"><button class="btn icon" (click)="board.zoom(1.3)" aria-label="Acercar"><ui-icon name="plus"/></button><button class="btn icon" (click)="board.zoom(1 / 1.3)" aria-label="Alejar"><ui-icon name="minus"/></button><button class="btn icon" (click)="board.fit()" aria-label="Ver todo"><ui-icon name="fit"/></button></div>
        @if (loaded() && !m.scenes().length) { <div class="empty none"><h2>No hay escenarios</h2><p>Crea el primero en la campaña.</p><a class="btn primary" [routerLink]="['/campana', id()]">Ir a la campaña</a></div> }</div>
      <aside [class.open]="tab()"><nav role="tablist">@for (t of tabs; track t.id) { <button role="tab" [attr.aria-selected]="tab() === t.id" (click)="toggle(t.id)"><ui-icon [name]="t.icon"/>{{ t.label }}</button> }</nav>
        <div class="pan">@switch (tab()) { @case ('fichas') { <mesa-tokens (focus)="board.focus($event)"/> } @case ('escenario') { <mesa-scene/> }
          @case ('notas') { <label class="field notes"><span>Notas del escenario (solo las ves tú)</span><textarea [value]="m.scene()?.notes ?? ''" maxlength="20000" (change)="m.patchScene({ notes: $any($event.target).value })" placeholder="Qué hay aquí, qué saben los PNJ, tesoros, trampas…"></textarea></label> } }</div></aside></div>`,
  styles: `:host{display:grid;grid-template-rows:auto 1fr;height:100dvh;overflow:hidden} header{display:flex;align-items:center;gap:.5rem;padding:.4rem .6rem;background:var(--felt-2);border-bottom:1px solid var(--line)} .sc{flex:0 1 300px;min-width:0;font:700 1.05rem var(--serif)} .live{white-space:nowrap} .slim{display:none}
    .body{display:grid;grid-template-columns:1fr 360px;min-height:0} .stage{position:relative;display:grid;min-height:0;min-width:0} .zoom{position:absolute;left:.7rem;top:.7rem;display:grid;gap:.4rem} .none{position:absolute;inset:auto;place-self:center;background:var(--felt-2)}
    aside{display:grid;grid-template-rows:auto 1fr;border-left:1px solid var(--line);background:var(--felt-2);min-height:0} nav{display:flex;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none} nav button{flex:1;display:grid;justify-items:center;gap:.1rem;padding:.45rem .3rem;min-width:62px;background:none;border:0;border-bottom:3px solid transparent;color:var(--muted);font:500 .85rem var(--sans);cursor:pointer} nav button[aria-selected=true]{color:var(--brass);border-color:var(--brass)}
    .pan{overflow-y:auto;padding:1rem;overscroll-behavior:contain} .notes textarea{min-height:min(420px,40dvh)}
    @media(max-width:999px){.zoom{display:flex} .body{grid-template-columns:1fr;grid-template-rows:1fr auto} aside{border-left:0;border-top:1px solid var(--line);grid-template-rows:0fr auto;transition:grid-template-rows .2s} aside.open{grid-template-rows:44dvh auto} aside nav{order:2;padding-bottom:env(safe-area-inset-bottom);border-bottom:0;border-top:1px solid var(--line)} .pan{order:1;padding:0 1rem;min-height:0} aside.open .pan{padding:1rem} .wide{display:none}.slim{display:inline}}`,
})
export class MesaPage implements OnInit {
  readonly id = input.required<string>(); readonly escena = input<string>(); readonly m = inject(Mesa); private readonly toast = inject(Toast); private readonly router = inject(Router);
  readonly board = viewChild.required(Board); private readonly tokens = viewChild(TokensPanel);
  readonly loaded = signal(false); readonly tab = signal(matchMedia('(min-width:1000px)').matches ? 'fichas' : '');
  readonly tabs = [{ id: 'fichas', label: 'Fichas', icon: 'users' }, { id: 'escenario', label: 'Escenario', icon: 'map' }, { id: 'notas', label: 'Notas', icon: 'note' }];
  readonly canMove = () => true;
  constructor() { effect(() => { const t = this.tokens(); if (t) t.center = () => this.board().center(); }); }
  async ngOnInit() { try { await this.m.open(this.id(), this.escena()); } catch (e: any) { this.toast.show(e.message, true); this.router.navigate(['/']); } this.loaded.set(true); }
  /** En pantallas estrechas, pulsar la pestaña abierta la cierra y deja todo el sitio al tablero. */
  toggle(id: string) { this.tab.update((t) => (t === id && !matchMedia('(min-width:1000px)').matches ? '' : id)); }
  pick(t: Token | null) { this.m.selectedId.set(t?.id ?? null); if (t) this.tab.set('fichas'); }
}
