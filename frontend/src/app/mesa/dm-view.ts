import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SheetView } from '../sheet/sheet-view';
import { Portrait } from '../ui/portrait';
import { AreaTools } from './area-tools';
import { Board } from './board';
import { DamageBar } from './damage-bar';
import { edgeNear } from './design';
import { LightOptions } from './light-options';
import { Fighters } from './fighters';
import { FogTools } from './fog-tools';
import { MapEditor } from './map-editor';
import { Token } from './model';
import { Manual } from '../manual/manual';
import { Dialog } from '../ui/dialog';
import { Library } from '../ui/library';
import { Handout } from './handout';
import { TurnBar } from './turn-bar';
import { ScenePanel } from './scene-panel';
import { Mesa } from './store';
import { TalkCast } from './talk-cast';
import { TalkStage } from './talk-stage';
import { TokensPanel } from './tokens-panel';
import { Aim } from '../dice/aim';
import { InitiativeStage } from '../dice/initiative';
import { DiceStage } from '../dice/stage';
import { StrikeStage } from '../dice/strike';
import { Dice } from '../dice/store';
import { DiceTray } from '../dice/tray';
import { MusicControl } from '../music/control';
import { MusicPanel } from '../music/panel';
import { Tour } from '../tour/tour';
import { Icon } from '../ui/icon';

