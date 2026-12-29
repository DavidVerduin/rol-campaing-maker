import { ChangeDetectionStrategy, Component, inject, input, OnInit } from '@angular/core';
import { Aim } from '../dice/aim';
import { Shake } from '../dice/shake';
import { Dice } from '../dice/store';
import { DmView } from '../mesa/dm-view';
import { PlayerView } from '../mesa/player-view';
import { Music } from '../music/store';
import { Mesa } from '../mesa/store';

@Component({
  selector: 'page-mesa', imports: [DmView, PlayerView], providers: [Mesa, Dice, Aim, Shake, Music], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (!m.ready()) { <p class="muted" style="padding:2rem;text-align:center">Entrando en la mesa…</p> } @else if (m.isDM()) { <mesa-dm [editar]="dibujar() === '1'"/> } @else { <mesa-player/> }`,
})
export class MesaPage implements OnInit {
  readonly id = input.required<string>(); readonly escena = input<string>(); readonly dibujar = input<string>(); readonly m = inject(Mesa); private readonly dice = inject(Dice); private readonly shake = inject(Shake); private readonly music = inject(Music);
  // Se crean al entrar: escuchan el sensor, los dados y la música aunque su pestaña esté cerrada.
  ngOnInit() { this.m.open(this.id(), this.escena()); }
}
