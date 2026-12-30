import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, output, untracked } from '@angular/core';
import { Dice } from '../dice/store';
import { SheetView } from '../sheet/sheet-view';
import { Icon } from '../ui/icon';
import { lifeOf } from './gauges';
import { KINDS, Token } from './model';
import { Mesa } from './store';
import { TokenBars } from './token-bars';

/** Panel del DM en el combate fácil: todos los combatientes en orden, con la hoja de quien tiene el turno abierta. La abierta es la ficha seleccionada. */
@Component({
  selector: 'mesa-fighters', imports: [Icon, SheetView, TokenBars], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (o of rows(); track o.t.id) { @let t = o.t; @let on = m.selectedId() === t.id; <section [class.on]="on" [class.cur]="t.id === m.fight()?.current" [attr.data-id]="t.id">
      <button class="hd" [attr.aria-expanded]="on" (click)="m.selectedId.set(on ? null : t.id)"><span class="im" [style.border-color]="K[t.kind].color">@if (t.imageId) { <img [src]="'/api/media/' + t.imageId" alt=""> } @else { {{ t.name[0] }} }</span><span class="nm"><b class="ell">{{ t.name }}</b>@if (t.id === m.fight()?.current) { <small class="now">Su turno</small> } @else if (t.conditions.length) { <small class="ell muted">{{ t.conditions.join(', ') }}</small> }</span>@if (t.hidden) { <ui-icon name="eyeoff"/> }@if (life(t); as b) { <span class="num" [class.low]="b.value <= b.max / 4">{{ b.value }}/{{ b.max }}</span> }<b class="num in">{{ o.init ?? '…' }}</b></button>
      @if (on) { <div class="bd">@if (!t.linked) { <token-bars [token]="t"/> }
        @if (o.c; as c) { <label class="check"><input type="checkbox" [checked]="dice.secret()" (change)="dice.setSecret($any($event.target).checked)">Tirar en secreto</label><sheet-view [c]="c" [canRoll]="true" start="atq" [life]="t.linked" (roll)="dice.roll($event, c.id)" (changed)="m.saveSheet(c, $event)"/> } @else { <p class="muted small">No tiene hoja: tira sus ataques desde «Dados».</p> }
        <button class="btn" (click)="edit.emit()"><ui-icon name="edit"/>Estados y ficha del mapa</button></div> }</section> }`,
  styles: `:host{display:grid;gap:.4rem;align-content:start} section{border:1px solid transparent;border-radius:12px;scroll-margin-top:.6rem} section.on{border-color:var(--line);background:color-mix(in srgb,var(--felt) 45%,transparent)} .hd{display:flex;align-items:center;gap:.6rem;width:100%;min-height:54px;padding:.25rem .55rem;border:0;border-radius:12px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer} .hd:hover{background:var(--felt-3)} .cur .hd{box-shadow:inset 4px 0 0 var(--brass)} .im{width:42px;height:42px;border-radius:50%;border:2px solid;overflow:hidden;display:grid;place-items:center;font:700 1.1rem var(--serif);flex:none} .im img{width:100%;height:100%;object-fit:cover} .nm{flex:1;min-width:0;display:grid;line-height:1.25} .now{color:var(--brass);font-weight:700} .low{color:var(--wine)} .in{min-width:1.9rem;text-align:right;font:700 1.2rem var(--serif);color:var(--muted)} .bd{display:grid;gap:.8rem;padding:.3rem .7rem .8rem}`,
})
export class Fighters {
  readonly m = inject(Mesa); readonly dice = inject(Dice); readonly K = KINDS; /** Abrir la ficha del mapa de la seleccionada. */ readonly edit = output();
  readonly rows = computed(() => { const by = new Map(this.m.scene()?.tokens.map((t) => [t.id, t])), cs = new Map(this.m.characters().map((c) => [c.id, c])); return (this.m.fight()?.order ?? []).flatMap((o) => { const t = by.get(o.id); return t ? [{ t, init: o.init, c: cs.get(t.characterId ?? '') }] : []; }); });
  life(t: Token) { return lifeOf(t.bars); }
  private readonly turn = computed(() => (this.m.fight()?.wait ? null : this.m.fight()?.current ?? null));
  constructor() {
    effect(() => { const id = this.turn(); untracked(() => { if (id) this.m.selectedId.set(id); }); });
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement; let was = '';
    afterRenderEffect(() => { const id = this.m.selectedId() ?? ''; if (id && id !== was) el.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' }); was = id; });
  }
}
