import fs from 'node:fs';
import path from 'node:path';
import { Transform } from 'node:stream';
import { Router } from 'express';
import { ICON_DIR, iconOf, plateOf } from './icons.js';
import { sniff } from './lib/sniff.js';
import { HttpError, need, newId, now, oneOf, text } from './lib/util.js';

const MB = 1024 * 1024;
export const usage = (db, userId) => db.get('SELECT COALESCE(SUM(size),0) AS n FROM assets WHERE owner_id=?', userId).n;

/** Comprueba que el medio existe, es del tipo pedido y pertenece al usuario. null = sin medio. */
export function ownAsset(db, id, user, kind) {
  if (id === null) return null;
  need(typeof id === 'string' && db.get('SELECT 1 FROM assets WHERE id=? AND owner_id=? AND kind=?', id, user.id, kind), 'El fichero no existe en tu biblioteca');
  return id;
}

/** Imagen elegida para una ficha o un personaje: [medio propio, icono]. */
export function pickImage(db, v, user) {
  if (typeof v !== 'string' || !v.startsWith('ico:')) return [ownAsset(db, v ?? null, user, 'image'), null];
  need(iconOf(v), 'Ese icono no existe'); return [null, iconOf(v)];
}
/** Lo mismo para la imagen de detalle: [medio propio, lámina]. */
export function pickDetail(db, v, user) {
  if (typeof v !== 'string' || !v.startsWith('det:')) return [ownAsset(db, v ?? null, user, 'image'), null];
  need(plateOf(v), 'Esa lámina no existe'); return [null, plateOf(v)];
}

/**
 * Como pipeline(), pero si se rechaza el fichero descarta el resto del cuerpo en vez de cortar la conexión:
 * si no, el navegador mostraría un fallo de red en lugar del motivo.
 */
const receive = (req, meter, out) => new Promise((ok, ko) => {
  const stop = (e) => { req.unpipe(meter); req.resume(); meter.destroy(); out.destroy(); out.once('close', () => ko(e)); };
  meter.once('error', stop);
  out.once('error', stop);
  req.once('close', () => { if (!req.complete) stop(new HttpError(400, 'Subida interrumpida')); });
  out.once('finish', ok);
  req.pipe(meter).pipe(out);
});

