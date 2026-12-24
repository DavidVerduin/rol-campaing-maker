export interface Theme { id: string; name: string; hint: string; light?: boolean; vars: Record<string, string>; }
const T = (id: string, name: string, hint: string, v: string, light = false): Theme => {
  const k = ['felt', 'felt-2', 'felt-3', 'line', 'paper', 'muted', 'brass', 'brass-2', 'brass-ink', 'wine', 'leaf', 'sky', 'violet'], c = v.split(' ');
  return { id, name, hint, light, vars: Object.fromEntries(k.map((n, i) => [n, `#${c[i]}`])) };
};
/** Paletas de campaña: fondo ×3, línea, texto, texto tenue, acento ×2, tinta sobre acento y cuatro de aviso. Todas cumplen contraste AA (lo comprueba `ambient.spec.ts`). */
export const THEMES: Theme[] = [
  T('tapete', 'Tapete', 'Verde de mesa y latón', '12201d 192b27 213832 34504a f1e9d8 a9bab0 dfab48 ecbc60 1d1605 e87f6b 6dbb85 6fb0d8 b195e0'),
  T('taberna', 'Taberna', 'Madera, cerveza y chimenea', '21160f 2d1f16 3b2a1e 5c4433 f6e8d3 c9b19a f0a045 f9b568 241403 f08a72 93c078 86b9d6 c6a3e0'),
  T('cripta', 'Cripta', 'Piedra fría y luz de luna', '14181f 1d232d 28303d 435064 e9eef5 a9b6c7 8ec5e8 aad7f3 08202f f08a86 7fc7a0 8ec5e8 b9a6ee'),
  T('feerico', 'Bosque feérico', 'Noche azul, rocío y luciérnagas', '15191f 1b2430 243243 3c5468 eef3ea a8bcbb 9be08a b5eda6 0d2408 f58fa0 9be08a 7cc8e8 d3a4f0'),
  T('infierno', 'Infierno', 'Ceniza, sangre y brasas', '1c1012 28171a 372125 5b363b f8e6de caaba4 ff8a4c ffa371 2a0d00 ff8585 9cc07a 90b6dc d3a0dc'),
  T('abismo', 'Abismo', 'Violeta profundo y magia', '16132a 1f1b38 2b254c 493f78 eeeaf9 b3abd0 c9a2ff d9bcff 1f0a3d ff8d9e 7fd0a8 84bdf2 c9a2ff'),
  T('pergamino', 'Pergamino', 'Clara, para jugar a plena luz', 'f3ead7 fbf5e8 e9dcc1 c3ae86 2b2118 5f4f3d 7a4a0c 643a05 fff6e2 a02f20 2a6238 1f5a80 63429a', true),
];
