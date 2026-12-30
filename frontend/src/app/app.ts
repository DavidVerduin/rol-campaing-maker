import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Look } from './core/look';
import { Session } from './core/session';
import { Toast } from './core/toast';
import { TourView } from './tour/tour-view';

@Component({
  selector: 'app-root', imports: [RouterOutlet, TourView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet/><tour-view/>
    <div #box popover="manual" class="toasts" aria-live="polite">@for (t of toast.items(); track t.id) { <div class="t" [class.bad]="t.bad">{{ t.text }}</div> }</div>`,
  styles: `.toasts{position:fixed;inset:calc(.8rem + env(safe-area-inset-top)) auto auto 50%;transform:translateX(-50%);margin:0;padding:0;border:0;background:none;color:inherit;gap:.5rem;width:max-content;max-width:calc(100vw - 2rem);pointer-events:none;overflow:visible} .toasts:popover-open{display:grid}
    .t{background:var(--felt-3);border:1px solid var(--leaf);border-radius:10px;padding:.6rem 1rem;box-shadow:0 8px 30px #0008} .t.bad{border-color:var(--wine)}`,
})
export class App {
  readonly toast = inject(Toast); private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  constructor() {
    const look = inject(Look), user = inject(Session).user; effect(() => { const u = user(); look.set(u?.theme, u?.backdrop); }); // sin sesión, los colores de fábrica
    // Popover: se vuelve a abrir con cada aviso para quedar por encima de los diálogos modales.
    effect(() => { const n = this.toast.items().length, el = this.box().nativeElement; if (el.matches(':popover-open')) el.hidePopover(); if (n) el.showPopover(); });
  }
}
