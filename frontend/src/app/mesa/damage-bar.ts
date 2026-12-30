import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Hit, lost, owes, stateOf, toll } from '../dice/model';
import { Dice } from '../dice/store';
import { abName } from '../sheet/model';
import { Icon } from '../ui/icon';

interface Due { key: string; roll: number; i: number; h: Hit; }
const FRESH = 2 * 3600_000, UNDO = 9000;

/** Daño y estados que esperan el visto bueno del DM. Lo recién aplicado se queda unos segundos para poder deshacerlo; después, desde el registro de los dados. */
@Component({
  selector: 'damage-bar', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (list().length) { <div class="bx" role="region" aria-label="Daño pendiente">
      @if (sure().length > 1) { <div class="rw all"><b class="grow">Daño pendiente</b><button class="btn primary" (click)="all()">Aplicar todo</button></div> }
      <ul>@for (d of list(); track d.key) { <li class="rw">@if (d.h.took; as k) { <span class="grow ell"><b>{{ d.h.who }}</b> {{ toll(k.hp + (k.temp ?? 0), k.state) }}{{ k.spent ? ' · aguanta con 1' : '' }}</span><button class="btn" (click)="undo(d)">Deshacer</button> }
        @else if (d.h.skip) { <span class="grow ell muted">{{ d.h.who }}: {{ d.h.asked ? 'falla' : 'sin restar' }}</span><button class="btn" (click)="undo(d)">Deshacer</button> }
        @else if (d.h.hit && d.h.save?.ok === null) { <span class="grow">¿<b>{{ d.h.who }}</b> se salva? <small class="muted">{{ abName(d.h.save!.ab) }} CD {{ d.h.save!.dc }}</small></span><button class="btn" (click)="resist(d, true)" [attr.aria-label]="d.h.who + ' se salva'">Sí</button><button class="btn" (click)="resist(d, false)" [attr.aria-label]="d.h.who + ' no se salva'">No</button> }
        @else { @let n = lost(d.h); <span class="grow ell">@if (d.h.hit === null) { ¿{{ d.h.total }} acierta a <b>{{ d.h.who }}</b>? } @else { <b>{{ d.h.who }}</b>{{ n ? ' · ' + n + ' de daño' : '' }}{{ stateOf(d.h) ? ' · ' + stateOf(d.h) : '' }} }</span><button class="btn" [class.primary]="sure().length < 2" (click)="pay(d)" [attr.aria-label]="n ? 'Restar ' + n + ' a ' + d.h.who : d.h.hit ? 'Aplicar ' + stateOf(d.h) + ' a ' + d.h.who : 'Acierta a ' + d.h.who">{{ d.h.hit === null ? (n ? 'Sí, −' + n : 'Sí') : 'Aplicar' }}</button><button class="btn icon" (click)="pay(d, true)" [attr.aria-label]="d.h.hit === null ? 'No acierta' : 'No restar el daño a ' + d.h.who"><ui-icon name="close"/></button> }</li> }</ul></div> }`,
  styles: `:host{position:absolute;z-index:5;left:50%;bottom:calc(.7rem + var(--tools,0rem));transform:translateX(-50%);width:min(430px,calc(100% - 1.4rem))} .bx{padding:.35rem .4rem .35rem .8rem;border:1px solid var(--brass);border-radius:14px;background:color-mix(in srgb,var(--felt-2) 97%,transparent);box-shadow:0 8px 24px #000a} ul{list-style:none;margin:0;padding:0;max-height:9.3rem;overflow-y:auto;overscroll-behavior:contain} .rw{display:flex;align-items:center;gap:.5rem;min-height:3.1rem} .rw .btn:not(.icon){padding:0 .8rem}`,
})
export class DamageBar {
  readonly lost = lost; readonly stateOf = stateOf; readonly toll = toll; readonly abName = abName; private readonly dice = inject(Dice); private readonly kept = signal<string[]>([]);
  readonly list = computed<Due[]>(() => this.dice.log().filter((r) => r.hits && !r.undone && Date.now() - Date.parse(r.at) < FRESH).reverse().flatMap((r) => r.hits!.map((h, i) => ({ key: `${r.id}:${i}`, roll: r.id, i, h })).filter((d) => owes(d.h) || ((d.h.took || d.h.skip) && this.kept().includes(d.key)))));
  /** Los que han acertado seguro: los que esperan una decisión no se aplican en bloque. */
  readonly sure = computed(() => this.list().filter((d) => owes(d.h) && d.h.hit && d.h.save?.ok !== null));
  /** Alto que ocupa, para que el resultado de los dados salga encima. */
  readonly lift = computed(() => { const n = Math.min(3, this.list().length); return n ? n * 3.1 + (this.sure().length > 1 ? 3.1 : 0) + 1.5 : 0; });
  pay(d: Due, skip = false) { this.keep([d]); this.dice.damage([d], skip ? { skip } : {}); }
  resist(d: Due, save: boolean) { this.keep([d]); this.dice.damage([d], { save }); }
  all() { const l = this.sure(); this.keep(l); this.dice.damage(l, {}); }
  undo(d: Due) { this.dice.damage([d], { undo: true }); }
  private keep(l: Due[]) { const k = l.map((d) => d.key); this.kept.update((x) => [...x, ...k]); setTimeout(() => this.kept.update((x) => x.filter((y) => !k.includes(y))), UNDO); }
}
