// Página auxiliar: el script oficial de Spotify necesita eval, así que vive aquí con su propia CSP y no en la aplicación.
(() => {
  const say = (m) => parent.postMessage({ from: 'spotify', ...m }, location.origin);
  let api, ctl, ready = false, uri = '', placed = false, want = null;
  /** Segundo por el que va la canción ahora, contando lo que haya tardado en cargar. */
  const pos = () => (want.startAt ? want.startAt + (Date.now() - want.at) / 1000 : 0);
  // Cada loadEntity recarga el reproductor y vuelve a avisar «ready»: solo se llama al cambiar de canción o para colocarla una vez.
  const mustLoad = () => want.uri !== uri || (!placed && pos() > 2);
  const load = () => { ready = false; placed = true; uri = want.uri; ctl.loadEntity(uri, false, Math.floor(pos())); };
  const apply = () => {
    if (!api || !want) return;
    if (!ctl) {
      if (want.pause) return;
      uri = want.uri; ctl = 'pending';
      api.createController(document.getElementById('p'), { uri, width: '100%', height: '152' }, (c) => {
        ctl = c;
        c.addListener('ready', () => { ready = true; say({ ready: true }); if (want.pause) return; if (mustLoad()) load(); else { placed = true; c.play(); } });
        c.addListener('playback_update', (e) => say({ state: e.data }));
      });
      return;
    }
    if (!ready) return; // al estar listo se aplica lo último pedido
    if (want.pause) ctl.pause(); else if (mustLoad()) load(); else { placed = true; ctl.resume(); }
  };
  addEventListener('message', (e) => { if (e.origin !== location.origin || e.source !== parent) return; want = { ...e.data, at: Date.now() }; apply(); });
  window.onSpotifyIframeApiReady = (a) => { api = a; apply(); };
  const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.onerror = () => say({ error: 'No se pudo cargar Spotify' }); document.head.append(s);
  say({ hello: true });
})();
