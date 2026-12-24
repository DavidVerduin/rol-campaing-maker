import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Mesa } from '../mesa/store';
import { playEffect } from './effects';
import { SpotifyPlayer } from './spotify';

export interface Track { id: string; sceneId?: string | null; assetId: string | null; uri: string | null; title: string; }
export interface Playing { track: Track; playing: boolean; pos: number; }
const stored = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

/** Lo que suena lo decide el servidor; aquí se reproduce y cada persona pone su volumen. */
@Injectable()
export class Music {
  private readonly m = inject(Mesa);
  readonly now = signal<Playing | null>(null); readonly tracks = signal<Track[]>([]);
  readonly volume = signal(Math.min(1, Math.max(0, Number(stored('musica:volumen', '0.5')) || 0))); readonly muted = signal(stored('musica:muda', '0') === '1');
  /** El navegador no ha dejado sonar: hace falta que la persona toque algo. */
  readonly blocked = signal(false); readonly failed = signal('');
  readonly spotify = computed(() => !!this.now()?.track.uri);
  private audio?: HTMLAudioElement; private sp?: SpotifyPlayer; private host?: HTMLElement; private at = 0; private waiting: any; private dead = false;
  constructor() {
    this.m.listen('state', (s) => { this.tracks.set(s.tracks ?? []); this.apply(s.music); });
    this.m.listen('music', (s) => this.apply(s.music)); this.m.listen('tracks', (s) => this.tracks.set(s.tracks));
    this.m.listen('effect', (s) => { if (!this.muted()) playEffect(s.id, this.volume()); });
    const retry = () => { if (this.blocked() && !this.spotify()) this.sync(); }; addEventListener('pointerdown', retry); addEventListener('keydown', retry);
    inject(DestroyRef).onDestroy(() => { this.dead = true; removeEventListener('pointerdown', retry); removeEventListener('keydown', retry); clearTimeout(this.waiting); this.stopAudio(0); this.sp?.destroy(); });
  }
  /** Sitio de la página donde va el reproductor de Spotify (sus condiciones piden que se vea). */
  mount(el: HTMLElement) { this.host = el; if (this.spotify()) this.sync(); }
  private apply(p: Playing | null) { this.now.set(p); this.at = performance.now(); this.sync(); }
  private pos() { const p = this.now()!; return p.playing ? p.pos + (performance.now() - this.at) / 1000 : p.pos; }
  private sync() {
    const p = this.now(), on = !!p?.playing && !this.dead; this.failed.set('');
    if (p?.track.assetId) {
      if (this.sp) { this.sp.destroy(); this.sp = undefined; }
      const url = `/api/media/${p.track.assetId}`;
      if (this.audio?.dataset['src'] !== url) {
        this.stopAudio(900); const a = (this.audio = new Audio()); a.dataset['src'] = url; a.loop = true; a.preload = 'auto'; a.src = url;
        a.onerror = () => { if (this.audio === a) this.failed.set('No se ha podido cargar la pista'); };
        a.onloadedmetadata = () => { if (this.audio === a && this.now()) this.seek(a); };
      } else if (this.audio.readyState) this.seek(this.audio);
      this.level();
      if (on) { const a = this.audio!; a.play().then(() => this.blocked.set(false), (e) => { if (e.name === 'NotAllowedError' && this.audio === a) this.blocked.set(true); }); } else { this.audio!.pause(); this.blocked.set(false); }
      return;
    }
    this.stopAudio(900); clearTimeout(this.waiting);
    if (!p) { this.sp?.pause(); this.blocked.set(false); return; }
    if (!this.host) return;
    if (!on || this.muted()) { this.sp?.pause(); this.blocked.set(false); return; }
    this.sp ??= new SpotifyPlayer(this.host, (s) => { if (!s.isPaused) { clearTimeout(this.waiting); this.blocked.set(false); } }, (e) => { clearTimeout(this.waiting); this.failed.set(e); });
    this.waiting = setTimeout(() => this.blocked.set(true), 6000);
    this.sp.play(p.track.uri!, this.pos());
  }
  /** Coloca la pista donde va para todos, sin saltos si la diferencia no se nota. */
  private seek(a: HTMLAudioElement) { const t = Number.isFinite(a.duration) && a.duration > 0 ? this.pos() % a.duration : this.pos(); if (Math.abs(a.currentTime - t) > .4) a.currentTime = t; }
  private level() { if (this.audio) this.audio.volume = this.muted() ? 0 : this.volume() ** 2; } // el oído percibe el volumen en escala no lineal
  private stopAudio(ms: number) {
    const a = this.audio; this.audio = undefined; if (!a) return;
    const v = a.volume, end = () => { a.pause(); a.removeAttribute('src'); a.load(); }; a.onerror = null;
    if (!ms || a.paused) { end(); return; }
    let i = 0; const t = setInterval(() => { a.volume = Math.max(0, v * (1 - ++i / 18)); if (i >= 18) { clearInterval(t); end(); } }, ms / 18);
  }
  setVolume(v: number) { this.volume.set(v); store('musica:volumen', String(v)); if (v && this.muted()) this.mute(false); this.level(); }
  mute(v = !this.muted()) { this.muted.set(v); store('musica:muda', v ? '1' : '0'); this.level(); if (this.spotify()) this.sync(); }

  // Solo el DM
  effect(id: string) { this.m.send({ t: 'effect', id }); }
  play(t: Track) { return this.put({ trackId: t.id, playing: true }); }
  toggle() { return this.put({ playing: !this.now()?.playing }); }
  stop() { return this.put({ trackId: null }); }
  add(b: object) { return this.m.write<Track>('POST', `/campaigns/${this.m.campaign().id}/tracks`, b); }
  private put(b: object) { return this.m.write('PUT', `/campaigns/${this.m.campaign().id}/music`, b); }
}
