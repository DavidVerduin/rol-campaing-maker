/** Lista de jugadores al día mientras la campaña está abierta. Se reconecta sola y al volver recibe la lista entera. Devuelve cómo pararla. */
export function watchMembers(campaignId: string, changed: (members: any[]) => void, out: () => void): () => void {
  let ws: WebSocket | undefined, dead = false, tries = 0, timer: any, watch: any;
  const connect = () => {
    if (dead || (ws && ws.readyState < 2)) return; clearTimeout(timer);
    const s = (ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?lista&c=${encodeURIComponent(campaignId)}`));
    const alive = () => { clearTimeout(watch); watch = setTimeout(() => s.close(), 45_000); }; // el servidor late cada 20 s
    s.onmessage = (e) => { alive(); tries = 0; const m = JSON.parse(e.data); if (m.t === 'members' && !dead) changed(m.members); };
    s.onclose = (e) => {
      clearTimeout(watch); if (dead || ws !== s) return;
      if (e.code === 4003) { stop(); out(); return; }
      if (e.code === 4001) { location.href = `/entrar?volver=${encodeURIComponent(location.pathname)}`; return; }
      timer = setTimeout(connect, Math.min(30_000, 500 * 2 ** tries++));
    };
  };
  const wake = () => { if (!document.hidden) connect(); };
  const stop = () => { dead = true; clearTimeout(timer); clearTimeout(watch); ws?.close(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); connect(); return stop;
}
