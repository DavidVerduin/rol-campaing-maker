import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { abName } from '../sheet/model';
import { added, lost, Roll, stateOf } from './model';

/** Desglose de una tirada: «2d6 (3, 5) + 3». El dado descartado sale tachado. */
@Component({
  selector: 'roll-line', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (r().hits; as l) { @for (h of l; track $index) { <div class="h"><span class="to"><b>{{ h.a }}</b> → <b>{{ h.who || 'alguien que no ves' }}</b></span> @if (!h.area) { <em [class.ok]="h.hit" [class.no]="h.hit === false">{{ h.crit ? '¡Crítico!' : h.nat === 'min' ? 'Pifia' : h.hit === null ? 'Lo decide el DM' : h.hit ? 'Acierta' : 'Falla' }}</em> }@if (h.save && h.hit) { <em class="sv">{{ h.save.ok === null ? '¿Se salva?' : h.save.ok ? 'Se salva' : 'No se salva' }}</em> }@if (short() && l.length > 1) { @if (lost(h)) { <span class="by">{{ lost(h) }} de daño</span> }@if (stateOf(h); as s) { <span class="by">{{ s }}</span> } } @else { @if (!h.area) { <div class="d"><roll-line [r]="{ dice: h.dice, mod: h.mod, luck: h.luck }"/> = {{ h.total }}@if (h.dmg; as d) { <span class="sep">·</span> daño <roll-line [r]="{ dice: d.dice, mod: d.mod, savage: d.savage }"/> = <b>{{ d.total }}</b> }</div> }
        @if (h.save?.dice || h.more) { <div class="d">@if (h.save; as s) { @if (s.dice) { Salvación de {{ abName(s.ab) }} <roll-line [r]="{ dice: s.dice, mod: s.mod ?? 0, luck: s.luck }"/>@if (s.total !== undefined) { = {{ s.total }} }<span class="sep">·</span> } }
          @if (h.more?.dmg; as d) { @if (h.save?.ok !== true || added(h)) { {{ h.area ? 'daño' : 'añade' }}@if (!h.area || !$index) { <roll-line [r]="{ dice: d.dice, mod: d.mod }"/> = }<b>{{ d.total }}</b>@if (h.save?.ok) { , la mitad: <b>{{ added(h) }}</b> } } } @if (stateOf(h); as s) { <b>{{ s }}</b> }</div> } }</div> } }
    @for (g of groups(); track $index) { <span>{{ g.neg ? '− ' : $index ? '+ ' : '' }}{{ g.n }}d{{ g.d }} (@for (x of g.dice; track $index) {{{ $index ? ', ' : '' }}<span [class.drop]="x.drop">{{ x.v }}</span>})</span> }@if (r().mod) { <span>{{ r().mod < 0 ? '− ' + -r().mod : (groups().length ? '+ ' : '') + r().mod }}</span> }@if (r().mode) { <em>{{ r().mode === 'adv' ? 'ventaja' : 'desventaja' }}</em> }@if (r().luck) { <em class="lk">¡Suerte! Repite el 1</em> }@if (r().savage) { <em class="lk">Ataques salvajes: un dado más</em> }`,
  styles: `:host{display:flex;flex-wrap:wrap;gap:0 .35rem;color:var(--muted);font-size:.95rem} .lk{color:var(--brass)} .h{flex-basis:100%} .h+.h{margin-top:.25rem} .to b{display:inline;color:var(--paper);font-weight:500} .by{margin-left:.45rem} .h em{margin-left:.45rem;font-style:normal;font-weight:700} .ok{color:var(--leaf)} .no{color:var(--wine)} .sv{color:var(--brass)} .d{display:flex;flex-wrap:wrap;gap:0 .3rem} .d b{color:var(--paper)} .drop{text-decoration:line-through;opacity:.6}`,
})
export class RollLine {
  readonly added = added; readonly lost = lost; readonly stateOf = stateOf; readonly abName = abName;
  readonly r = input.required<Pick<Roll, 'dice' | 'mod'> & Partial<Roll>>();
  /** Con varios ataques, solo el resumen de cada uno: el desglose queda en el registro. */
  readonly short = input(false);
  readonly groups = computed(() => { const l: { d: number; neg: boolean; n: number; dice: Roll['dice'] }[] = []; for (const x of this.r().dice) { let g = l.at(-1); if (!g || g.d !== x.d || g.neg !== !!x.neg) l.push((g = { d: x.d, neg: !!x.neg, n: 0, dice: [] })); g.dice.push(x); if (!x.drop) g.n++; } return l; });
}
