import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Icon } from '../ui/icon';
import { Token } from './model';
import { Mesa } from './store';

/** Contadores de una ficha, para sumar y restar en la partida. */
@Component({
  selector: 'token-bars', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (b of token().bars; track $index) { <div class="bar"><i [style.background]="b.color" [style.width.%]="b.max ? b.value / b.max * 100 : 0"></i><span class="ell">{{ b.label }}</span><b class="num">{{ b.value }} / {{ b.max }}</b></div>
      <form class="q" (submit)="$event.preventDefault(); apply($index, amt.value); amt.value = ''"><button type="button" class="btn" (click)="apply($index, '-' + (amt.value || 1)); amt.value = ''" [attr.aria-label]="'Restar a ' + b.label"><ui-icon name="minus"/></button><input #amt inputmode="numeric" placeholder="cantidad" [attr.aria-label]="'Cantidad para ' + b.label"><button type="button" class="btn" (click)="apply($index, '+' + (amt.value || 1)); amt.value = ''" [attr.aria-label]="'Sumar a ' + b.label"><ui-icon name="plus"/></button></form> }`,
  styles: `:host{display:grid;gap:.8rem} :host:empty{display:none} .bar{position:relative;height:34px;border-radius:9px;background:var(--felt);overflow:hidden;display:flex;justify-content:space-between;align-items:center;padding:0 .7rem;gap:.5rem} .bar i{position:absolute;inset:0 auto 0 0;opacity:.75;max-width:100%;transition:width .25s} .bar span,.bar b{position:relative;text-shadow:0 1px 3px #000}
    .q{display:grid;grid-template-columns:52px 1fr 52px;gap:.4rem;margin-top:-.4rem} .q .btn{padding:0} .q input{text-align:center}`,
})
export class TokenBars {
  readonly token = input.required<Token>(); private readonly m = inject(Mesa);
  apply(i: number, raw: string) {
    const v = raw.replace(/\s/g, ''), l = this.token().bars; if (!/^[+-]?\d{1,5}$/.test(v)) return;
    const b = l[i], n = /^[+-]/.test(v) ? b.value + Number(v) : Number(v), value = Math.max(0, b.max ? Math.min(n, b.max) : n);
    this.m.patchToken(this.token().id, { bars: l.map((x, j) => (j === i ? { ...x, value } : x)) });
  }
}
