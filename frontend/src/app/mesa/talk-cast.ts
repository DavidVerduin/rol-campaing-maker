import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Character } from '../sheet/model';
import { Icon } from '../ui/icon';
import { ImageField } from '../ui/library';
import { Kind, KINDS } from './model';
import { Mesa } from './store';

/** Panel del DM en un diálogo: los personajes de la campaña que aún no están en la conversación. Soltar aquí a un participante lo saca. */
@Component({
  selector: 'talk-cast', imports: [FormsModule, Icon, ImageField], changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.over]': 'over()', '(dragover)': '$event.preventDefault(); over.set(true)', '(dragleave)': 'over.set(false)', '(drop)': 'drop($event)' },
  template: `<form (ngSubmit)="quick()"><h3>Añadir rápido</h3><div class="row"><input class="grow" name="n" [(ngModel)]="name" maxlength="60" placeholder="Nombre del PNJ" aria-label="Nombre del PNJ"><button class="btn primary" [disabled]="!name.trim() || full()"><ui-icon name="plus"/>Añadir</button></div>
      @if (name.trim()) { <ui-image-field label="Imagen (opcional)" [round]="true" icons="all" [max]="1600" [value]="image()" (changed)="image.set($event)"/> }</form>
    @if (full()) { <p class="small muted">La conversación está completa: 12 participantes.</p> }
    @if (free().length > 8 || q()) { <input type="search" placeholder="Buscar personaje" aria-label="Buscar personaje" [ngModel]="q()" (ngModelChange)="q.set($event)"> }
    @for (k of kinds; track k) { @let l = of(k); @if (l.length) { <h3 class="muted">{{ K[k].label }}{{ k === 'pc' ? 'es' : k === 'enemy' ? 's' : '' }}</h3>
      @for (c of l; track c.id) { <button type="button" class="tk" draggable="true" [disabled]="full()" (dragstart)="drag($event, c)" (click)="add(c.id)" [attr.aria-label]="'Añadir a ' + c.name"><span class="im" [style.border-color]="K[k].color">@if (c.portraitId) { <img [src]="'/api/media/' + c.portraitId" alt="" draggable="false"> } @else { {{ c.name[0] }} }</span><span class="grow ell">{{ c.name }}</span><ui-icon name="plus"/></button> } } }
    @if (!free().length) { <p class="muted">{{ m.characters().length ? 'Todos tus personajes están en la conversación.' : 'Aún no hay personajes en la campaña. Añade uno con su nombre.' }}</p> }`,
  styles: `:host{display:grid;gap:.6rem;align-content:start;min-height:100%;border-radius:12px} :host(.over){box-shadow:0 0 0 2px var(--brass)} form{display:grid;gap:.6rem} .row{flex-wrap:nowrap} .row input{min-width:0} .tk{display:flex;align-items:center;gap:.7rem;min-height:52px;border:0;border-radius:10px;padding:.2rem .5rem;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-width:0} .tk:hover{background:var(--felt-3)} .tk:disabled{opacity:.5;cursor:default}
    .im{width:40px;height:40px;border-radius:50%;border:2px solid;overflow:hidden;display:grid;place-items:center;font:700 1.1rem var(--serif);flex:none} .im img{width:100%;height:100%;object-fit:cover} h3{margin-top:.3rem;font-size:1rem}`,
})
export class TalkCast {
  readonly m = inject(Mesa); readonly K = KINDS; readonly kinds: Kind[] = ['npc', 'pc', 'enemy']; readonly over = signal(false); readonly q = signal(''); readonly image = signal<string | null>(null); name = '';
  readonly full = computed(() => (this.m.scene()?.tokens.length ?? 0) >= 12);
  readonly free = computed(() => { const on = new Set(this.m.scene()?.tokens.map((t) => t.characterId)); return this.m.characters().filter((c) => !on.has(c.id)); });
  of(k: Kind) { const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return this.free().filter((c) => c.kind === k && n(c.name).includes(n(this.q()))); }
  add(characterId: string) { return this.m.write('POST', `/scenes/${this.m.scene()!.id}/tokens`, { characterId }); }
  /** Crea el PNJ en la campaña y lo mete en la conversación: al sacarlo, sigue en la lista. */
  async quick() { const name = this.name.trim(); if (!name || this.full()) return; const c = await this.m.write<Character>('POST', `/campaigns/${this.m.campaign().id}/characters`, { kind: 'npc', name, portraitId: this.image() }); if (c) { this.name = ''; this.image.set(null); await this.add(c.id); } }
  drag(e: DragEvent, c: Character) { e.dataTransfer!.setData('text/plain', `rol:char:${c.id}`); e.dataTransfer!.effectAllowed = 'move'; }
  drop(e: DragEvent) { e.preventDefault(); this.over.set(false); const id = /^rol:token:(.+)$/.exec(e.dataTransfer?.getData('text/plain') ?? '')?.[1]; if (id) this.m.write('DELETE', `/tokens/${id}`); }
}
