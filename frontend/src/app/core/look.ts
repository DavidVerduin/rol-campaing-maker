import { DOCUMENT, inject, Injectable } from '@angular/core';
import { THEMES } from './themes';

/** Aplica la paleta a toda la página. Sin identificador vuelve a la de fábrica. */
@Injectable({ providedIn: 'root' })
export class Look {
  private readonly doc = inject(DOCUMENT);
  set(id?: string) {
    const t = THEMES.find((x) => x.id === id) ?? THEMES[0], s = this.doc.documentElement.style;
    for (const [k, v] of Object.entries(t.vars)) s.setProperty(`--${k}`, v);
    s.colorScheme = t.light ? 'light' : 'dark'; this.doc.documentElement.dataset['theme'] = t.id;
    this.doc.querySelector('meta[name=theme-color]')?.setAttribute('content', t.vars['felt-2']);
  }
}
