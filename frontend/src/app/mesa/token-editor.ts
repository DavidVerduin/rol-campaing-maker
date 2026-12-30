import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../ui/icon';
import { ImageField } from '../ui/library';
import { Portrait } from '../ui/portrait';
import { Bar, BAR_COLORS, CONDITIONS, KINDS, Token } from './model';
import { Mesa } from './store';

/** Edición de la ficha seleccionada. Lo más usado en combate (contadores y estados) va primero. */
@Component({
  selector: 'mesa-token-editor', imports: [FormsModule, Icon, ImageField, Portrait], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let t = token();
    <div class="row between"><ui-portrait [style.border-color]="K[t.kind].color" [name]="t.name" [image]="t.imageId" [detail]="t.detailId"/><h2 class="ell grow">{{ t.name }}</h2><button class="btn ghost icon" (click)="focus.emit()" aria-label="Centrar en el mapa" title="Centrar en el mapa"><ui-icon name="target"/></button><button class="btn ghost icon" (click)="m.selectedId.set(null)" aria-label="Cerrar ficha"><ui-icon name="close"/></button></div>
    @for (b of t.bars; track $index) { <div class="bar"><i [style.background]="b.color" [style.width.%]="b.max ? b.value / b.max * 100 : 0"></i><span class="ell">{{ b.label }}</span><b class="num">{{ b.value }} / {{ b.max }}</b></div>
      <form class="q" (ngSubmit)="apply($index, amt.value); amt.value = ''"><button type="button" class="btn" (click)="apply($index, '-' + (amt.value || 1)); amt.value = ''" [attr.aria-label]="'Restar a ' + b.label"><ui-icon name="minus"/></button><input #amt inputmode="numeric" placeholder="cantidad" [attr.aria-label]="'Cantidad para ' + b.label"><button type="button" class="btn" (click)="apply($index, '+' + (amt.value || 1)); amt.value = ''" [attr.aria-label]="'Sumar a ' + b.label"><ui-icon name="plus"/></button></form> }
    <div class="row"><button class="btn grow" [class.on]="t.hidden" (click)="set({ hidden: !t.hidden })"><ui-icon [name]="t.hidden ? 'eyeoff' : 'eye'"/>{{ t.hidden ? 'Oculta' : 'Visible' }}</button>@if (!t.linked) { <button class="btn icon" (click)="copy()" aria-label="Duplicar ficha" title="Duplicar"><ui-icon name="copy"/></button> }<button class="btn icon danger" (click)="remove()" aria-label="Borrar ficha" title="Borrar"><ui-icon name="trash"/></button></div>
    @if (m.scene()?.combat) { <div class="row">@if (turn(); as o) { @if (!m.fight()?.wait) { <label class="grow row"><span class="muted">Iniciativa</span><input class="ini" type="number" [value]="o.init" (change)="m.combat('PATCH', { set: { id: t.id, init: +$any($event.target).value } })"></label> }<button class="btn ghost" (click)="m.combat('PATCH', { remove: t.id })">Sacar del combate</button> } @else { <button class="btn grow" (click)="m.combat('PATCH', { add: t.id })"><ui-icon name="swords"/>Añadir al combate</button> }</div> }
    <details><summary>Estados @if (t.conditions.length) { <span class="badge">{{ t.conditions.length }}</span> }</summary><div class="chips">@for (c of conditions; track c) { <button class="chip" [class.on]="t.conditions.includes(c)" [attr.aria-pressed]="t.conditions.includes(c)" (click)="cond(c)">{{ c }}</button> }</div></details>
    @if (t.characterId) { <button class="btn" (click)="sheet.emit(t.characterId)"><ui-icon name="sheet"/>Ver hoja</button> }
    <details [open]="!t.bars.length"><summary>Editar ficha</summary><div class="ed">
      @if (t.linked) { <p class="small muted">El nombre, la imagen y los contadores salen de la hoja del personaje.</p> } @else { <label class="field"><span>Nombre</span><input [value]="t.name" maxlength="60" (change)="set({ name: $any($event.target).value })"></label> }
      <div class="grid2">@if (!t.linked) { <label class="field"><span>Tipo</span><select [value]="t.kind" (change)="set({ kind: $any($event.target).value })"><option value="pc">Jugador</option><option value="npc">PNJ</option><option value="enemy">Enemigo</option></select></label> }
        <label class="field"><span>Tamaño (casillas)</span><select [value]="t.size" (change)="set({ size: +$any($event.target).value })"><option [value]="0.5">Diminuto (½)</option><option [value]="1">Mediano (1)</option><option [value]="2">Grande (2)</option><option [value]="3">Enorme (3)</option><option [value]="4">Gigantesco (4)</option></select></label>
        <label class="field"><span>Luz que lleva</span><select (change)="set({ light: +$any($event.target).value })">@for (l of lights; track l.v) { <option [value]="l.v" [selected]="l.v === t.light">{{ l.n }}</option> }</select></label></div>
      @if (!t.linked) { <ui-image-field label="Imagen" [round]="true" icons="all" [max]="512" [value]="t.imageId" (changed)="set({ imageId: $event })"/>
      <ui-image-field label="Imagen de detalle (se ve en grande)" [detail]="true" icons="all" [max]="1600" [value]="t.detailId" [removable]="!!t.detailSet" (changed)="set({ detailId: $any($event) })"/>
      <h3>Contadores</h3>
      @for (b of t.bars; track $index) { <div class="be"><input class="nm" [value]="b.label" maxlength="20" (change)="bar($index, { label: $any($event.target).value })" aria-label="Nombre del contador"><input type="number" [value]="b.max" (change)="bar($index, { max: +$any($event.target).value })" [attr.aria-label]="'Máximo de ' + b.label"><input type="color" [value]="b.color" (change)="bar($index, { color: $any($event.target).value })" [attr.aria-label]="'Color de ' + b.label">
        <button class="btn icon" [class.on]="b.visible" (click)="bar($index, { visible: !b.visible })" [attr.aria-label]="b.visible ? 'Los jugadores lo ven' : 'Solo lo ves tú'" [title]="b.visible ? 'Los jugadores lo ven' : 'Solo lo ves tú'"><ui-icon [name]="b.visible ? 'eye' : 'eyeoff'"/></button><button class="btn icon danger" (click)="delBar($index)" [attr.aria-label]="'Quitar ' + b.label"><ui-icon name="trash"/></button></div> }
      @if (t.bars.length < 5) { <button class="btn" (click)="addBar()"><ui-icon name="plus"/>Añadir contador</button> } }
    </div></details>`,
  styles: `:host{display:grid;gap:.8rem} .ini{width:84px} .bar{position:relative;height:34px;border-radius:9px;background:var(--felt);overflow:hidden;display:flex;justify-content:space-between;align-items:center;padding:0 .7rem;gap:.5rem} .bar i{position:absolute;inset:0 auto 0 0;opacity:.75;max-width:100%;transition:width .25s} .bar span,.bar b{position:relative;text-shadow:0 1px 3px #000}
    .q{display:grid;grid-template-columns:52px 1fr 52px;gap:.4rem;margin-top:-.4rem} .q .btn{padding:0} .q input{text-align:center} summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700;color:var(--muted)} summary::before{content:'›';margin-right:.5rem;font-size:1.3rem} details[open]>summary::before{transform:rotate(90deg)}
    .chips{display:flex;flex-wrap:wrap;gap:.4rem} .chip{min-height:38px;padding:0 .75rem;border-radius:99px;border:1px solid var(--line);background:none;color:var(--paper);font:500 .95rem var(--sans);cursor:pointer} .chip.on{background:#5b3f91;border-color:#9874d6} .ed{display:grid;gap:.9rem}
    .be{display:grid;grid-template-columns:1fr 74px 44px 44px 44px;gap:.3rem} .be input{padding-inline:.4rem}`,
})
export class TokenEditor {
  readonly token = input.required<Token>(); readonly sheet = output<string>(); readonly focus = output(); readonly m = inject(Mesa); readonly conditions = CONDITIONS; readonly K = KINDS;
  readonly lights = [{ v: 0, n: 'Ninguna' }, { v: 2, n: 'Vela (3 m)' }, { v: 8, n: 'Antorcha (12 m)' }, { v: 12, n: 'Farol (18 m)' }];
  turn() { return this.m.fight()?.order.find((o) => o.id === this.token().id); }
  set(b: Partial<Token>) { return this.m.patchToken(this.token().id, b); }
  apply(i: number, raw: string) {
    const v = raw.replace(/\s/g, ''); if (!/^[+-]?\d{1,5}$/.test(v)) return;
    const b = this.token().bars[i], n = /^[+-]/.test(v) ? b.value + Number(v) : Number(v);
    this.bar(i, { value: Math.max(0, b.max ? Math.min(n, b.max) : n) });
  }
  bar(i: number, p: Partial<Bar>) { this.set({ bars: this.token().bars.map((b, j) => (j === i ? { ...b, ...p, ...(p.max !== undefined ? { value: Math.min(b.value === b.max ? p.max : b.value, p.max) } : {}) } : b)) }); }
  addBar() { const l = this.token().bars, names = ['Vida', 'Maná']; this.set({ bars: [...l, { label: names.find((n) => !l.some((b) => b.label === n)) ?? `Contador ${l.length + 1}`, value: 10, max: 10, color: BAR_COLORS[l.length % 5], visible: this.token().kind === 'pc' }] }); }
  delBar(i: number) { this.set({ bars: this.token().bars.filter((_, j) => j !== i) }); }
  cond(c: string) { const l = this.token().conditions; this.set({ conditions: l.includes(c) ? l.filter((x) => x !== c) : [...l, c] }); }
  async copy() {
    const t = this.token(), g = this.m.scene()!.grid.size, base = t.name.replace(/ \d+$/, ''), n = this.m.scene()!.tokens.filter((x) => x.name.replace(/ \d+$/, '') === base).length + 1;
    const r = await this.m.write<Token>('POST', `/scenes/${t.sceneId}/tokens`, { ...t, detailId: t.detailSet ? t.detailId : undefined, name: `${base} ${n}`, x: t.x + g * t.size, bars: t.bars.map((b) => ({ ...b, value: b.max })) }); if (r) this.m.selectedId.set(r.id);
  }
  async remove() { const t = this.token(); if (confirm(`¿Quitar a ${t.name} del escenario?`)) { this.m.selectedId.set(null); await this.m.write('DELETE', `/tokens/${t.id}`); } }
}
