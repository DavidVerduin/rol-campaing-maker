import { Worker } from 'node:worker_threads';
import { HttpError, need } from '../lib/util.js';

/** Lee el PDF en un hilo aparte con límite de memoria y tiempo: un fichero malicioso no bloquea la aplicación. */
export async function importPdf(buf, { timeoutMs = 10_000 } = {}) {
  need(buf.subarray(0, 1024).includes('%PDF-'), 'El fichero no es un PDF', 415);
  const w = new Worker(new URL('./worker.js', import.meta.url), { workerData: buf, resourceLimits: { maxOldGenerationSizeMb: 256 }, stderr: true, stdout: true });
  let timer;
  try {
    const r = await new Promise((ok, ko) => {
      timer = setTimeout(() => ko(new Error('timeout')), timeoutMs);
      w.once('message', ok); w.once('error', ko); w.once('exit', () => ko(new Error('exit')));
    }).catch(() => { throw new HttpError(422, 'No se ha podido leer el PDF. Rellena la ficha a mano'); });
    need(r.total, 'Este PDF no tiene campos de formulario (es una imagen o está «aplanado»). Rellena la ficha a mano', 422);
    need(r.found >= 3, 'No se reconocen los campos de este PDF. Usa la hoja oficial de 5e o rellena la ficha a mano', 422);
    return { name: r.name, sheet: r.sheet, found: r.found };
  } finally { clearTimeout(timer); w.terminate(); }
}
