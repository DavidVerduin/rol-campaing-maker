export interface Theme { id: string; name: string; hint: string; light?: boolean; vars: Record<string, string>; }
const T = (id: string, name: string, hint: string, v: string, light = false): Theme => {
  const k = ['felt', 'felt-2', 'felt-3', 'line', 'paper', 'muted', 'brass', 'brass-2', 'brass-ink', 'wine', 'leaf', 'sky', 'violet'], c = v.split(' ');
  return { id, name, hint, light, vars: Object.fromEntries(k.map((n, i) => [n, `#${c[i]}`])) };
};
/** Paletas que elige cada usuario: fondo ×3, línea, texto, texto tenue, acento ×2, tinta sobre acento y cuatro de aviso. Todas cumplen contraste AA (lo comprueba `ambient.spec.ts`). */
export const THEMES: Theme[] = [
  T('tapete', 'Tapete', 'Verde de mesa y latón', '12201d 192b27 213832 34504a f1e9d8 a9bab0 dfab48 ecbc60 1d1605 e87f6b 6dbb85 6fb0d8 b195e0'),
  T('taberna', 'Taberna', 'Madera, cerveza y chimenea', '21160f 2d1f16 3b2a1e 5c4433 f6e8d3 c9b19a f0a045 f9b568 241403 f08a72 93c078 86b9d6 c6a3e0'),
  T('cripta', 'Cripta', 'Piedra fría y luz de luna', '14181f 1d232d 28303d 435064 e9eef5 a9b6c7 8ec5e8 aad7f3 08202f f08a86 7fc7a0 8ec5e8 b9a6ee'),
  T('feerico', 'Bosque feérico', 'Noche azul, rocío y luciérnagas', '15191f 1b2430 243243 3c5468 eef3ea a8bcbb 9be08a b5eda6 0d2408 f58fa0 9be08a 7cc8e8 d3a4f0'),
  T('infierno', 'Infierno', 'Ceniza, sangre y brasas', '1c1012 28171a 372125 5b363b f8e6de caaba4 ff8a4c ffa371 2a0d00 ff8585 9cc07a 90b6dc d3a0dc'),
  T('abismo', 'Abismo', 'Violeta profundo y magia', '16132a 1f1b38 2b254c 493f78 eeeaf9 b3abd0 c9a2ff d9bcff 1f0a3d ff8d9e 7fd0a8 84bdf2 c9a2ff'),
  T('pergamino', 'Pergamino', 'Clara, para jugar a plena luz', 'f3ead7 fbf5e8 e9dcc1 c3ae86 2b2118 5f4f3d 7a4a0c 643a05 fff6e2 a02f20 2a6238 1f5a80 63429a', true),
  T('oceano', 'Océano', 'Agua honda y coral', '0d1b29 132636 1c3548 335673 e8f1f7 a5bdce 55d0c4 7fe0d6 04211f ff948b 7fd09a 7fbff2 bca9f3'),
  T('corte', 'Corte real', 'Terciopelo burdeos y oro', '1f1018 2b1722 3a2230 64405a f8eaef cfaebc e8bb55 f2cd78 251a02 ff9292 8fc98f 92bee8 d3a7ee'),
  T('forja', 'Forja', 'Acero, carbón y metal al rojo', '17191b 212427 2e3236 4f555c efefed b5bac0 ffa445 ffba6e 281500 ff9080 8fca86 8bbde6 c6abec'),
  T('desierto', 'Desierto', 'Arena al anochecer y turquesa', '231a12 30251a 403224 6b563d f8eedb d0b999 62d1c1 89dfd1 05231f f7997f a8ca7b 8ac0e2 cfabe6'),
  T('tinta', 'Tinta', 'Casi negro, el máximo contraste', '0a0a0b 141416 222226 4b4b54 f8f8f8 b8b8c2 ffd84a ffe27a 1f1800 ff8c84 7fd491 82c0f5 c7a6f7'),
  T('nieve', 'Nieve', 'Clara y fría, para jugar de día', 'e9f0f5 f6f9fc dae4ec 9db1c2 1a2632 475968 0d587e 084562 ffffff 9c2a2a 1c5c3b 11557f 5a3c98', true),
];
