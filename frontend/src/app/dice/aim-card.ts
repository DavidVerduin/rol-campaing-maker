import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { KINDS } from '../mesa/model';
import { bonusOf } from '../sheet/model';
import { Aim } from './aim';

/** Dentro de la tarjeta de un ataque: a quién va y, si la acción tiene varios, cómo se reparten. */
@Component({
  selector: 'aim-card', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (aim.list().length) { <p class="small muted">{{ aim.area() ? 'Objetivos: elige aquí o en el mapa a todos los que alcanza. Cada uno hace su salvación.' : 'Objetivo: elígelo aquí o toca su ficha en el mapa.' }}</p>
      <div class="tg" role="group" aria-label="Objetivo">@for (t of aim.list(); track t.id) { <button type="button" [class.on]="aim.chosen().includes(t)" [attr.aria-pressed]="aim.chosen().includes(t)" (click)="aim.pick(t.id)"><span class="im" [style.border-color]="K[t.kind].color">@if (t.imageId) { <img [src]="'/api/media/' + t.imageId" alt=""> } @else { {{ t.name[0] }} }</span><span class="ell">{{ t.name }}</span></button> }</div> }
    @if (aim.target() && aim.blows().length > 1) { <div class="row between"><span>{{ text() }}</span><button type="button" class="btn" [class.on]="aim.split()" [attr.aria-expanded]="aim.split()" (click)="aim.split.set(!aim.split())">Repartir</button></div>
      @if (aim.split()) { @for (b of aim.blows(); track $index) { <div class="sp"><select [attr.aria-label]="'Ataque ' + ($index + 1)" (change)="aim.edit($index, { i: +$any($event.target).value })">@for (a of usable(); track a.i) { <option [value]="a.i" [selected]="a.i === b.i">{{ a.name }}</option> }<option value="-1" [selected]="b.i < 0">No usarlo</option></select>
        <select [attr.aria-label]="'Objetivo del ataque ' + ($index + 1)" [disabled]="b.i < 0" (change)="aim.edit($index, { to: $any($event.target).value })">@for (t of aim.list(); track t.id) { <option [value]="t.id" [selected]="t.id === (b.to ?? aim.target()!.id)">{{ t.name }}</option> }</select></div> } } }`,
  styles: `:host{display:grid;gap:.5rem} .tg{display:flex;flex-wrap:wrap;gap:.4rem;max-height:9.2rem;overflow-y:auto} .tg button{display:flex;align-items:center;gap:.45rem;min-height:44px;max-width:100%;min-width:0;padding:.15rem .8rem .15rem .25rem;border:1px solid var(--line);border-radius:99px;background:none;color:var(--paper);font:500 1rem var(--sans);cursor:pointer} .tg button.on{background:var(--brass);border-color:var(--brass);color:var(--brass-ink)} .im{flex:none;width:34px;height:34px;border-radius:50%;border:2px solid;overflow:hidden;display:grid;place-items:center;background:var(--felt);color:var(--paper);font:700 1rem var(--serif)} .im img{width:100%;height:100%;object-fit:cover} .sp{display:grid;grid-template-columns:1fr 1fr;gap:.4rem} .row{flex-wrap:nowrap}`,
})
export class AimCard {
  readonly aim = inject(Aim); readonly K = KINDS;
  /** Los que no tienen bono (un aliento, una cura) no van contra la CA. */
  readonly usable = computed(() => this.aim.attacks().map((a, i) => ({ i, name: a.name, ok: bonusOf(a) !== null })).filter((a) => a.ok));
  readonly text = computed(() => { const l = this.aim.blows().filter((b) => b.i >= 0), n = new Map<string, number>(); for (const b of l) { const k = this.aim.attacks()[b.i]?.name ?? ''; n.set(k, (n.get(k) ?? 0) + 1); } return `${l.length} ${l.length === 1 ? 'ataque' : 'ataques'}: ${[...n].map(([k, v]) => (v > 1 ? `${k} ×${v}` : k)).join(', ')}`; });
}
