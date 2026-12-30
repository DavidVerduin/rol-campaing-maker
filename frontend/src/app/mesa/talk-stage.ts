import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { Icon } from '../ui/icon';
import { Token } from './model';
import { Mesa } from './store';
import { fit } from './talk-fit';

/** Pantalla de diálogo: los participantes en grande, con quien habla resaltado. El DM los pulsa, los oculta o los saca. */
@Component({
  selector: 'talk-stage', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.over]': 'over()', '(dragover)': 'hover($event)', '(dragleave)': 'over.set(false)', '(drop)': 'drop($event)' },
  template: `@if (m.scene(); as s) { @if (s.mapId) { <img class="bg" [src]="'/api/media/' + s.mapId" alt=""> }
    <div class="cast" [class.sp]="s.speakerId" [style.--w.px]="box().size" [style.max-width.px]="box().cols * (box().size + 14)">
      @for (t of s.tokens; track t.id) { <figure [attr.data-cast]="t.name" [class.on]="t.id === s.speakerId" [class.hid]="t.hidden" [attr.draggable]="dm() ? 'true' : null" (dragstart)="drag($event, t)">
        @if (dm()) { <button type="button" class="ph" (click)="speak(t)" [attr.aria-pressed]="t.id === s.speakerId" [attr.aria-label]="t.name + ' habla'"><img [src]="'/api/media/' + t.detailId" alt="" decoding="async" draggable="false"></button>
          <div class="ac"><button type="button" class="btn icon" (click)="m.patchToken(t.id, { hidden: !t.hidden })" [attr.aria-label]="(t.hidden ? 'Mostrar a ' : 'Ocultar a ') + t.name" [title]="t.hidden ? 'Oculto para los jugadores' : 'Ocultar a los jugadores'"><ui-icon [name]="t.hidden ? 'eyeoff' : 'eye'"/></button><button type="button" class="btn icon" (click)="remove(t.id)" [attr.aria-label]="'Sacar a ' + t.name + ' de la conversación'" title="Sacar de la conversación"><ui-icon name="close"/></button></div> }
        @else { <div class="ph" role="img" [attr.aria-label]="t.name + (t.id === s.speakerId ? ', hablando' : '')"><img [src]="'/api/media/' + t.detailId" alt="" decoding="async"></div> }
        <figcaption class="ell">{{ t.name }}</figcaption></figure> }
      @empty { <div class="none"><h2>{{ dm() ? '¿Quién está hablando?' : 'La conversación está a punto de empezar' }}</h2>@if (dm()) { <p class="muted">Añade personajes desde «Personajes» o arrástralos aquí.</p> }</div> }</div> }`,
  styles: `:host{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 35%,var(--felt-3),var(--felt) 75%)} :host(.over){box-shadow:inset 0 0 0 4px var(--brass)} .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.6)}
    .cast{position:relative;display:flex;flex-wrap:wrap;justify-content:center;gap:14px} figure{position:relative;margin:0;width:var(--w);animation:enter .3s ease-out;transition:scale .25s} .ph{display:block;width:100%;aspect-ratio:3/4;padding:0;border:0;border-radius:14px;overflow:hidden;background:var(--felt-3);box-shadow:0 8px 28px #0008;transition:box-shadow .25s,filter .25s} button.ph{cursor:pointer} .ph img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 20%}
    figcaption{width:fit-content;max-width:100%;margin:6px auto 0;height:36px;line-height:36px;padding:0 .9rem;border-radius:99px;background:color-mix(in srgb,var(--felt-2) 92%,transparent);font:700 1.1rem/36px var(--serif);text-align:center} .sp figure{will-change:transform,scale} .sp .ph{will-change:filter} .sp figure:not(.on){scale:.96} .sp figure:not(.on) .ph{filter:blur(1.6px) brightness(.62) saturate(.7)} .sp figure:not(.on) figcaption{opacity:.8} .on{scale:1.03;z-index:1} .on .ph{box-shadow:0 0 0 3px var(--brass),0 10px 40px #000a} .on figcaption{background:var(--brass);color:var(--brass-ink)} .sp figure:not(.on):is(:hover,:focus-within) .ph{filter:brightness(.85)}
    .hid .ph{opacity:.45;outline:2px dashed var(--muted);outline-offset:-2px} .ac{position:absolute;inset:auto 0 48px;display:flex;justify-content:center;gap:4px;pointer-events:none} .ac .btn{pointer-events:auto} .ac .btn{background:color-mix(in srgb,var(--felt-2) 88%,transparent)} .none{text-align:center;padding:1rem 1.3rem;border-radius:14px;background:color-mix(in srgb,var(--felt-2) 92%,transparent)} @keyframes enter{from{opacity:0;translate:0 24px}}`,
})
export class TalkStage {
  readonly m = inject(Mesa); readonly dm = input(false); readonly over = signal(false); private readonly size = signal({ w: 0, h: 0 });
  readonly box = computed(() => { const { w, h } = this.size(), pad = w < 600 ? 20 : 48; return fit(this.m.scene()?.tokens.length || 1, w - pad, h - pad); });
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, out = inject(DestroyRef);
    afterNextRender(() => { const o = new ResizeObserver(([e]) => this.size.set({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(el); out.onDestroy(() => o.disconnect()); });
  }
  /** Pulsar a quien ya habla lo calla. */
  speak(t: Token) { const s = this.m.scene()!, speakerId = s.speakerId === t.id ? null : t.id; this.m.scene.set({ ...s, speakerId }); this.m.patchScene({ speakerId }); }
  remove(id: string) { return this.m.write('DELETE', `/tokens/${id}`); }
  drag(e: DragEvent, t: Token) { e.dataTransfer!.setData('text/plain', `rol:token:${t.id}`); e.dataTransfer!.effectAllowed = 'move'; }
  hover(e: DragEvent) { if (this.dm()) { e.preventDefault(); this.over.set(true); } }
  drop(e: DragEvent) { this.over.set(false); const id = /^rol:char:(.+)$/.exec(e.dataTransfer?.getData('text/plain') ?? '')?.[1]; if (id && this.dm()) { e.preventDefault(); this.m.write('POST', `/scenes/${this.m.scene()!.id}/tokens`, { characterId: id }); } }
}
