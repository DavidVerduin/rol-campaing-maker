import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { lifeOf, part } from './gauges';
import { KINDS, Token } from './model';
import { Mesa } from './store';

/** Combate fácil: quién tiene el turno y a quién apunta, bajo la barra de turnos. No recoge toques: el mapa sigue debajo. */
@Component({
  selector: 'turn-duel', imports: [NgTemplateOutlet], changeDetection: ChangeDetectionStrategy.OnPush, host: { role: 'group', 'aria-label': 'Quién actúa' },
  template: `<div class="sd">@for (x of who(); track x.id) { <figure class="cd" animate.enter="in" animate.leave="out">@if (x.t) { <ng-container *ngTemplateOutlet="card; context: { $implicit: x.t }"/> } @else { <figcaption class="dm">Turno del DM</figcaption> }</figure> }</div>
    <div class="sd to">@for (t of aims().slice(0, 1); track t.id) { <figure class="cd" animate.enter="in" animate.leave="out"><ng-container *ngTemplateOutlet="card; context: { $implicit: t }"/>@if (aims().length > 1) { <p class="more" [attr.aria-label]="'También a ' + rest()">@for (o of aims().slice(1, 5); track o.id) { <img [style.border-color]="K[o.kind].color" [src]="'/api/media/' + (o.imageId ?? o.detailId)" alt=""> }@if (aims().length > 5) { <b>+{{ aims().length - 5 }}</b> }</p> }</figure> }</div>
    <ng-template #card let-t><img class="ph" [style.border-color]="color(t)" [src]="'/api/media/' + t.detailId" alt=""><figcaption><b class="ell">{{ t.name }}</b>@if (life(t); as b) { <span class="hp"><i [style.width.%]="part(b) * 100" [style.background]="b.color"></i></span><span class="num">{{ b.value }} / {{ b.max }}</span> }</figcaption></ng-template>`,
  styles: `:host{position:absolute;top:calc(100% + .6rem);left:0;right:0;display:flex;justify-content:space-between;gap:.5rem;pointer-events:none!important} .sd{display:grid;width:min(210px,20vw,30dvh);align-items:start} .cd{position:relative;grid-area:1/1;margin:0;min-width:0;display:grid;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:color-mix(in srgb,var(--felt-2) 95%,transparent);box-shadow:0 10px 30px #000a} .ph{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;object-position:50% 20%;border-bottom:3px solid} figcaption{display:grid;gap:.2rem;padding:.45rem .7rem .6rem;min-width:0;text-align:center} figcaption b{font:700 1.25rem var(--serif)} .dm{padding:2.6rem .8rem;font:700 1.25rem var(--serif);color:var(--muted)} .hp{height:10px;border-radius:9px;background:var(--felt);overflow:hidden} .hp i{display:block;height:100%;transition:width .3s}
    .more{position:absolute;right:.4rem;top:.4rem;display:grid;gap:.25rem;justify-items:center} .more img{width:38px;height:38px;border-radius:50%;border:2px solid;object-fit:cover;background:var(--felt)}
    .in{animation:in .35s cubic-bezier(.2,.7,.2,1)} .out{animation:out .28s ease-in forwards} @keyframes in{from{transform:translateX(70%);opacity:0}} @keyframes out{to{transform:translateX(-70%);opacity:0}}
    @media(max-width:999px){.sd{width:calc(50% - .25rem);max-width:260px} .cd{grid-template-columns:auto minmax(0,1fr);align-items:center;border-radius:12px} .ph{width:46px;height:52px;aspect-ratio:auto;border-bottom:0;border-right:3px solid} figcaption{padding:.2rem .5rem;gap:.1rem;text-align:left} figcaption b{font-size:1rem;line-height:1.2} .cd .dm{grid-column:1/-1;padding:.8rem .5rem;font-size:1rem;text-align:center} .hp{height:7px} figcaption .num{font-size:.85rem;line-height:1.1} .more{position:static;grid-column:1/-1;display:flex;margin:0;padding:0 .4rem .3rem} .more img{width:26px;height:26px}}
    @media(prefers-reduced-motion:reduce){.in,.out{animation:none}}`,
})
export class Duel {
  readonly m = inject(Mesa); readonly K = KINDS; readonly part = part; life(t: Token) { return lifeOf(t.bars); } color(t: Token) { return KINDS[t.kind].color; }
  private readonly on = computed(() => { const c = this.m.fight(); return c?.easy && !c.wait ? c : null; });
  private get(id: string | null) { return this.m.scene()?.tokens.find((t) => t.id === id); }
  /** Sin `current` es que le toca a alguien que este jugador no ve. */
  readonly who = computed(() => { const c = this.on(); return c ? [{ id: c.current ?? 'dm', t: this.get(c.current) }] : []; });
  readonly aims = computed(() => (this.on()?.aim ?? []).flatMap((id) => this.get(id) ?? []));
  readonly rest = computed(() => this.aims().slice(1).map((t) => t.name).join(', '));
  constructor() { effect(() => { for (const o of this.on()?.order ?? []) { const t = this.get(o.id); if (t) new Image().src = `/api/media/${t.detailId}`; } }); } // ya cargadas cuando les toque
}
