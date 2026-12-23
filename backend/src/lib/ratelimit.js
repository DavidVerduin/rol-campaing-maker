/** Ventana deslizante en memoria. hit() cuenta un intento; blocked() dice cuántos segundos faltan (0 = libre). */
export function createLimiter({ max, windowMs, now = Date.now }) {
  const hits = new Map();
  const recent = (key) => {
    const list = (hits.get(key) || []).filter((t) => t > now() - windowMs);
    if (list.length) hits.set(key, list); else hits.delete(key);
    return list;
  };
  const timer = setInterval(() => { for (const k of [...hits.keys()]) recent(k); }, windowMs);
  timer.unref();
  return {
    blocked(key) {
      const l = recent(key);
      return l.length >= max ? Math.ceil((l[l.length - max] + windowMs - now()) / 1000) : 0;
    },
    hit(key) { hits.set(key, [...recent(key), now()]); },
    reset(key) { hits.delete(key); },
  };
}
