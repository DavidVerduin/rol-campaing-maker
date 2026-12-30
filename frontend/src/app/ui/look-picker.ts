import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BACKDROPS, tile } from '../core/backdrops';
import { Session } from '../core/session';
import { THEMES } from '../core/themes';
import { Toast } from '../core/toast';

/** Colores y fondo de quien ha entrado. Se guardan en su cuenta y solo los ve él. */
@Component({
  selector: 'ui-look-picker', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (s.user(); as u) {
    <h3>Colores</h3><div class="pals" role="radiogroup" aria-label="Paleta">@for (t of themes; track t.id) { <button type="button" class="pal" role="radio" [attr.aria-checked]="u.theme === t.id" (click)="paint({ theme: t.id })" [style.background-color]="t.vars['felt']" [style.background-image]="tile(u.backdrop, t.vars['felt-3'])" [style.color]="t.vars['paper']" [style.border-color]="u.theme === t.id ? t.vars['brass'] : t.vars['line']"><b>{{ t.name }}</b><span class="small" [style.color]="t.vars['muted']">{{ t.hint }}</span><span class="dots" aria-hidden="true">@for (k of ['brass', 'wine', 'leaf', 'sky', 'violet']; track k) { <i [style.background]="t.vars[k]"></i> }</span></button> }</div>
    <h3>Fondo</h3><div class="pals bk" role="radiogroup" aria-label="Fondo">@for (b of backdrops; track b.id) { <button type="button" class="pal" role="radio" [attr.aria-checked]="u.backdrop === b.id" (click)="paint({ backdrop: b.id })" [style.background-image]="tile(b.id, ink())"><b>{{ b.name }}</b></button> }</div> }`,
  styles: `:host{display:grid;gap:.8rem}
    .pals{display:grid;gap:.7rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr))} .pal{display:grid;gap:.25rem;align-content:start;padding:.8rem .9rem;border:2px solid;border-radius:12px;font:inherit;text-align:left;cursor:pointer} .pal b{font:700 1.15rem var(--serif)} .bk{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))} .bk .pal{min-height:96px;align-content:end;background-color:var(--felt);border-color:var(--line);color:var(--paper)} .bk .pal[aria-checked=true]{border-color:var(--brass)} .dots{display:flex;gap:.35rem;margin-top:.3rem} .dots i{width:18px;height:18px;border-radius:50%}`,
})
export class LookPicker {
  readonly s = inject(Session); private readonly toast = inject(Toast); readonly themes = THEMES; readonly backdrops = BACKDROPS; readonly tile = tile;
  readonly ink = computed(() => (THEMES.find((t) => t.id === this.s.user()?.theme) ?? THEMES[0]).vars['felt-3']);
  paint(p: { theme?: string; backdrop?: string }) { return this.toast.try(() => this.s.update(p)); }
}
