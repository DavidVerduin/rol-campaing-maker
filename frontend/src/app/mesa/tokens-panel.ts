import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Character } from '../sheet/model';
import { Icon } from '../ui/icon';
import { ImageField } from '../ui/library';
import { BAR_COLORS, freeSpot, Kind, KINDS, Token } from './model';
import { Mesa } from './store';
import { TokenEditor } from './token-editor';

@Component({
  selector: 'mesa-tokens', imports: [FormsModule, Icon, ImageField, TokenEditor], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (m.selected(); as t) { <mesa-token-editor [token]="t" (focus)="focus.emit(t)" (sheet)="sheet.emit($event)"/> } @else {
    @if (!adding()) { <button class="btn primary" (click)="adding.set(true)"><ui-icon name="plus"/>Añadir ficha</button> }
    @else { @if (ready().length) { <div class="add"><h3>Personajes y criaturas</h3><div class="pk">@for (c of ready(); track c.id) { <button type="button" class="tk" (click)="place(c)"><span class="im" [style.border-color]="K[c.kind].color">@if (c.portraitId) { <img [src]="'/api/media/' + c.portraitId" alt=""> } @else { {{ c.name[0] }} }</span><span class="grow ell">{{ c.name }}</span><ui-icon name="plus"/></button> }</div><h3>O una ficha suelta</h3></div> }
      <form class="add" (ngSubmit)="add()"><div class="seg" role="radiogroup" aria-label="Tipo de ficha">@for (k of kinds; track k) { <button type="button" role="radio" [attr.aria-checked]="kind() === k" (click)="kind.set(k)" [style.--c]="K[k].color">{{ K[k].label }}</button> }</div>
      <label class="field"><span>Nombre</span><input name="n" [(ngModel)]="name" maxlength="56" required [placeholder]="kind() === 'enemy' ? 'Goblin' : ''"></label>
      <div class="grid2"><label class="field"><span>Vida</span><input name="h" type="number" min="0" [(ngModel)]="hp" placeholder="sin contador"></label>@if (kind() !== 'pc') { <label class="field"><span>Cuántos</span><input name="c" type="number" min="1" max="20" [(ngModel)]="count"></label> }</div>
      <ui-image-field label="Imagen" [round]="true" icons="all" [max]="512" [value]="image()" (changed)="image.set($event)"/>
      @if (kind() !== 'pc') { <label class="check"><input name="x" type="checkbox" [(ngModel)]="hidden">Oculta para los jugadores</label> }
      <div class="row"><button class="btn primary grow" [disabled]="!name.trim()">Colocar</button><button type="button" class="btn ghost" (click)="adding.set(false)">Cancelar</button></div></form> }
    @for (k of kinds; track k) { @let l = of(k); @if (l.length) { <h3 class="muted">{{ K[k].label }}{{ k === 'pc' ? 'es' : k === 'enemy' ? 's' : '' }}</h3>
      @for (t of l; track t.id) { <button class="tk" (click)="m.selectedId.set(t.id)"><span class="im" [style.border-color]="K[k].color">@if (t.imageId) { <img [src]="'/api/media/' + t.imageId" alt=""> } @else { {{ t.name[0] }} }</span><span class="grow ell">{{ t.name }}</span>@if (t.hidden) { <ui-icon name="eyeoff"/> }@if (t.bars[0]; as b) { <span class="num small" [style.color]="b.value <= b.max / 4 ? 'var(--wine)' : 'var(--muted)'">{{ b.value }}/{{ b.max }}</span> }</button> } } }
    @if (!m.scene()?.tokens?.length && !adding()) { <p class="muted">Sin fichas todavía. Añade jugadores, PNJ y enemigos; luego arrástralas en el tablero.</p> } }`,
  styles: `:host{display:grid;gap:.6rem;align-content:start} .add{display:grid;gap:.8rem} .seg{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{min-height:44px;border:0;background:none;color:var(--paper);font:500 1rem var(--sans);cursor:pointer} .seg button[aria-checked=true]{background:var(--c);color:#0b1311;font-weight:700}
    .tk{display:flex;align-items:center;gap:.7rem;min-height:52px;border:0;border-radius:10px;padding:.2rem .5rem;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-width:0} .tk:hover{background:var(--felt-3)} .pk{display:grid;max-height:260px;overflow-y:auto} .im{width:40px;height:40px;border-radius:50%;border:2px solid;overflow:hidden;display:grid;place-items:center;font:700 1.1rem var(--serif);flex:none} .im img{width:100%;height:100%;object-fit:cover} h3{margin-top:.5rem;font-size:1rem}`,
})
export class TokensPanel {
  readonly m = inject(Mesa); readonly K = KINDS; readonly kinds: Kind[] = ['pc', 'enemy', 'npc']; readonly focus = output<Token>(); readonly sheet = output<string>();
  readonly adding = signal(false); readonly kind = signal<Kind>('enemy'); readonly image = signal<string | null>(null); name = ''; hp: number | null = null; count = 1; hidden = false;
  center: () => { x: number; y: number } = () => ({ x: 0, y: 0 });
  of(k: Kind) { return (this.m.scene()?.tokens ?? []).filter((t) => t.kind === k); }
  /** Un personaje jugador solo puede estar una vez en cada escenario; las criaturas, las que hagan falta. */
  readonly ready = computed(() => { const on = new Set(this.m.scene()?.tokens.filter((t) => t.linked).map((t) => t.characterId)); return this.m.characters().filter((c) => c.kind !== 'pc' || !on.has(c.id)); });
  async place(c: Character) {
    const s = this.m.scene()!, n = s.tokens.filter((t) => t.characterId === c.id).length, big = /\b(grande|enorme)\b/i.exec(c.summary.race)?.[1].toLowerCase(), size = big === 'enorme' ? 3 : big ? 2 : 1; 
    await this.m.write('POST', `/scenes/${s.id}/tokens`, { characterId: c.id, size, ...(c.kind !== 'pc' ? { name: n ? `${c.name} ${n + 1}` : c.name } : {}), ...freeSpot(s, this.center(), size) });
  }
  async add() {
    const s = this.m.scene()!, n = this.kind() === 'pc' ? 1 : Math.min(20, Math.max(1, this.count || 1)), bars = this.hp ? [{ label: 'Vida', value: this.hp, max: this.hp, color: BAR_COLORS[0], visible: this.kind() === 'pc' }] : [];
    for (let i = 0; i < n; i++) {
      const p = freeSpot(this.m.scene()!, this.center());
      if (!(await this.m.write('POST', `/scenes/${s.id}/tokens`, { kind: this.kind(), name: n > 1 ? `${this.name.trim()} ${i + 1}` : this.name.trim(), imageId: this.image(), bars, hidden: this.kind() !== 'pc' && this.hidden, ...p }))) return;
    }
    this.adding.set(false); this.name = ''; this.hp = null; this.count = 1; this.image.set(null);
  }
}
