// Página auxiliar: el script oficial de Spotify necesita eval, así que vive aquí con su propia CSP y no en la aplicación.
(() => {
  const say = (m) => parent.postMessage({ from: 'spotify', ...m }, location.origin);
  let api, ctl, ready = false, uri = '', want = null;
  const apply = () => {
    if (!api || !want) return;
    if (!ctl) {
      if (want.pause) return;
      uri = want.uri; ctl = 'pending';
      api.createController(document.getElementById('p'), { uri, width: '100%', height: '152' }, (c) => {
        ctl = c;
        c.addListener('ready', () => { ready = true; say({ ready: true }); if (want.startAt > 2 && want.uri === uri) c.loadEntity(uri, false, want.startAt); if (want.pause) return; if (want.uri === uri) c.play(); else apply(); });
        c.addListener('playback_update', (e) => say({ state: e.data }));
      });
      return;
    }
    if (!ready) return; // al estar listo se aplica lo último pedido
    if (want.pause) ctl.pause();
    else if (want.uri !== uri) { uri = want.uri; ctl.loadEntity(uri, false, want.startAt); ctl.play(); }
    else ctl.resume();
  };
  addEventListener('message', (e) => { if (e.origin !== location.origin || e.source !== parent) return; want = e.data; apply(); });
  window.onSpotifyIframeApiReady = (a) => { api = a; apply(); };
  const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.onerror = () => say({ error: 'No se pudo cargar Spotify' }); document.head.append(s);
  say({ hello: true });
})();
