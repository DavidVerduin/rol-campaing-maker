import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Roll } from './model';

/** Desglose de una tirada: «2d6 (3, 5) + 3». El dado descartado sale tachado. */
@Component({
  selector: 'roll-line', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (g of groups(); track $index) { <span>{{ g.neg ? '− ' : $index ? '+ ' : '' }}{{ g.n }}d{{ g.d }} (@for (x of g.dice; track $index) {{{ $index ? ', ' : '' }}<span [class.drop]="x.drop">{{ x.v }}</span>})</span> }@if (r().mod) { <span>{{ r().mod < 0 ? '− ' + -r().mod : (groups().length ? '+ ' : '') + r().mod }}</span> }@if (r().mode) { <em>{{ r().mode === 'adv' ? 'ventaja' : 'desventaja' }}</em> }@if (r().luck) { <em class="lk">¡Suerte! Repite el 1</em> }@if (r().savage) { <em class="lk">Ataques salvajes: un dado más</em> }`,
  styles: `:host{display:flex;flex-wrap:wrap;gap:0 .35rem;color:var(--muted);font-size:.95rem} .lk{color:var(--brass)} .drop{text-decoration:line-through;opacity:.6}`,
})
export class RollLine {
  readonly r = input.required<Roll>();
  readonly groups = computed(() => { const l: { d: number; neg: boolean; n: number; dice: Roll['dice'] }[] = []; for (const x of this.r().dice) { let g = l.at(-1); if (!g || g.d !== x.d || g.neg !== !!x.neg) l.push((g = { d: x.d, neg: !!x.neg, n: 0, dice: [] })); g.dice.push(x); if (!x.drop) g.n++; } return l; });
}
