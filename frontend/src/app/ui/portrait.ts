import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Dialog } from './dialog';

/** Imagen redonda de una ficha o de una hoja. Al pulsarla se ve en grande la de detalle. El tamaño y el borde los pone quien la usa. */
@Component({
  selector: 'ui-portrait', imports: [Dialog], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="por" (click)="open.set(true)" [attr.aria-label]="'Ver a ' + name() + ' en grande'" title="Ver en grande">@if (image()) { <img [src]="'/api/media/' + image()" alt=""> } @else { {{ name()[0] }} }</button>
    @if (open()) { <ui-dialog [heading]="name()" (closed)="open.set(false)"><img class="big" [src]="'/api/media/' + detail()" [alt]="'Imagen de ' + name()"></ui-dialog> }`,
  styles: `:host{display:block;flex:none;width:44px;height:44px;border:2px solid var(--brass);border-radius:50%} .por{width:100%;height:100%;padding:0;border:0;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--felt-3);color:inherit;font:700 1.1rem var(--serif);cursor:zoom-in} .por img{width:100%;height:100%;object-fit:cover} .big{display:block;margin:auto;max-width:100%;max-height:calc(92dvh - 6.5rem);border-radius:12px}`,
})
export class Portrait { readonly name = input.required<string>(); readonly image = input<string | null>(null); readonly detail = input.required<string>(); readonly open = signal(false); }
