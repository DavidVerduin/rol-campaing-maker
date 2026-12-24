import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { Icon } from '../ui/icon';
import { Mesa } from './store';

/** Imagen que el DM enseña a toda la mesa. El jugador puede cerrarla y volver a abrirla. */
@Component({
  selector: 'mesa-handout', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (m.handout(); as h) { @if (m.isDM()) { <div class="tag"><img [src]="'/api/media/' + h.imageId" alt=""><span>Enseñando esta imagen</span><button class="btn" (click)="m.showImage(null)">Retirar</button></div> }
    @else if (open()) { <div class="full" role="dialog" aria-label="Imagen del Dungeon Master" (click)="open.set(false)"><img [src]="'/api/media/' + h.imageId" alt="Imagen que enseña el Dungeon Master"><button class="btn" (click)="open.set(false)"><ui-icon name="close"/>Cerrar</button></div> }
    @else { <button class="btn tag" (click)="open.set(true)"><ui-icon name="image"/>Ver imagen</button> } }`,
  styles: `:host{display:contents} .full{position:fixed;inset:0;z-index:20;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:.8rem;justify-items:center;padding:1rem 1rem calc(1rem + env(safe-area-inset-bottom));background:#08100ef2;animation:in .25s} .full img{max-width:100%;max-height:100%;min-height:0;object-fit:contain;align-self:center;border-radius:8px} @keyframes in{from{opacity:0}} .tag{position:absolute;left:.7rem;bottom:.8rem;z-index:3} div.tag{display:flex;align-items:center;gap:.6rem;padding:.4rem;border:1px solid var(--brass);border-radius:12px;background:color-mix(in srgb,var(--felt-2) 96%,transparent)} .tag img{width:44px;height:44px;object-fit:cover;border-radius:8px}`,
})
export class Handout { readonly m = inject(Mesa); readonly open = signal(true); constructor() { effect(() => { if (this.m.handout()) this.open.set(true); }); } }
