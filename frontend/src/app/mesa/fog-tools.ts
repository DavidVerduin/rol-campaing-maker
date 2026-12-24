import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { Icon } from '../ui/icon';
import { FogOp } from './model';
import { Mesa } from './store';

export interface FogTool { shape: 'rect' | 'brush'; show: boolean; r: number; }

/** Barra de la niebla. Mientras está abierta, arrastrar pinta; con dos dedos o el botón derecho se mueve el mapa. */
@Component({
  selector: 'fog-tools', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="seg" role="radiogroup" aria-label="Acción"><button role="radio" [attr.aria-checked]="show()" (click)="show.set(true)"><ui-icon name="eye"/>Descubrir</button><button role="radio" [attr.aria-checked]="!show()" (click)="show.set(false)"><ui-icon name="fog"/>Tapar</button></div>
    <div class="seg" role="radiogroup" aria-label="Forma"><button role="radio" [attr.aria-checked]="shape() === 'rect'" (click)="shape.set('rect')">Rectángulo</button><button role="radio" [attr.aria-checked]="shape() === 'brush'" (click)="shape.set('brush')">Pincel</button></div>
    @if (shape() === 'brush') { <input type="range" min="0.5" max="6" step="0.5" aria-label="Grosor del pincel" [value]="size()" (input)="size.set(+$any($event.target).value)"> }
    <div class="row"><button class="btn" [disabled]="!m.scene()?.fog?.ops?.length" (click)="m.fog({ undo: true })">Deshacer</button><button class="btn" (click)="m.fog({ reset: 'hide' })">Tapar todo</button><button class="btn" (click)="m.fog({ reset: 'show' })">Descubrir todo</button><button class="btn danger" (click)="m.fog({ on: false }); closed.emit()">Quitar niebla</button><button class="btn primary" (click)="closed.emit()">Listo</button></div>`,
  styles: `:host{position:absolute;left:50%;top:.7rem;transform:translateX(-50%);z-index:5;display:flex;flex-wrap:wrap;gap:.5rem;justify-content:center;width:max-content;max-width:calc(100% - 1.2rem);padding:.6rem;border:1px solid var(--brass);border-radius:14px;background:color-mix(in srgb,var(--felt-2) 96%,transparent);box-shadow:0 10px 30px #000a} .seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden} .seg button{display:flex;align-items:center;gap:.4rem;min-height:44px;padding:0 .8rem;border:0;background:none;color:var(--muted);font:500 1rem var(--sans);cursor:pointer} .seg button[aria-checked=true]{background:var(--felt-3);color:var(--brass)} input{width:140px} .row{gap:.4rem;justify-content:center} .row .btn{padding:0 .7rem}
    @media(min-width:1000px){:host{left:calc(50% + 1.8rem);max-width:calc(100% - 5.4rem)}} @media(min-width:1000px) and (max-width:1500px){.seg button{padding:0 .55rem} .row .btn{padding:0 .5rem} input{width:90px} :host{gap:.35rem;padding:.5rem} .row{gap:.25rem}} @media(max-width:600px){.seg button{padding:0 .55rem;min-height:40px} .row .btn{min-height:40px;padding:0 .55rem;font-size:.92rem} .row .btn.danger{display:none}}`,
})
export class FogTools {
  readonly m = inject(Mesa); readonly closed = output<void>(); readonly show = signal(true); readonly shape = signal<FogTool['shape']>('rect'); readonly size = signal(1.5);
  readonly tool = computed<FogTool>(() => ({ shape: this.shape(), show: this.show(), r: this.size() * (this.m.scene()?.grid.size ?? 70) }));
}
export type { FogOp };