@Component({
  selector: 'mesa-dm', imports: [Board, DamageBar, AreaTools, MapEditor, LightOptions, Icon, RouterLink, ScenePanel, TokensPanel, Fighters, SheetView, DiceStage, InitiativeStage, StrikeStage, DiceTray, MusicControl, MusicPanel, FogTools, TurnBar, Handout, Dialog, Library, Manual, Portrait, TalkCast, TalkStage], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header><a class="btn ghost icon" [routerLink]="['/campana', m.campaign().id]" aria-label="Salir de la mesa"><ui-icon name="back"/></a>
      <select class="sc" aria-label="Escenario" [value]="m.scene()?.id" (change)="drawing.set(false); m.view($any($event.target).value)">@for (s of m.scenes(); track s.id) { <option [value]="s.id" [selected]="s.id === m.scene()?.id">{{ s.id === m.activeId() ? '● ' : '' }}{{ s.name }}</option> }</select>
      @if (m.scene(); as s) { @if (s.id === m.activeId()) { <span class="badge brass live" data-tour="mostrar">En la mesa</span> } @else { <button class="btn primary" data-tour="mostrar" (click)="m.activate(s.id)"><ui-icon name="eye"/><span class="wide">Mostrar a los jugadores</span><span class="slim">Mostrar</span></button> } }<span class="grow"></span>@if (!m.connected()) { <span class="badge off" role="status">Reconectando…</span> }<div class="who" [title]="names()" [attr.aria-label]="'Conectados: ' + names()">@for (p of players(); track p.id) { <span class="av" [class.in]="m.online().includes(p.id)">{{ p.displayName[0] }}</span> }</div><button class="btn ghost icon" (click)="reading.set(true)" aria-label="Manual" title="Manual de reglas"><ui-icon name="book"/></button><music-control/></header>
    <div class="body"><div class="stage" [class.meas]="measuring()" [style.--lift]="lift()">@if (talk()) { <talk-stage [dm]="!m.preview()"/> } @else { <mesa-board #board [scene]="m.scene()" [selected]="m.selectedId()" [aimed]="aim.shown()" [canMove]="canMove" (picked)="pick($event)" [seeFog]="!m.preview()" [areas]="m.areas()" [measure]="areaUi()?.shape() === 'rule'" [tool]="fogUi()?.tool() ?? null" [pen]="areaUi()?.pen() ?? mapUi()?.pen ?? null" (tapped)="tapDoor($event)" (drew)="m.fog({ add: $event })" [remote]="m.remote()" [points]="m.points()" (moved)="m.move($event)" (dragging)="m.dragging($event)" (undrag)="m.undrag($event)" (pointed)="m.send({ t: 'point', x: $event.x, y: $event.y })"/>
        <div class="zoom" [class.off2]="m.preview()"><button class="btn icon" (click)="board.zoom(1.3)" aria-label="Acercar"><ui-icon name="plus"/></button><button class="btn icon" (click)="board.zoom(1 / 1.3)" aria-label="Alejar"><ui-icon name="minus"/></button><button class="btn icon" (click)="board.fit()" aria-label="Ver todo"><ui-icon name="fit"/></button>@if (m.scene() && !drawing()) { <button class="btn icon" (click)="openMap()" aria-label="Dibujar el mapa" title="Dibujar el mapa"><ui-icon name="brush"/></button><button class="btn icon" [class.on]="fogging()" (click)="openFog()" aria-label="Niebla de guerra" title="Niebla de guerra"><ui-icon name="fog"/></button><button class="btn icon" [class.on]="measuring()" [attr.aria-pressed]="measuring()" (click)="measuring.set(!measuring()); fogging.set(false)" aria-label="Medir" title="Medir distancias y marcar áreas"><ui-icon name="ruler"/></button>@if (!m.scene()!.combat) { <button class="btn icon" (click)="m.combat('POST')" aria-label="Iniciar combate" title="Iniciar combate"><ui-icon name="swords"/></button> } }</div>
        @if (!fogging() && !drawing() && !m.preview()) { <turn-bar (picked)="pick($event)"/> }
        @if (fogging() && m.scene()) { <fog-tools (closed)="fogging.set(false)"/> } }
        @if (!m.scenes().length) { <div class="empty none"><h2>No hay escenarios</h2><p>Crea el primero en la campaña.</p><a class="btn primary" [routerLink]="['/campana', m.campaign().id]">Ir a la campaña</a></div> }@if (measuring() && m.scene()) { <area-tools/> }<dice-stage/><initiative-stage/><strike-stage/>@if (!drawing() && !m.preview()) { <damage-bar/> }<mesa-handout/>@if (m.preview()) { <div class="pv" role="status"><ui-icon name="eye"/><b>Así lo ve un jugador</b><button class="btn primary" (click)="m.asPlayer(false)">Volver</button></div> }</div>
      <aside [attr.inert]="m.preview() ? '' : null" [class.open]="tab() || drawing()">@if (drawing() && m.scene()) { <nav class="off2"></nav><div class="pan"><map-editor (closed)="drawing.set(false)"/></div> } @else { <nav role="tablist">@for (t of tabs(); track t.id) { <button role="tab" [attr.data-tour]="t.id" [attr.aria-selected]="tab() === t.id" (click)="toggle(t.id)"><ui-icon [name]="t.icon"/>{{ t.label }}</button> }</nav>
        <div class="pan">@switch (tab()) { @case ('fichas') { @if (easy()) { <div class="seg" role="radiogroup" aria-label="Qué fichas ver"><button type="button" role="radio" [attr.aria-checked]="!all()" (click)="all.set(false)">Combate</button><button type="button" role="radio" [attr.aria-checked]="all()" (click)="all.set(true)">Todas</button></div> }
            @if (easy() && !all()) { <mesa-fighters (edit)="sheetId.set(null); all.set(true)"/> } @else if (sheet(); as c) { <div class="row back"><button class="btn icon" (click)="sheetId.set(null)" aria-label="Volver a las fichas"><ui-icon name="back"/></button><ui-portrait [name]="c.name" [image]="c.portraitId" [detail]="c.detailId"/><h2 class="ell grow">{{ c.name }}</h2><a class="btn ghost icon" [routerLink]="['/personaje', c.id]" [queryParams]="{ editar: 1 }" aria-label="Editar hoja completa" title="Editar hoja completa"><ui-icon name="edit"/></a></div>
              <label class="check"><input type="checkbox" [checked]="dice.secret()" (change)="dice.setSecret($any($event.target).checked)">Tirar en secreto</label><sheet-view [c]="c" [canRoll]="true" (roll)="dice.roll($event, c.id)" (changed)="m.saveSheet(c, $event)"/> } @else if (talk()) { <talk-cast/> } @else { <mesa-tokens (focus)="board()?.focus($event)" (sheet)="sheetId.set($event)"/> } }
          @case ('dados') { <dice-tray/> } @case ('musica') { <music-panel/> } @case ('escenario') { @if (!talk()) { <button class="btn primary draw" (click)="openMap()"><ui-icon name="brush"/>Dibujar el mapa</button><light-options class="lo"/> }<mesa-scene/> }
          @case ('notas') { <div class="row acts"><button class="btn grow" (click)="showing.set(true)"><ui-icon name="image"/>Enseñar imagen</button><button class="btn grow" (click)="asPlayer()"><ui-icon name="eye"/>Ver como jugador</button></div><label class="field notes"><span>Notas del escenario (solo las ves tú)</span><textarea [value]="m.scene()?.notes ?? ''" maxlength="20000" (change)="m.patchScene({ notes: $any($event.target).value })" placeholder="Qué hay aquí, qué saben los PNJ, tesoros, trampas…"></textarea></label> } }</div> }</aside></div>
    @if (reading()) { <ui-dialog heading="Manual" (closed)="reading.set(false)"><button class="btn" (click)="reading.set(false); tour.start('mesa-dm')"><ui-icon name="help"/>Ver el tutorial de la mesa</button>@defer (on immediate) { <app-manual/> } @placeholder { <p class="muted">Abriendo el manual…</p> }</ui-dialog> }
    @if (showing()) { <ui-dialog heading="Enseñar una imagen a todos" [wide]="true" (closed)="showing.set(false)"><ui-library [pick]="true" [max]="2048" (picked)="showing.set(false); m.showImage($event.id)"/></ui-dialog> }`,
  styles: `.pv{position:absolute;left:50%;top:.7rem;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:.6rem;padding:.4rem .5rem .4rem .9rem;border:1px solid var(--brass);border-radius:12px;background:color-mix(in srgb,var(--felt-2) 96%,transparent);white-space:nowrap} .off2{display:none!important} aside[inert]{opacity:.35} .lo{margin-bottom:1rem} .draw{width:100%;margin-bottom:.9rem} .acts{margin-bottom:.9rem} .acts .btn{padding:0 .5rem}
    :host{--side:360px;display:grid;grid-template:auto 1fr/minmax(0,1fr);height:100dvh;overflow:clip} header{display:flex;align-items:center;gap:.5rem;padding:.4rem .6rem;background:var(--felt-2);border-bottom:1px solid var(--line)} .sc{flex:0 1 300px;min-width:0;font:700 1.05rem var(--serif)} .live{white-space:nowrap} .off{color:var(--wine);border-color:var(--wine)} .who{display:flex} .av{width:34px;height:34px;border-radius:50%;background:var(--felt-3);border:2px solid var(--line);display:grid;place-items:center;font:700 1rem var(--serif);margin-left:-6px;opacity:.5} .av.in{opacity:1;border-color:var(--leaf)} .slim{display:none}
    .body{display:grid;grid-template-columns:1fr 360px;min-height:0} .meas{--lift:8.4rem;--tools:8.4rem} .stage{position:relative;display:grid;min-height:0;min-width:0} .zoom{position:absolute;left:.7rem;top:.7rem;display:grid;gap:.4rem} .none{position:absolute;inset:auto;place-self:center;background:var(--felt-2)}
    aside{display:grid;grid-template-rows:auto 1fr;border-left:1px solid var(--line);background:var(--felt-2) var(--backdrop,none);min-height:0} nav{display:flex;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none} nav button{flex:1;display:grid;justify-items:center;gap:.1rem;padding:.45rem .3rem;min-width:58px;background:none;border:0;border-bottom:3px solid transparent;color:var(--muted);font:500 .85rem var(--sans);cursor:pointer} nav button[aria-selected=true]{color:var(--brass);border-color:var(--brass)}
    .pan{overflow-y:auto;padding:1rem;overscroll-behavior:contain} .back{flex-wrap:nowrap;margin-bottom:.4rem} .seg{display:grid;grid-template-columns:1fr 1fr;margin-bottom:.7rem;border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{min-height:44px;border:0;background:none;color:var(--paper);font:500 1rem var(--sans);cursor:pointer} .seg button[aria-checked=true]{background:var(--brass);color:var(--brass-ink);font-weight:700} .notes textarea{min-height:min(420px,40dvh)}
    @media(max-width:999px){.zoom{display:flex} .body{grid-template-columns:minmax(0,1fr);grid-template-rows:1fr auto} aside{border-left:0;border-top:1px solid var(--line);grid-template-rows:0fr auto;transition:grid-template-rows .2s} aside.open{grid-template-rows:44dvh auto} aside nav{order:2;padding-bottom:env(safe-area-inset-bottom);border-bottom:0;border-top:1px solid var(--line)} .pan{order:1;padding:0 1rem;min-height:0} aside.open .pan{padding:1rem} .wide{display:none}.slim{display:inline}.who{display:none}}`,
})
export class DmView {
  readonly m = inject(Mesa); readonly dice = inject(Dice); readonly aim = inject(Aim); private readonly owed = viewChild(DamageBar);
  /** El resultado de los dados sale por encima del daño pendiente y de la barra de medir. */
  readonly lift = computed(() => { const n = this.owed()?.lift(); return n ? `${n + (this.measuring() ? 8.4 : 0)}rem` : null; }); readonly board = viewChild(Board); private readonly tokens = viewChild(TokensPanel);
  readonly tab = signal(matchMedia('(min-width:1000px)').matches ? 'fichas' : ''); readonly sheetId = signal<string | null>(null);
  readonly sheet = computed(() => this.m.characters().find((c) => c.id === this.sheetId()) ?? null);
  /** Combate fácil: el panel enseña a los combatientes, salvo que se pidan todas las fichas. */
  readonly easy = computed(() => !!this.m.fight()?.easy); readonly all = linkedSignal({ source: this.easy, computation: () => false });
  readonly players = computed(() => this.m.campaign().members as { id: string; displayName: string }[]);
  readonly names = computed(() => this.players().filter((p) => this.m.online().includes(p.id)).map((p) => p.displayName).join(', ') || 'nadie');
  readonly talk = computed(() => this.m.scene()?.kind === 'talk');
  readonly tabs = computed(() => [{ id: 'fichas', label: this.talk() ? 'Personajes' : 'Fichas', icon: 'users' }, { id: 'dados', label: 'Dados', icon: 'dice' }, { id: 'musica', label: 'Música', icon: 'music' }, { id: 'escenario', label: 'Escenario', icon: 'map' }, { id: 'notas', label: 'Notas', icon: 'note' }]);
  readonly showing = signal(false); readonly reading = signal(false); readonly measuring = signal(false); readonly areaUi = viewChild(AreaTools);
  readonly drawing = signal(false); readonly mapUi = viewChild(MapEditor);
  openMap() { this.fogging.set(false); this.measuring.set(false); this.m.selectedId.set(null); this.drawing.set(true); }
  /** Pulsar una puerta la abre o la cierra. Una secreta queda descubierta al abrirla. */
  tapDoor(p: { x: number; y: number }) {
    const d = this.m.scene()?.design; if (!d || this.m.preview()) return;
    const x = (p.x - d.ox) / d.cell, y = (p.y - d.oy) / d.cell; if (x < 0 || y < 0 || x > d.cols || y > d.rows) return;
    const k = edgeNear(d, x, y), e = d.edges[k], v = k[0] === 'h' ? Math.abs(y - +k.split(':')[2]) : Math.abs(x - +k.split(':')[1]);
    if (v < 0.35 && (e === 'door' || e === 'open' || e === 'secret')) this.m.draw({ ...d, edges: { ...d.edges, [k]: e === 'open' ? 'door' : 'open' } });
  }
  asPlayer() { this.fogging.set(false); this.measuring.set(false); this.m.asPlayer(true); if (!matchMedia('(min-width:1000px)').matches) this.tab.set(''); } readonly fogging = signal(false); readonly fogUi = viewChild(FogTools);
  openFog() { const on = !this.fogging(); if (on && !this.m.scene()!.fog.on) this.m.fog({ on: true }); this.fogging.set(on); this.measuring.set(false); }
  readonly canMove = () => !this.fogging() && !this.drawing() && !this.m.preview();
  readonly editar = input(false);
  readonly tour = inject(Tour);
  constructor() {
    effect(() => { const s = this.m.scene(), d = this.drawing(), p = this.m.preview(); untracked(() => { this.tour.leave(d ? 'mesa-dm' : 'mapa'); if (s?.kind === 'talk') { this.drawing.set(false); this.fogging.set(false); this.measuring.set(false); return; } if (s && !p) this.tour.offer(d ? 'mapa' : 'mesa-dm'); }); }); inject(DestroyRef).onDestroy(() => { this.tour.leave('mapa'); this.tour.leave('mesa-dm'); });
    queueMicrotask(() => { if (this.editar() && this.m.scene()?.kind === 'map') this.openMap(); }); effect(() => { const t = this.tokens(); if (t) t.center = () => this.board()!.center(); }); }
  /** En pantallas estrechas, pulsar la pestaña abierta la cierra y deja todo el sitio al tablero. */
  toggle(id: string) { this.tab.update((t) => (t === id && !matchMedia('(min-width:1000px)').matches ? '' : id)); }
  pick(t: Token | null) { if (this.m.preview()) return; if (t && this.aim.open() && this.aim.list().includes(t)) return this.aim.pick(t.id); this.m.selectedId.set(t?.id ?? null); if (t && t.characterId !== this.sheetId()) this.sheetId.set(null); if (t) { this.tab.set('fichas'); if (!this.m.fight()?.order.some((o) => o.id === t.id)) this.all.set(true); } }
}
