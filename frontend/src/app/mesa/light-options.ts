import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Mesa } from './store';

/** Qué ven los jugadores: todo, lo que ve su personaje, o además a oscuras. */
@Component({
  selector: 'light-options', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h3>Qué ven los jugadores</h3><div class="seg" role="radiogroup" aria-label="Qué ven los jugadores">@for (o of options; track o.id) { <button role="radio" [attr.aria-checked]="now() === o.id" (click)="set(o.id)">{{ o.name }}</button> }</div><p class="small muted">{{ help() }}</p>`,
  styles: `:host{display:grid;gap:.5rem} .seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{flex:1;min-height:44px;padding:0 .3rem;border:0;background:none;color:var(--muted);font:500 .95rem var(--sans);cursor:pointer} .seg button[aria-checked=true]{background:var(--felt-3);color:var(--brass)}`,
})
export class LightOptions {
  readonly m = inject(Mesa);
  readonly options = [{ id: 'todo', name: 'Todo', help: 'El mapa entero y todas las fichas visibles.' }, { id: 'dia', name: 'Su vista', help: 'Los muros y las puertas cerradas tapan lo que hay detrás.' }, { id: 'noche', name: 'A oscuras', help: 'Además hace falta luz: antorchas, hogueras o ver en la oscuridad.' }];
  readonly now = computed(() => { const l = this.m.scene()?.light; return !l?.on ? 'todo' : l.dark ? 'noche' : 'dia'; }); readonly help = computed(() => this.options.find((o) => o.id === this.now())!.help);
  set(id: string) { const light = { on: id !== 'todo', dark: id === 'noche' }; this.m.scene.update((s) => s && { ...s, light }); this.m.patchScene({ light }); }
}
