import { ChangeDetectionStrategy, Component, effect, ElementRef, input, viewChild } from '@angular/core';
import { Design, StyleId } from './design';
import { drawDesign, swatch, thumb } from './design-draw';

/** Miniatura de un mapa dibujado, de un objeto o de un terreno. */
@Component({
  selector: 'map-canvas', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #c aria-hidden="true"></canvas>`,
  styles: `:host{display:block;min-width:0;min-height:0} canvas{display:block;width:100%;height:100%;object-fit:cover}`,
})
export class MapCanvas {
  readonly design = input<Design | null>(null); readonly object = input(''); readonly terrain = input(''); readonly look = input<StyleId>('clasico');
  private readonly c = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  constructor() {
    effect(() => {
      const cv = this.c().nativeElement, d = this.design();
      if (!d) cv.width = cv.height = 88;
      if (d) drawDesign(cv, d, { over: false, dm: false, u: Math.max(6, Math.round(640 / d.cols)) }); else if (this.object()) thumb(cv, this.object(), this.look()); else if (this.terrain()) swatch(cv, this.terrain(), this.look());
    });
  }
}
