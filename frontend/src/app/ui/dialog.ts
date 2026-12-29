import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Icon } from './icon';

/** Diálogo modal nativo: atrapa el foco y se cierra con Escape. En móvil ocupa la parte inferior. */
@Component({
  selector: 'ui-dialog', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog #d (cancel)="$event.preventDefault(); closed.emit()" (mousedown)="out($event)" [class.wide]="wide()">
    <div class="in"><header><h2>{{ heading() }}</h2><button class="btn ghost icon" type="button" (click)="closed.emit()" aria-label="Cerrar"><ui-icon name="close"/></button></header><ng-content/></div></dialog>`,
  styles: `dialog{border:1px solid var(--line);border-radius:16px;background:var(--felt-2);color:var(--paper);padding:0;width:min(520px,calc(100vw - 2rem));max-height:calc(100dvh - 2rem);box-shadow:0 20px 60px #000a}
    dialog.wide{width:min(920px,calc(100vw - 2rem))} dialog::backdrop{background:#08100ecc;animation:appear .2s} dialog{animation:rise .2s ease-out} .in{padding:1.1rem;display:grid;gap:1rem}
    header{display:flex;justify-content:space-between;align-items:center;gap:1rem}
    @keyframes appear{from{opacity:0}} @keyframes rise{from{opacity:0;translate:0 14px}} @media(max-width:600px){dialog,dialog.wide{width:100vw;max-width:100vw;margin:auto 0 0;border-radius:16px 16px 0 0;max-height:92dvh}}`,
})
export class Dialog implements AfterViewInit {
  readonly heading = input.required<string>(); readonly wide = input(false); readonly closed = output<void>();
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  /** En un método que no devuelve nada: si la plantilla devolviera `false`, Angular anularía el toque y ningún campo cogería el foco. */
  out(e: Event): void { if (e.target === this.d().nativeElement) this.closed.emit(); }
  ngAfterViewInit() { this.d().nativeElement.showModal(); }
}
