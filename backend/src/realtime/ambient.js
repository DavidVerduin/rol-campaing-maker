export const SHAPES = ['cone', 'sphere', 'cube', 'line'];
export const EFFECTS = ['trueno', 'explosion', 'magia', 'curacion', 'espadas', 'flecha', 'puerta', 'rugido', 'campana', 'tambores', 'latido', 'victoria'];

/** Plantillas de área y efectos de sonido. Viven en memoria: son de la sesión, no de la campaña. */
export function attachAmbient({ hub, events }) {
  const areas = new Map(); // cid -> Map(sid -> Map(uid -> área)): cada persona tiene como mucho una por escenario
  const list = (cid, sid) => [...(areas.get(cid)?.get(sid)?.values() ?? [])];
  const push = (cid, sid) => { const l = list(cid, sid); hub.each(cid, (o) => { if (hub.viewing(o) === sid) hub.send(o, { t: 'areas', areas: l }); }); };
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);
  hub.extras.push((cid, c) => ({ areas: list(cid, hub.viewing(c)) }));
  /** Al cambiar de escenario, cada cliente recibe las plantillas del nuevo. */
  hub.onScene = (c) => hub.send(c, { t: 'areas', areas: list(c.cid, hub.viewing(c)) });
  hub.onEmpty = (cid) => areas.delete(cid);

  /** La plantilla solo lleva lo que dibuja quien la pone: a quién alcanza lo calcula cada cliente con las fichas que ya ve. */
  hub.handlers.area = (c, m) => {
    const sid = hub.viewing(c); if (!sid || c.preview) return;
    if (!areas.has(c.cid)) areas.set(c.cid, new Map());
    const byScene = areas.get(c.cid); if (!byScene.has(sid)) byScene.set(sid, new Map());
    const mine = byScene.get(sid);
    if (m.off) { if (m.off === 'all' && c.isDM) mine.clear(); else if (!mine.delete(c.user.id)) return; }
    else {
      if (!SHAPES.includes(m.shape) || ![m.x, m.y, m.a, m.n].every(finite)) return;
      const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      mine.set(c.user.id, { by: c.user.id, name: c.user.display_name, dm: c.isDM, shape: m.shape, x: clamp(m.x, 0, 12000), y: clamp(m.y, 0, 12000), a: m.a % (Math.PI * 2), n: clamp(m.n, 0.5, 60) });
    }
    push(c.cid, sid);
  };
  hub.handlers.effect = (c, m) => { if (c.isDM && EFFECTS.includes(m.id)) hub.each(c.cid, (o) => hub.send(o, { t: 'effect', id: m.id })); };

  events.on('member:removed', (cid, uid) => { for (const [sid, l] of areas.get(cid) ?? []) if (l.delete(uid)) push(cid, sid); });
}
