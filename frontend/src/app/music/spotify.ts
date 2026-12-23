/** Reproductor incrustado oficial de Spotify, aislado en /spotify.html. Solo se carga cuando suena algo de Spotify. */
export interface SpotifyState { isPaused: boolean; position: number; duration: number; }

export class SpotifyPlayer {
  private readonly frame = document.createElement('iframe'); private up = false; private last?: object;
  private readonly hear = (e: MessageEvent) => {
    if (e.origin !== location.origin || e.source !== this.frame.contentWindow || e.data?.from !== 'spotify') return;
    if (e.data.hello) { this.up = true; if (this.last) this.send(this.last); }
    if (e.data.state) this.changed(e.data.state); if (e.data.error) this.failed(e.data.error);
  };
  constructor(host: HTMLElement, private readonly changed: (s: SpotifyState) => void, private readonly failed: (m: string) => void) {
    addEventListener('message', this.hear); this.frame.title = 'Reproductor de Spotify'; this.frame.allow = 'autoplay *; encrypted-media *; clipboard-write *; fullscreen *'; this.frame.src = '/spotify.html';
    this.frame.style.cssText = 'display:block;width:100%;height:152px;border:0;border-radius:12px'; host.replaceChildren(this.frame);
  }
  private send(m: object) { this.last = m; if (this.up) this.frame.contentWindow?.postMessage(m, location.origin); }
  /** En una lista, la posición no dice en qué canción va: solo se usa en canciones y episodios. */
  play(uri: string, pos: number) { this.send({ uri, startAt: /:(track|episode):/.test(uri) ? Math.floor(pos) : 0 }); }
  pause() { this.send({ pause: true }); }
  destroy() { removeEventListener('message', this.hear); this.frame.remove(); }
}
