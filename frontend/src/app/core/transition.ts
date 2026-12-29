import type { ActivatedRouteSnapshot, ViewTransitionInfo } from '@angular/router';

/** Lo hondo que está cada página: entrar en una avanza y volver retrocede. */
const DEPTH: Record<string, number> = { entrar: 0, '': 1, 'unirse/:code': 1, manual: 2, cuenta: 2, admin: 2, 'campana/:id': 2, 'personaje/:id': 3, 'mesa/:id': 3 };
const leaf = (r: ActivatedRouteSnapshot): string => (r.firstChild ? leaf(r.firstChild) : r.routeConfig?.path ?? '');
let running: ViewTransitionInfo['transition'] | null = null, early = false;

/** Da sentido a la transición entre páginas. Cambiar de pestaña dentro de una página, o pedir menos movimiento, la salta. */
export function pageTransition({ transition, from, to }: ViewTransitionInfo): void {
  const a = leaf(from), b = leaf(to), step = (DEPTH[b] ?? 1) - (DEPTH[a] ?? 1);
  if (a === b || matchMedia('(prefers-reduced-motion: reduce)').matches) { transition.skipTransition(); return; }
  const d = document.documentElement.dataset; d['nav'] = step > 0 ? 'in' : step < 0 ? 'out' : 'same';
  running = transition; transition.finished.finally(() => { if (running === transition) { running = null; delete d['nav']; } }); // si ya ha empezado otra, el sentido es el suyo
}

/** Mientras dura una transición el navegador no entrega los toques a la página: el toque la termina y se pasa a lo que haya debajo. */
export function touchThrough(): void {
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return; early = !!running; if (!running) return; running.skipTransition();
    // Quien empieza a arrastrar o dibujar nada más llegar no pierde el trazo: el inicio también se pasa
    if (e.target === document.documentElement) { e.stopImmediatePropagation(); document.elementFromPoint(e.clientX, e.clientY)?.dispatchEvent(new PointerEvent('pointerdown', e)); }
  }, true);
  addEventListener('click', (e) => {
    if (!early || e.target !== document.documentElement) return; early = false;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('a, button, input, select, textarea, label, summary, [role=button]'); el?.focus(); el?.click();
  }, true);
}
