import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Mesa } from '../mesa/store';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { Library } from '../ui/library';
import { EFFECTS } from './effects';
import { Music, Track } from './store';

@Component({
  selector: 'music-panel', imports: [Icon, Dialog, Library], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="np"><span class="grow"><span class="small muted">{{ mu.now()?.playing ? 'Suena para todos' : mu.now() ? 'En pausa' : 'Música' }}</span><b class="ell">{{ mu.now()?.track?.title ?? 'Elige una pista' }}</b></span>
      @if (mu.now()) { <button class="btn primary icon" (click)="mu.toggle()" [attr.aria-label]="mu.now()!.playing ? 'Pausar para todos' : 'Reanudar para todos'"><ui-icon [name]="mu.now()!.playing ? 'pause' : 'play'"/></button><button class="btn icon" (click)="mu.stop()" aria-label="Quitar la música"><ui-icon name="close"/></button> }</div>
    <section class="fxs"><h3>Efectos</h3><p class="small muted">Suenan para todos por encima de la música.</p><div class="fx">@for (e of effects; track e.id) { <button class="btn" (click)="mu.effect(e.id)">{{ e.label }}</button> }</div></section>
    @for (g of groups(); track g.id) { <section><h3>{{ g.title }}</h3><p class="small muted">{{ g.hint }}</p>
      @for (t of g.items; track t.id) { <div class="t" [class.on]="mu.now()?.track?.id === t.id"><button class="pl" (click)="mu.play(t)" [attr.aria-label]="'Reproducir ' + t.title"><ui-icon [name]="mu.now()?.track?.id === t.id && mu.now()!.playing ? 'sound' : 'play'"/><span class="ell">{{ t.title }}</span>@if (t.uri) { <span class="badge">Spotify</span> }</button><button class="btn ghost icon" (click)="remove(t)" [attr.aria-label]="'Quitar ' + t.title"><ui-icon name="trash"/></button></div> }
      <button class="btn" (click)="adding.set(g.id)"><ui-icon name="plus"/>Añadir</button></section> }
    @if (adding() !== null) { <ui-dialog heading="Añadir música" (closed)="adding.set(null)">
      <form class="sp" (submit)="$event.preventDefault(); spotify(u.value)"><label class="field"><span>Enlace de Spotify (canción, álbum o lista)</span><input #u type="url" inputmode="url" placeholder="https://open.spotify.com/…" required></label><button class="btn primary" [disabled]="busy()">{{ busy() ? 'Añadiendo…' : 'Añadir de Spotify' }}</button></form>
      <h3>O de tu biblioteca</h3><ui-library kind="audio" [pick]="true" (picked)="add({ assetId: $event.id })"/></ui-dialog> }`,
  styles: `:host{display:grid;gap:1.2rem;align-content:start} .np{display:flex;align-items:center;gap:.5rem;padding:.7rem .9rem;border:1px solid var(--line);border-radius:12px;background:var(--felt)} .np .grow>*{display:block} section{display:grid;gap:.35rem;justify-items:start} .fxs{justify-items:stretch} .fx{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:.4rem} .fx .btn{padding:0 .3rem} .t{display:flex;width:100%;border-bottom:1px solid var(--line)} .pl{flex:1;min-width:0;display:flex;align-items:center;gap:.6rem;min-height:48px;padding:0 .3rem;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer} .pl:hover,.on .pl{color:var(--brass)} section>.btn{margin-top:.3rem} .sp{display:grid;gap:.6rem;justify-items:start} .sp .field{width:100%}`,
})
export class MusicPanel {
  readonly mu = inject(Music); readonly effects = EFFECTS; private readonly m = inject(Mesa); readonly adding = signal<string | null>(null); readonly busy = signal(false);
  readonly groups = computed(() => { const s = this.m.scene(), l = this.mu.tracks(); return [...(s ? [{ id: s.id, title: `De «${s.name}»`, hint: 'La primera empieza sola al mostrar el escenario.', items: l.filter((t) => t.sceneId === s.id) }] : []), { id: '', title: 'De toda la campaña', hint: 'Siempre a mano: batalla, taberna, tensión…', items: l.filter((t) => !t.sceneId) }]; });
  async add(b: object) { this.busy.set(true); const ok = await this.mu.add({ ...b, sceneId: this.adding() || null }); this.busy.set(false); if (ok) this.adding.set(null); }
  spotify(url: string) { return this.add({ url }); }
  remove(t: Track) { return this.m.write('DELETE', `/tracks/${t.id}`); }
}
