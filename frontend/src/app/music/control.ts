import { AfterViewInit, ChangeDetectionStrategy, Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Icon } from '../ui/icon';
import { Music } from './store';

/** Botón de música de la cabecera: qué suena y el volumen de cada uno. */
@Component({
  selector: 'music-control', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button class="btn ghost icon" [class.on]="!!m.now()?.playing && !m.muted()" [class.warn]="m.blocked()" [attr.aria-expanded]="open()" (click)="open.set(!open())" [attr.aria-label]="m.blocked() ? 'La música está en pausa: toca para activarla' : 'Música y volumen'"><ui-icon [name]="m.muted() ? 'mute' : 'music'"/></button>
    <div class="pop" [class.open]="open()" [attr.inert]="open() ? null : ''" role="dialog" aria-label="Música"><div class="row between"><b class="ell grow">{{ m.now()?.track?.title ?? 'No suena nada' }}</b><button class="btn ghost icon" (click)="open.set(false)" aria-label="Cerrar música"><ui-icon name="close"/></button></div>
      <div #sp [hidden]="!m.spotify()"></div>
      @if (m.failed()) { <p class="error">{{ m.failed() }}</p> } @else if (m.blocked()) { <p>{{ m.spotify() ? 'Tu navegador ha bloqueado el inicio: pulsa ▶ en el reproductor de Spotify.' : 'Tu navegador ha bloqueado el sonido: toca la pantalla para activarlo.' }}</p> }
      @if (m.spotify()) { <button class="btn" (click)="m.mute()" [attr.aria-pressed]="m.muted()"><ui-icon [name]="m.muted() ? 'mute' : 'sound'"/>{{ m.muted() ? 'Volver a escuchar' : 'Silenciar para mí' }}</button><p class="small muted">Sin sesión de Spotify en este navegador suenan fragmentos. El volumen se ajusta en tu dispositivo.</p> }
      @else { <div class="vol"><button class="btn ghost icon" (click)="m.mute()" [attr.aria-pressed]="m.muted()" [attr.aria-label]="m.muted() ? 'Activar la música' : 'Silenciar la música'"><ui-icon [name]="m.muted() ? 'mute' : 'sound'"/></button><input type="range" min="0" max="1" step="0.02" aria-label="Volumen de la música" title="Música y efectos" [value]="m.muted() ? 0 : m.volume()" (input)="m.setVolume(+$any($event.target).value)"></div> }</div>`,
  styles: `:host{position:relative;flex:none} .warn{color:var(--brass);animation:w 1.2s ease-in-out infinite alternate} @keyframes w{to{background:color-mix(in srgb,var(--brass) 25%,transparent)}} .btn.on{border-color:transparent} .pop{position:absolute;right:0;top:calc(100% + .4rem);z-index:9;width:min(340px,calc(100vw - 1.2rem));display:grid;gap:.6rem;padding:.7rem .9rem .9rem;border:1px solid var(--line);border-radius:14px;background:var(--felt-2);box-shadow:0 14px 40px #000b;font-family:var(--sans);visibility:hidden;opacity:0;transition:opacity .15s} .pop.open{visibility:visible;opacity:1} .vol{display:flex;align-items:center;gap:.5rem} [hidden]{display:none} @media(min-width:1000px){.pop{right:calc(var(--side,420px) + 3.6rem)}}`,
})
export class MusicControl implements AfterViewInit {
  readonly m = inject(Music); readonly open = signal(false); private readonly sp = viewChild.required<ElementRef<HTMLElement>>('sp');
  private was = false;
  // Al empezar Spotify se abre: su reproductor tiene que verse y quizá haya que pulsarlo.
  constructor() { effect(() => { const s = this.m.spotify() && !this.m.muted(); if (s && !this.was) this.open.set(true); this.was = s; }); }
  ngAfterViewInit() { this.m.mount(this.sp().nativeElement); }
}
