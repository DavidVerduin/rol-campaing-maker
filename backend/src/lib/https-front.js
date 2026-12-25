import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

const WAIT = 10_000;
/** Quien escribe la dirección sin «https://» llega sin cifrar a este puerto: se le lleva a la dirección correcta. */
function redirect(req, res) {
  const host = req.headers.host ?? '';
  if (!/^[\w.:[\]-]+$/.test(host)) { res.writeHead(400).end(); return; }
  res.writeHead(302, { Location: `https://${host}${req.url.startsWith('/') ? req.url : '/'}`, 'Cache-Control': 'no-store', Connection: 'close' }).end();
}

/** Servidor HTTPS que también entiende HTTP en el mismo puerto, solo para redirigir. El primer byte de TLS es siempre 0x16. */
export function createHttpsFront(cert, app) {
  const secure = https.createServer(cert, app), plain = http.createServer(redirect), waiting = new Set();
  const front = net.createServer((s) => {
    const drop = () => s.destroy(), clean = () => waiting.delete(s);
    waiting.add(s); s.setTimeout(WAIT, drop); s.on('error', drop); s.on('close', clean);
    s.once('data', (b) => { s.pause(); clean(); s.setTimeout(0); s.off('timeout', drop); s.unshift(b); (b[0] === 0x16 ? secure : plain).emit('connection', s); process.nextTick(() => s.resume()); });
  });
  front.secure = secure;
  front.closeAllConnections = () => { for (const s of waiting) s.destroy(); secure.closeAllConnections(); plain.closeAllConnections(); };
  return front;
}
