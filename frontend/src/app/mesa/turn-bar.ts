import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Dice } from '../dice/store';
import { initRoll } from '../sheet/model';
import { Icon } from '../ui/icon';
import { Duel } from './duel';
import { KINDS, Token } from './model';
import { Mesa } from './store';

const OPS = [{ id: 'undo', label: 'Deshacer', icon: 'undo' }, { id: 'redo', label: 'Rehacer', icon: 'redo' }, { id: 'again', label: 'Relanzar', icon: 'dice' }] as const;

/** Orden de iniciativa. Todos ven a quién le toca; el DM además pasa turno, deshace, rehace y vuelve a tirar. */
@Component({
  selector: 'turn-bar', imports: [Icon, Duel], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (m.fight(); as c) { <div class="bar" [class.big]="c.easy" role="group" aria-label="Turnos" [class.me]="mine()">
      <span class="rd"><small>Ronda</small><b class="num">{{ c.round }}</b></span>
      <ol #list>@for (o of rows(); track o.t.id) { <li><button (click)="picked.emit(o.t)" [class.cur]="o.t.id === c.current" [attr.aria-current]="o.t.id === c.current ? 'true' : null" [attr.aria-label]="o.t.name + ', iniciativa ' + (o.init ?? 'sin tirar')" [title]="o.t.name"><span class="im" [style.border-color]="K[o.t.kind].color" [class.hid]="o.t.hidden">@if (o.t.imageId) { <img [src]="'/api/media/' + o.t.imageId" alt=""> } @else { {{ o.t.name[0] }} }</span><small class="num">{{ o.init ?? '…' }}</small>@if (c.easy) { <span class="nm ell">{{ o.t.name }}</span> }</button></li> }</ol>
      @if (m.isDM()) { @if (c.wait) { <button class="btn primary" (click)="m.combat('PATCH', { roll: true })"><ui-icon name="dice"/>Tirar iniciativa</button> } @else { <button class="btn icon" (click)="m.combat('PATCH', { next: -1 })" aria-label="Turno anterior"><ui-icon name="back"/></button><button class="btn primary" (click)="c.easy ? m.endTurn() : m.combat('PATCH', { next: 1 })">{{ c.easy ? 'Fin del turno' : 'Siguiente' }}</button> }<button class="btn ghost icon" (click)="end()" aria-label="Terminar combate" title="Terminar combate"><ui-icon name="close"/></button> }</div>
      @if (m.isDM() && !m.hold() && m.scene()?.history; as h) { <div class="hs" role="group" aria-label="Historial del combate">@for (o of ops; track o.id) { @if (h[o.id]; as what) { <button class="btn" (click)="m.send({ t: 'history', op: o.id })" [attr.aria-label]="o.label + ': ' + what" [title]="o.label + ': ' + what"><ui-icon [name]="o.icon"/><span><b>{{ o.label }}</b><small>{{ what }}</small></span></button> } }</div> }
      @if (!m.isDM()) { @if (pending(); as p) { <button class="btn primary say" (click)="roll(p)"><ui-icon name="dice"/>Tirar iniciativa</button> } @else if (!c.easy || c.wait || mine()) { <p class="say" role="status" [class.me]="mine()">{{ c.wait ? 'Esperando la iniciativa' : mine() ? '¡Te toca!' : cur() ? 'Turno de ' + cur()!.name : 'Turno del DM' }}</p> } } @if (c.easy) { <turn-duel/> } }`,
  styles: `:host{position:absolute;z-index:5;left:.7rem;right:4rem;top:.7rem;display:grid;grid-template-columns:minmax(0,1fr);gap:.4rem;justify-items:center;pointer-events:none} :host>*{pointer-events:auto} .bar{display:flex;align-items:center;gap:.4rem;max-width:100%;padding:.3rem .5rem;border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--felt-2) 95%,transparent);box-shadow:0 8px 24px #0009} .bar.me{border-color:var(--brass)} .rd{display:grid;justify-items:center;line-height:1.1;padding:0 .2rem} .rd small{font-size:.75rem;color:var(--muted)} .rd b{font:700 1.3rem var(--serif)}
    ol{position:relative;display:flex;gap:.15rem;margin:0;padding:0;list-style:none;overflow-x:auto;scrollbar-width:none;min-width:0} li button{display:grid;justify-items:center;gap:.1rem;padding:.25rem .3rem;border:0;border-radius:10px;background:none;color:var(--paper);font:inherit;cursor:pointer} li small{font-size:.85rem;line-height:1} .im{width:38px;height:38px;border-radius:50%;border:2px solid;display:grid;place-items:center;overflow:hidden;font:700 1.1rem var(--serif)} .im img{width:100%;height:100%;object-fit:cover} .im.hid{opacity:.5;border-style:dashed} .cur{background:var(--brass)!important;color:var(--brass-ink)!important;font-weight:700} .cur .im{color:var(--paper);background:var(--felt)}
    .big{gap:.6rem;padding:.5rem .7rem} .big .im{width:62px;height:62px;border-width:3px;font-size:1.6rem} .big li small{font:700 1.3rem/1.1 var(--serif)} .nm{max-width:86px;font-size:.95rem;line-height:1.2} .big .rd b{font-size:1.9rem}
    .hs{display:flex;justify-content:center;gap:.35rem;max-width:100%} .hs:empty{display:none} .hs .btn{flex:0 1 auto;min-width:0;max-width:230px;gap:.45rem;padding:.2rem .7rem;text-align:left;box-shadow:0 6px 18px #0008} .hs span{display:grid;min-width:0;line-height:1.2} .hs small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:400;color:var(--muted)}
    .btn.say{box-shadow:0 6px 18px #000a} p.say{padding:.25rem .9rem;border-radius:99px;background:color-mix(in srgb,var(--felt-2) 90%,transparent);border:1px solid var(--line)} p.say.me{background:var(--brass);border-color:var(--brass);color:var(--brass-ink);font:700 1.25rem var(--serif)} :host-context(mesa-dm){left:4.4rem;right:.7rem} @media(max-width:999px){:host-context(mesa-dm){left:.6rem;right:.6rem;top:4rem}} @media(max-width:600px){.bar>.btn.primary{padding:0 .6rem} .bar{gap:.2rem;padding:.25rem .35rem} .hs .btn{padding:.2rem .5rem;gap:.35rem} .big{padding:.35rem .5rem} .big .im{width:52px;height:52px} .nm{max-width:66px} :host-context(mesa-dm) .big{flex-wrap:wrap;justify-content:center} :host-context(mesa-dm) .big ol{order:-1;flex-basis:100%;justify-content:safe center}}`,
})
export class TurnBar {
  readonly m = inject(Mesa); private readonly dice = inject(Dice); readonly K = KINDS; readonly ops = OPS; readonly picked = output<Token>(); private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  readonly rows = computed(() => { const s = this.m.scene(), by = new Map(s?.tokens.map((t) => [t.id, t])); return (this.m.fight()?.order ?? []).flatMap((o) => { const t = by.get(o.id); return t ? [{ t, init: o.init }] : []; }); });
  readonly cur = computed(() => this.rows().find((o) => o.t.id === this.m.fight()?.current)?.t ?? null);
  private own(t: Token) { return !this.m.isDM() && this.m.mine().some((c) => c.id === t.characterId); }
  readonly mine = computed(() => { const t = this.cur(); return !!t && this.own(t) && !this.pending(); });
  readonly pending = computed(() => (this.m.fight()?.wait ? undefined : this.rows().find((o) => o.init === null && this.own(o.t)))?.t ?? null);
  private readonly was = new Map<string, number>();
  constructor() {
    // En el combate fácil, al cambiar el orden cada uno se desliza desde donde estaba.
    afterRenderEffect(() => {
      const ids = this.rows().map((o) => o.t.id), l = this.list()?.nativeElement, calm = !this.m.fight()?.easy || matchMedia('(prefers-reduced-motion:reduce)').matches; if (!l) return this.was.clear();
      ([...l.children] as HTMLElement[]).forEach((e, i) => { const x = e.offsetLeft, o = this.was.get(ids[i]); this.was.set(ids[i], x); if (!calm && o !== undefined && o !== x) e.animate([{ transform: `translateX(${o - x}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,.7,.2,1)' }); });
    });
    let was = false; effect(() => { const n = this.mine(); if (n && !was && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(200); } catch { /* sin vibración */ } was = n; });
    effect(() => { if (this.cur()) setTimeout(() => { const l = this.list()?.nativeElement, c = l?.querySelector<HTMLElement>('.cur'); if (l && c) l.scrollTo({ left: c.offsetLeft - l.clientWidth / 2 + c.clientWidth / 2, behavior: 'smooth' }); }); });
  }
  roll(t: Token) { const c = this.m.mine().find((x) => x.id === t.characterId); if (c?.sheet) this.dice.roll({ ...initRoll(c.sheet), mode: '' }, c.id); }
  end() { if (confirm('¿Terminar el combate? Se borra el orden de turnos.')) this.m.combat('DELETE'); }
}
