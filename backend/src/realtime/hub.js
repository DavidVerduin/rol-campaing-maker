import { WebSocketServer } from 'ws';
import { access, membersOf } from '../campaigns.js';
import { charactersFor } from '../characters.js';
import { sameOrigin } from '../app.js';
import { sceneRow, sceneView, tokenById } from '../scenes.js';
import { sightFor } from '../vision.js';
import { initiativeFor, sceneFor, sceneList, stateFor } from './view.js';

const HEARTBEAT = 20_000, MAX_PER_USER = 8, MAX_MSGS = 80; // mensajes por segundo y conexión

/** Tiempo real: una sala por campaña. Los cambios llegan por `events` y cada cliente recibe solo su vista. */
export function createHub({ db, auth, events, history, log = console }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const rooms = new Map(); // campaignId -> Set<cliente>
  const room = (cid) => rooms.get(cid) ?? new Set();
  const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
  const each = (cid, fn) => { for (const c of room(cid)) { try { fn(c); } catch (e) { log.error('[ws]', e); } } };
  /** Quien tiene abierta la página de la campaña: solo recibe la lista de jugadores y no cuenta como presente en la mesa. */
  const lobby = new Set();
  const inLobby = (cid, fn) => { for (const c of lobby) if (c.cid === cid) { try { fn(c); } catch (e) { log.error('[ws]', e); } } };
  const everyone = (cid, fn) => { each(cid, fn); inLobby(cid, fn); };
  const members = (cid) => later(`m:${cid}`, () => { const l = membersOf(db, cid); inLobby(cid, (c) => send(c, { t: 'members', members: l })); });
  const campaignRow = (cid) => db.get('SELECT * FROM campaigns WHERE id=?', cid);
  /** El DM ve el escenario que esté preparando; los jugadores, siempre el que está en la mesa. */
  const viewing = (c) => (c.isDM ? c.sceneId : campaignRow(c.cid)?.active_scene_id ?? null);
  /** En vista previa el DM recibe exactamente lo que recibiría un jugador sin personaje. */
  const pushScene = (c) => {
    const scene = c.preview ? sceneFor(db, viewing(c), { id: '' }, false) : sceneFor(db, viewing(c), c.user, c.isDM);
    // El mapa dibujado puede pesar decenas de KB: al mover una ficha no se vuelve a enviar.
    const key = scene && `${scene.id}${JSON.stringify(scene.design)}`, same = scene?.design && key === c.design; c.design = key;
    send(c, { t: 'scene', scene: same ? { ...scene, design: undefined } : scene });
    if (c.shown !== scene?.id) { c.shown = scene?.id; hub.onScene?.(c); }
  };
  const handout = (cid) => JSON.parse(campaignRow(cid)?.handout ?? 'null');

  // Varios cambios en la misma petición se envían una sola vez.
  const dirty = new Map(); let queued = false;
  const later = (key, fn) => {
    dirty.set(key, fn);
    if (!queued) { queued = true; setImmediate(() => { queued = false; const l = [...dirty.values()]; dirty.clear(); for (const f of l) { try { f(); } catch (e) { log.error('[ws]', e); } } }); }
  };
  const presence = (cid) => later(`p:${cid}`, () => { const online = [...new Set([...room(cid)].map((c) => c.user.id))], members = membersOf(db, cid); each(cid, (c) => send(c, { t: 'presence', online, members })); });

  events.on('scene', (cid, sid) => later(`s:${cid}:${sid}`, () => each(cid, (c) => { if (viewing(c) === sid) pushScene(c); })));
  events.on('scenes', (cid) => later(`l:${cid}`, () => { const scenes = sceneList(db, cid), activeId = campaignRow(cid)?.active_scene_id ?? null; each(cid, (c) => { if (c.isDM) send(c, { t: 'scenes', scenes, activeId }); }); }));
  events.on('scene:active', (cid) => { events.emit('scenes', cid); later(`a:${cid}`, () => each(cid, (c) => { if (!c.isDM) pushScene(c); })); });
  events.on('character', (cid) => later(`c:${cid}`, () => each(cid, (c) => { send(c, { t: 'characters', characters: charactersFor(db, cid, c.user, c.isDM) }); pushScene(c); })));
  // Sale antes que el escenario ya ordenado: así cada pantalla sabe que tiene que esperar a los dados.
  events.on('initiative', (cid, sid, dice) => each(cid, (c) => { if (viewing(c) === sid) send(c, { t: 'initiative', dice: initiativeFor(db, sid, dice, c.preview ? { id: '' } : c.user, c.isDM && !c.preview) }); }));
  events.on('handout', (cid) => { const h = handout(cid); each(cid, (c) => send(c, { t: 'handout', handout: h })); });
  events.on('notice', (cid, text) => each(cid, (c) => send(c, { t: 'notice', text })));
  events.on('member:joined', (cid) => { presence(cid); members(cid); });
  events.on('member:removed', (cid, uid) => { everyone(cid, (c) => { if (c.user.id === uid) c.ws.close(4003, 'fuera'); }); presence(cid); members(cid); });
  events.on('campaign:deleted', (cid) => everyone(cid, (c) => c.ws.close(4003, 'borrada')));
  events.on('user:revoked', (uid) => { for (const c of clients()) if (c.user.id === uid) c.ws.close(4001, 'sesión'); });

  const finite = (v) => typeof v === 'number' && Number.isFinite(v);
  const handlers = {
    view(c, m) {
      if (!c.isDM) return;
      const s = sceneRow(db, String(m.id));
      if (s?.campaign_id === c.cid) { c.sceneId = s.id; pushScene(c); }
    },
    preview(c, m) { if (c.isDM) { c.preview = m.on === true; pushScene(c); } },
    /** Mover: el DM cualquier ficha; el jugador solo las suyas y en el escenario que está en la mesa. */
    move(c, m) {
      const t = tokenById(db, String(m.id));
      if (!t || !finite(m.x) || !finite(m.y)) return;
      const s = sceneRow(db, t.scene_id);
      if (s.campaign_id !== c.cid || !(c.isDM || (t.c_owner === c.user.id && t.c_kind === 'pc' && viewing(c) === s.id))) return;
      const x = Math.min(s.width, Math.max(0, m.x)), y = Math.min(s.height, Math.max(0, m.y));
      if (m.drag) { const v = sceneView(db, s), k = v.tokens.find((q) => q.id === t.id); each(c.cid, (o) => { if (o !== c && viewing(o) === s.id && (o.isDM ? !o.preview : sightFor(v, o.user.id)(k, x, y))) send(o, { t: 'drag', id: t.id, x, y }); }); c.drag = t.id; return; }
      c.drag = null;
      history.act(s.id, {}, () => db.run('UPDATE tokens SET x=?, y=? WHERE id=?', x, y, t.id));
      events.emit('scene', c.cid, s.id);
    },
    /** Arrastre abandonado (o cortado al perder la conexión): quien lo veía devuelve la ficha a su sitio. */
    undrag(c) {
      const t = c.drag && tokenById(db, c.drag); c.drag = null; if (!t) return;
      const s = sceneRow(db, t.scene_id), v = sceneView(db, s), k = v.tokens.find((q) => q.id === t.id);
      each(c.cid, (o) => { if (o !== c && viewing(o) === s.id && (o.isDM || sightFor(v, o.user.id)(k))) send(o, { t: 'undrag', id: t.id }); });
    },
    /** Encender o apagar la antorcha de la propia ficha. */
    torch(c, m) {
      const t = tokenById(db, String(m.id)); if (!t) return; const s = sceneRow(db, t.scene_id);
      if (s.campaign_id !== c.cid || !(c.isDM || (t.c_owner === c.user.id && t.c_kind === 'pc' && viewing(c) === s.id))) return;
      db.run('UPDATE tokens SET light=? WHERE id=?', m.on === true ? 8 : 0, t.id); events.emit('scene', c.cid, s.id);
    },
    /** Señalar un punto del mapa mientras se habla. */
    point(c, m) {
      if (!finite(m.x) || !finite(m.y)) return;
      const sid = viewing(c);
      each(c.cid, (o) => { if (viewing(o) === sid) send(o, { t: 'point', x: m.x, y: m.y, name: c.user.display_name, dm: c.isDM }); });
    },
  };

  const clients = () => [...lobby, ...[...rooms.values()].flatMap((r) => [...r])];
  function watch(ws, user, req, cid) {
    const c = { ws, user, req, cid }; lobby.add(c);
    ws.on('close', () => lobby.delete(c)); ws.on('error', () => ws.terminate());
    send(c, { t: 'members', members: membersOf(db, cid) });
  }
  function join(ws, user, req, cid, isDM) {
    const c = { ws, user, req, cid, isDM, sceneId: isDM ? campaignRow(cid).active_scene_id ?? sceneList(db, cid)[0]?.id ?? null : null, count: 0, at: 0 };
    if (!rooms.has(cid)) rooms.set(cid, new Set());
    room(cid).add(c);
    ws.on('close', () => { try { handlers.undrag(c); } catch (e) { log.error('[ws]', e); } room(cid).delete(c); if (!room(cid).size) { rooms.delete(cid); hub.onEmpty?.(cid); } else presence(cid); });
    ws.on('error', () => ws.terminate());
    ws.on('message', (data) => {
      const sec = Math.floor(Date.now() / 1000);
      if (c.at !== sec) { c.at = sec; c.count = 0; }
      if (++c.count > MAX_MSGS) return;
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m && Object.hasOwn(handlers, m.t)) { try { handlers[m.t](c, m); } catch (e) { log.error('[ws]', e); } }
    });
    c.shown = viewing(c) ?? undefined;
    send(c, { t: 'state', ...stateFor(db, campaignRow(cid), user, isDM, viewing(c)), ...Object.assign({}, ...hub.extras.map((f) => f(cid, c))) });
    presence(cid);
  }

  const timer = setInterval(() => { for (const c of clients()) { try {
    if (auth.userOf(c.req)?.id !== c.user.id) c.ws.close(4001, 'sesión'); // sesión cerrada o caducada
    else send(c, { t: 'hb' });
  } catch (e) { log.error('[ws]', e); } } }, HEARTBEAT);
  timer.unref();

  const hub = {
    handlers, each, send, viewing, campaignRow,
    /** Datos que otras piezas (tiradas, música…) añaden al estado inicial. */
    extras: [(cid) => ({ handout: handout(cid) })],
    attach(server) {
      server.on('upgrade', (req, socket, head) => {
        const deny = (code) => { socket.end(`HTTP/1.1 ${code}\r\nConnection: close\r\n\r\n`); };
        try {
          const url = new URL(req.url, 'http://x');
          if (url.pathname !== '/ws') return deny('404 Not Found');
          if (!sameOrigin(req)) return deny('403 Forbidden');
          const user = auth.userOf(req);
          if (!user) return deny('401 Unauthorized');
          let a; try { a = access(db, url.searchParams.get('c') ?? '', user); } catch { return deny('404 Not Found'); }
          if (clients().filter((c) => c.user.id === user.id).length >= MAX_PER_USER) return deny('429 Too Many Requests');
          wss.handleUpgrade(req, socket, head, (ws) => (url.searchParams.has('lista') ? watch(ws, user, req, a.campaign.id) : join(ws, user, req, a.campaign.id, a.isDM)));
        } catch (e) { log.error('[ws]', e); deny('500 Internal Server Error'); }
      });
    },
    stop() { clearInterval(timer); for (const c of wss.clients) c.terminate(); },
    closeAll() { for (const c of wss.clients) c.close(1012, 'reinicio'); },
  };
  return hub;
}
