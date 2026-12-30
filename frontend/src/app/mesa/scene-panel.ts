import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ImageField } from '../ui/library';
import { Grid } from './model';
import { Mesa } from './store';

/** Medidas naturales de una imagen ya subida, para que el escenario tenga su misma proporción. */
export const imageSize = (id: string) => new Promise<{ width: number; height: number }>((ok, ko) => { const i = new Image(); i.onload = () => ok({ width: i.naturalWidth, height: i.naturalHeight }); i.onerror = () => ko(new Error('No se pudo leer la imagen')); i.src = `/api/media/${id}`; });
/** Escala imágenes pequeñas para que 70 px por casilla siga teniendo sentido. */
export async function mapDims(id: string) { const s = await imageSize(id), k = Math.max(1, 1400 / Math.max(s.width, s.height)); return { width: Math.max(200, Math.round(s.width * k)), height: Math.max(200, Math.round(s.height * k)) }; }

@Component({
  selector: 'mesa-scene', imports: [ImageField], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (m.scene(); as s) { @let g = s.grid;
    <label class="field"><span>Nombre del escenario</span><input [value]="s.name" maxlength="80" (change)="m.patchScene({ name: $any($event.target).value })"></label>
    <ui-image-field [label]="s.kind === 'talk' ? 'Fondo' : 'Mapa'" [value]="s.mapId" (changed)="map($event)"/>
    @if (s.kind === 'map') {
    <h3>Cuadrícula</h3>
    <div class="seg" role="radiogroup" aria-label="Tipo de cuadrícula">@for (t of types; track t.id) { <button role="radio" [attr.aria-checked]="g.type === t.id" (click)="grid({ type: t.id })"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path [attr.d]="t.d"/></svg>{{ t.label }}</button> }</div>
    @if (g.type !== 'none') {
      <label class="field"><span>Tamaño de casilla: {{ g.size }} px · {{ across(s.width, g.size) }} a lo ancho</span><input type="range" min="20" max="200" step="1" [value]="g.size" (input)="grid({ size: +$any($event.target).value }, false)" (change)="grid({ size: +$any($event.target).value })"></label>
      <label class="field"><span>Mover en horizontal: {{ g.ox }} px</span><input type="range" min="-100" max="100" [value]="g.ox" (input)="grid({ ox: +$any($event.target).value }, false)" (change)="grid({ ox: +$any($event.target).value })"></label>
      <label class="field"><span>Mover en vertical: {{ g.oy }} px</span><input type="range" min="-100" max="100" [value]="g.oy" (input)="grid({ oy: +$any($event.target).value }, false)" (change)="grid({ oy: +$any($event.target).value })"></label>
      <div class="grid2"><label class="field"><span>Color</span><input type="color" [value]="g.color" (change)="grid({ color: $any($event.target).value })"></label><label class="field"><span>Metros por casilla</span><input type="number" min="0.1" step="0.5" [value]="g.unit" (change)="grid({ unit: +$any($event.target).value })"></label></div>
      <label class="field"><span>Visibilidad de las líneas</span><input type="range" min="0" max="1" step="0.05" [value]="g.opacity" (input)="grid({ opacity: +$any($event.target).value }, false)" (change)="grid({ opacity: +$any($event.target).value })"></label>
      <label class="check"><input type="checkbox" [checked]="g.snap" (change)="grid({ snap: $any($event.target).checked })">Ajustar las fichas a las casillas</label> } } }`,
  styles: `:host{display:grid;gap:.9rem;align-content:start} .seg{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{display:grid;justify-items:center;gap:.1rem;padding:.5rem 0;border:0;background:none;color:var(--muted);font:500 .92rem var(--sans);cursor:pointer} .seg svg{width:26px} .seg button[aria-checked=true]{background:var(--felt-3);color:var(--brass)}`,
})
export class ScenePanel {
  readonly m = inject(Mesa);
  readonly types: { id: Grid['type']; label: string; d: string }[] = [{ id: 'square', label: 'Cuadrados', d: 'M3 3h18v18H3zM12 3v18M3 12h18' }, { id: 'hex', label: 'Hexágonos', d: 'M12 2l8.5 5v10L12 22l-8.5-5V7z' }, { id: 'none', label: 'Sin líneas', d: 'M4 4l16 16' }];
  across(w: number, s: number) { return Math.round(w / s); }
  grid(b: Partial<Grid>, save = true) { const s = this.m.scene()!; const grid = { ...s.grid, ...b }; this.m.scene.set({ ...s, grid }); if (save) this.m.patchScene({ grid }); }
  async map(mapId: string | null) { this.m.patchScene({ mapId, ...(mapId && this.m.scene()!.kind === 'map' ? await mapDims(mapId) : {}) }); }
}
