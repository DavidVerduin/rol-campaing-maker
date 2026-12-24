import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon } from '../ui/icon';
import { Mesa } from '../mesa/store';
import { diceColor, Roll } from './model';
import { RollLine } from './roll-line';
import { Shake } from './shake';
import { Dice, SIDES } from './store';

const SHAPES: Record<number, string> = { 4: '20,5 37,34 3,34', 6: '6,6 34,6 34,34 6,34', 8: '20,2 36,20 20,38 4,20', 10: '20,2 37,17 37,24 20,38 3,24 3,17', 12: '20,2 37,14 31,35 9,35 3,14', 20: '20,2 36,11 36,29 20,38 4,29 4,11', 100: '20,2 37,17 37,24 20,38 3,24 3,17' };

@Component({
  selector: 'dice-tray', imports: [Icon, RollLine], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="ds">@for (d of sides; track d) { <button (click)="add(d)" [class.on]="pool()[d]" [attr.aria-label]="'Añadir d' + d"><svg viewBox="0 0 40 40" aria-hidden="true"><polygon [attr.points]="shape[d]"/></svg><b>{{ d }}</b>@if (pool()[d]; as n) { <i class="num">{{ n }}</i> }</button> }</div>
    <div class="row opt"><div class="mod"><button class="btn icon" (click)="mod.set(mod() - 1)" aria-label="Restar al modificador"><ui-icon name="minus"/></button><b class="num" aria-label="Modificador">{{ mod() < 0 ? '−' + -mod() : '+' + mod() }}</b><button class="btn icon" (click)="mod.set(mod() + 1)" aria-label="Sumar al modificador"><ui-icon name="plus"/></button></div>
      @if (!any() || pool()[20]) { <button class="btn grow" [class.on]="mode() === 'adv'" [attr.aria-pressed]="mode() === 'adv'" (click)="flip('adv')">Ventaja</button><button class="btn grow" [class.on]="mode() === 'dis'" [attr.aria-pressed]="mode() === 'dis'" (click)="flip('dis')">Desventaja</button> }</div>
    <div class="row"><button class="btn primary go grow" data-tour="tirar" (click)="dice.rollCup()"><ui-icon name="dice"/>Tirar {{ expr() }}</button>@if (any() || mod()) { <button class="btn icon" (click)="dice.clearCup()" aria-label="Vaciar"><ui-icon name="close"/></button> }<button class="btn icon" (click)="dice.mute()" [attr.aria-pressed]="dice.muted()" [attr.aria-label]="dice.muted() ? 'Activar el sonido de los dados' : 'Silenciar los dados'" [title]="dice.muted() ? 'Dados en silencio' : 'Dados con sonido'"><ui-icon [name]="dice.muted() ? 'mute' : 'sound'"/></button></div>
    @switch (shake.state()) {
      @case ('ask') { <button class="btn" (click)="shake.ask()"><ui-icon name="shake"/>Tirar sacudiendo el móvil</button>@if (shake.denied()) { <p class="small muted">El móvil no ha dado permiso para usar el sensor. Cierra la pestaña y vuelve a entrar para que pregunte otra vez.</p> } }
      @case ('https') { <details><summary><ui-icon name="shake"/>Tirar sacudiendo el móvil</summary>@if (shake.secureUrl(); as u) { <p class="small muted">El móvil solo deja usar el sensor en una conexión segura. La primera vez avisará de que no conoce el certificado: es el de este servidor, elige continuar.</p><a class="btn" [href]="u">Entrar con conexión segura</a> } @else { <p class="small muted">Hace falta entrar por HTTPS. Pídeselo a quien administra el servidor.</p> }</details> }
      @case ('none') {} @default { <label class="check"><input type="checkbox" [checked]="shake.wanted()" (change)="shake.set($any($event.target).checked)"><ui-icon name="shake"/>Sacude el móvil para tirar</label> } }
    @if (m.isDM()) { <label class="check"><input type="checkbox" [checked]="dice.secret()" (change)="dice.setSecret($any($event.target).checked)">Tirar en secreto (solo lo ves tú)</label> }
    <h3 class="muted">Últimas tiradas</h3>
    <ol>@for (r of dice.log(); track r.id) { <li><i class="who" [style.background]="tint(r)"></i><div class="grow"><b class="ell">{{ r.name }}@if (r.label) { <span> · {{ r.label }}</span> }</b><roll-line [r]="r"/></div>@if (r.secret) { <ui-icon name="eyeoff" title="Secreta"/> }<b class="t num" [class.max]="r.nat === 'max'" [class.min]="r.nat === 'min'">{{ r.total }}</b></li> } @empty { <li class="muted">Todavía nadie ha tirado.</li> }</ol>`,
  styles: `:host{display:grid;gap:.8rem;align-content:start} .ds{display:grid;grid-template-columns:repeat(7,1fr);gap:.3rem} .ds button{position:relative;display:grid;place-items:center;aspect-ratio:1;min-width:0;max-height:72px;width:100%;padding:0;background:none;border:0;color:var(--paper);cursor:pointer} .ds svg{grid-area:1/1;width:100%;height:100%;max-width:64px} polygon{fill:var(--felt-3);stroke:var(--muted);stroke-width:1.6;stroke-linejoin:round} .ds button:hover polygon{stroke:var(--brass)} .on polygon{fill:color-mix(in srgb,var(--brass) 35%,var(--felt));stroke:var(--brass)} .ds b{grid-area:1/1;font:700 1.05rem var(--serif)} .ds i{position:absolute;right:0;top:-4px;min-width:22px;height:22px;border-radius:11px;background:var(--brass);color:var(--brass-ink);font:700 .85rem/22px var(--sans);text-align:center}
    .mod{display:flex;align-items:center} .mod b{min-width:2.4em;text-align:center;font-size:1.15rem} .opt{flex-wrap:nowrap;gap:.4rem} .opt .btn.grow{padding:0 .4rem;flex:1} .go{min-height:54px;font-size:1.15rem} h3{margin-top:.3rem} summary{display:flex;align-items:center;gap:.5rem;min-height:44px;cursor:pointer} details p{margin-bottom:.6rem} ol{list-style:none;margin:0;padding:0} li{display:flex;align-items:center;gap:.6rem;padding:.4rem 0;border-bottom:1px solid var(--line)} li b{display:block} li b span{font-weight:400;color:var(--muted)} .who{width:10px;height:10px;border-radius:3px;flex:none} .t{font:700 1.6rem var(--serif)} .max{color:var(--leaf)} .min{color:var(--wine)}`,
})
export class DiceTray {
  readonly dice = inject(Dice); readonly m = inject(Mesa); readonly shake = inject(Shake); readonly sides = SIDES; readonly shape = SHAPES;
  readonly pool = this.dice.pool; readonly mod = this.dice.mod; readonly mode = this.dice.mode; readonly any = this.dice.any; readonly expr = this.dice.expr;
  add(d: number) { if (Object.values(this.pool()).reduce((a, b) => a + b, 0) < 20) this.pool.update((p) => ({ ...p, [d]: (p[d] ?? 0) + 1 })); }
  flip(m: 'adv' | 'dis') { this.mode.update((x) => (x === m ? '' : m)); }
  tint(r: Roll) { const c = diceColor(r); return `hsl(${c.hue} ${c.sat}% 55%)`; }
}
