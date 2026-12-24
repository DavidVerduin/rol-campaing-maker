import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../core/session';
import { TourId } from '../tour/steps';
import { Tour } from '../tour/tour';
import { Icon } from './icon';

@Component({
  selector: 'ui-topbar', imports: [RouterLink, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header>
    @if (back()) { <a class="btn ghost icon" [routerLink]="back()" aria-label="Volver"><ui-icon name="back"/></a> }
    @else { <a routerLink="/" class="brand"><img src="favicon.svg" alt="" width="28" height="28"><span>Mesa de Rol</span></a> }
    <div class="grow ell title">{{ heading() }}</div><ng-content/>@if (tour(); as id) { <button class="btn ghost icon" (click)="t.start(id)" aria-label="Ver el tutorial" title="Ver el tutorial"><ui-icon name="help"/></button> }
    @if (!back()) { <a class="btn ghost icon" routerLink="/manual" aria-label="Manual" title="Manual de reglas"><ui-icon name="book"/></a>
      @if (s.user()?.role === 'admin') { <a class="btn ghost icon" routerLink="/admin" aria-label="Administración" title="Administración"><ui-icon name="gear"/></a> }
      <a class="btn ghost" routerLink="/cuenta"><ui-icon name="user"/><span class="name ell">{{ s.user()?.displayName }}</span></a>
    }</header>`,
  styles: `header{display:flex;align-items:center;gap:.4rem;padding:.5rem clamp(.5rem,3vw,1.5rem);border-bottom:1px solid var(--line);background:var(--felt-2);min-height:61px}
    .brand{display:flex;align-items:center;gap:.6rem;color:var(--paper);text-decoration:none;font:700 1.25rem var(--serif);padding-left:.5rem;white-space:nowrap} .title{font:700 1.15rem var(--serif)} .name{max-width:26vw}`,
})
export class Topbar { readonly s = inject(Session); readonly t = inject(Tour); readonly tour = input<TourId | null>(null); readonly back = input<string | null>(null); readonly heading = input(''); }