export function createAssets({ db, config }) {
  const dir = path.join(config.dataDir, 'media'), tmp = path.join(config.dataDir, 'tmp');
  fs.rmSync(tmp, { recursive: true, force: true }); // restos de subidas cortadas
  for (const d of [dir, tmp]) fs.mkdirSync(d, { recursive: true });
  const file = (id) => path.join(dir, id);
  const quota = (u) => (u.quota_mb ?? config.defaultQuotaMb) * MB;
  const view = (a) => ({ id: a.id, kind: a.kind, name: a.name, size: a.size, createdAt: a.created_at });

  const uploading = new Map(); // subidas en curso por usuario
  /** Con el registro abierto la suma de cuotas puede superar el disco: se reserva un mínimo libre para el servidor. */
  const diskOk = () => { const d = fs.statfsSync(dir); return d.bavail * d.bsize > config.minFreeDiskMb * MB; };

  /** Reserva un hueco de subida; devuelve cómo liberarlo. */
  const slot = (user) => {
    if (!diskOk()) throw new HttpError(507, 'El servidor se está quedando sin espacio. Avisa al administrador');
    const active = uploading.get(user.id) ?? 0; need(active < 3, 'Espera a que terminen las subidas en curso', 429);
    uploading.set(user.id, active + 1);
    return () => { const n = uploading.get(user.id) - 1; if (n) uploading.set(user.id, n); else uploading.delete(user.id); };
  };
  const free = (user) => quota(user) - usage(db, user.id);
  /** Guarda el cuerpo en un temporal (copias de campaña). Quien lo pide lo borra. */
  const spool = async (req, user) => {
    const done = slot(user), part = path.join(tmp, newId()), limit = free(user) + 25 * MB; let size = 0;
    const meter = new Transform({ transform(b, _e, cb) { size += b.length; cb(size > limit ? new HttpError(413, 'No tienes espacio para esta copia') : null, b); } });
    try { await receive(req, meter, fs.createWriteStream(part)); return part; } catch (e) { fs.rmSync(part, { force: true }); throw e; } finally { done(); }
  };

  const r = Router();
  r.get('/', (req, res) => res.json({
    usedBytes: usage(db, req.user.id), quotaBytes: quota(req.user), maxImageMb: config.maxImageMb, maxAudioMb: config.maxAudioMb,
    items: db.all('SELECT * FROM assets WHERE owner_id=? ORDER BY created_at DESC', req.user.id).map(view),
  }));

  // El cuerpo es el fichero tal cual; se guarda por partes sin cargarlo en memoria.
  r.post('/', async (req, res) => {
    const kind = oneOf(req.query.kind, 'kind', ['image', 'audio']);
    const name = text(String(req.query.name ?? '').slice(0, 120), 'Nombre', { min: 1, max: 120 });
    const maxMb = kind === 'image' ? config.maxImageMb : config.maxAudioMb;
    const free = () => quota(req.user) - usage(db, req.user.id);
    const tooBig = () => new HttpError(413, `El fichero supera el máximo de ${maxMb} MB`);
    const full = () => new HttpError(413, `No cabe: te quedan ${(Math.max(0, free()) / MB).toLocaleString('es', { maximumFractionDigits: 1 })} MB. Borra algo en «Mi cuenta» y vuelve a subirlo`);
    const announced = Number(req.headers['content-length'] || 0);
    if (announced > maxMb * MB) throw tooBig();
    if (announced > free()) throw full();

    const done = slot(req.user);
    const id = newId(), part = path.join(tmp, id);
    let size = 0, head = Buffer.alloc(0);
    const limit = free();
    const meter = new Transform({
      transform(chunk, _e, cb) {
        size += chunk.length;
        if (head.length < 16) head = Buffer.concat([head, chunk]).subarray(0, 16);
        cb(size > maxMb * MB ? tooBig() : size > limit ? full() : null, chunk);
      },
    });
    try {
      await receive(req, meter, fs.createWriteStream(part));
      need(size > 0, 'El fichero está vacío');
      const type = sniff(head);
      need(type?.[0] === kind, kind === 'image' ? 'Formato no admitido. Usa PNG, JPG, WebP o GIF' : 'Formato no admitido. Usa MP3, OGG, M4A, FLAC o WAV', 415);
      db.tx(() => {
        if (size > free()) throw full(); // otra subida simultánea pudo ocupar el hueco
        db.run('INSERT INTO assets VALUES (?,?,?,?,?,?,?)', id, req.user.id, kind, name, type[1], size, now());
        fs.renameSync(part, file(id));
      });
    } catch (e) {
      fs.rmSync(part, { force: true });
      throw e;
    } finally { done(); }
    res.status(201).json(view(db.get('SELECT * FROM assets WHERE id=?', id)));
  });

  const own = (req) => { const a = db.get('SELECT * FROM assets WHERE id=? AND owner_id=?', req.params.id, req.user.id); need(a, 'El fichero no existe', 404); return a; };
  r.patch('/:id', (req, res) => {
    const a = own(req);
    db.run('UPDATE assets SET name=? WHERE id=?', text(req.body.name, 'Nombre', { min: 1, max: 120 }), a.id);
    res.json({ ok: true });
  });
  r.delete('/:id', (req, res) => {
    const a = own(req);
    db.run('DELETE FROM assets WHERE id=?', a.id);
    fs.rmSync(file(a.id), { force: true });
    res.json({ ok: true });
  });

  /** Descarga: el dueño y quien comparte alguna campaña con él. Los iconos y láminas de la aplicación, cualquiera. */
  const media = (req, res) => {
    const plate = plateOf(req.params.id), icon = iconOf(req.params.id);
    if (plate || icon) { res.set({ 'Cache-Control': 'private, max-age=604800', 'Content-Security-Policy': "default-src 'none'; sandbox" }); return res.sendFile(plate ? `detalle/${plate}.webp` : `${icon}.svg`, { root: ICON_DIR, dotfiles: 'allow', cacheControl: false }); }
    const a = db.get('SELECT * FROM assets WHERE id=?', req.params.id);
    const shares = a && (a.owner_id === req.user.id || db.get(`
      SELECT 1 FROM campaigns c WHERE (c.owner_id=?1 OR EXISTS (SELECT 1 FROM members WHERE campaign_id=c.id AND user_id=?1))
        AND (c.owner_id=?2 OR EXISTS (SELECT 1 FROM members WHERE campaign_id=c.id AND user_id=?2)) LIMIT 1`, a.owner_id, req.user.id));
    need(shares, 'El fichero no existe', 404);
    res.set({ 'Content-Type': a.mime, 'Cache-Control': 'private, max-age=604800, immutable', 'Content-Security-Policy': "default-src 'none'; sandbox" });
    res.sendFile(a.id, { root: path.resolve(dir), dotfiles: 'allow', cacheControl: false });
  };
  return { router: r, media, file, free, spool };
}
