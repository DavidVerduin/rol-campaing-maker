import { Sheet } from './model';

// Datos de juego del System Reference Document 5.1 © Wizards of the Coast LLC, licencia CC-BY-4.0. Traducción y resumen propios.
type Row = [name: string, type: string, cr: string, ac: number, hp: number, speed: string, ab: number[], attacks: [string, string, string][], features?: string, size?: number, /** Ataque múltiple: veces que usa cada ataque, en el mismo orden. */ multi?: number[]];
const R: Row[] = [
  ['Araña gigante', 'Bestia grande', '1', 14, 26, '9 m, trepar 9 m', [14, 16, 12, 2, 11, 4], [['Mordisco', '+5', '1d8+3 perforante'], ['Telaraña', '+5', '']], 'Mordisco: salvación de Constitución CD 11 o 2d8 de veneno (mitad si acierta).\nTelaraña (recarga 5-6): el objetivo queda apresado; CD 12 de Fuerza para romperla.', 2],
  ['Bandido', 'Humanoide', '1/8', 12, 11, '9 m', [11, 12, 12, 10, 10, 10], [['Cimitarra', '+3', '1d6+1 cortante'], ['Ballesta ligera', '+3', '1d8+1 perforante']]],
  ['Dragón rojo joven', 'Dragón grande', '10', 18, 178, '12 m, volar 24 m', [23, 10, 21, 14, 11, 19], [['Mordisco', '+10', '2d10+6 perforante'], ['Garra', '+10', '2d6+6 cortante'], ['Aliento de fuego', '', '16d6 fuego']], 'Ataque múltiple: un mordisco y dos garras.\nAliento de fuego (recarga 5-6): cono de 9 m, salvación de Destreza CD 17 para la mitad.\nInmune al fuego.', 2, [1, 2]],
  ['Esqueleto', 'No muerto', '1/4', 13, 13, '9 m', [10, 14, 15, 6, 8, 5], [['Espada corta', '+4', '1d6+2 perforante'], ['Arco corto', '+4', '1d6+2 perforante']], 'Vulnerable al daño contundente. Inmune al veneno.'],
  ['Gnoll', 'Humanoide', '1/2', 15, 22, '9 m', [14, 12, 11, 6, 10, 7], [['Lanza', '+4', '1d6+2 perforante'], ['Mordisco', '+4', '1d4+2 perforante']], 'Desenfreno: si reduce a alguien a 0 PG, se mueve la mitad y muerde como acción adicional.'],
  ['Goblin', 'Humanoide pequeño', '1/4', 15, 7, '9 m', [8, 14, 10, 10, 8, 8], [['Cimitarra', '+4', '1d6+2 cortante'], ['Arco corto', '+4', '1d6+2 perforante']], 'Escapada ágil: Destrabarse o Esconderse como acción adicional. Sigilo +6.'],
  ['Guardia', 'Humanoide', '1/8', 16, 11, '9 m', [13, 12, 12, 10, 11, 10], [['Lanza', '+3', '1d6+1 perforante']]],
  ['Hobgoblin', 'Humanoide', '1/2', 18, 11, '9 m', [13, 12, 12, 10, 10, 9], [['Espada larga', '+3', '1d8+1 cortante'], ['Arco largo', '+3', '1d8+1 perforante']], 'Ventaja marcial: una vez por turno, +2d6 si un aliado está a 1,5 m del objetivo.'],
  ['Kóbold', 'Humanoide pequeño', '1/8', 12, 5, '9 m', [7, 15, 9, 8, 7, 8], [['Daga', '+4', '1d4+2 perforante'], ['Honda', '+4', '1d4+2 contundente']], 'Tácticas de manada: ventaja si un aliado está a 1,5 m del objetivo. Desventaja a la luz del sol.'],
  ['Lobo', 'Bestia', '1/4', 13, 11, '12 m', [12, 15, 12, 3, 12, 6], [['Mordisco', '+4', '2d4+2 perforante']], 'Mordisco: salvación de Fuerza CD 11 o derribado.\nTácticas de manada.'],
  ['Minotauro', 'Monstruosidad grande', '3', 14, 76, '12 m', [18, 11, 16, 6, 16, 9], [['Gran hacha', '+6', '2d12+4 cortante'], ['Cornada', '+6', '2d8+4 perforante']], 'Carga: si avanza 3 m en línea recta y acierta la cornada, +2d8 y salvación de Fuerza CD 14 o empujado y derribado.\nTemerario: puede atacar con ventaja, pero le atacan con ventaja.', 2],
  ['Necrófago', 'No muerto', '1', 12, 22, '9 m', [13, 15, 10, 7, 10, 6], [['Mordisco', '+2', '2d6+2 perforante'], ['Garras', '+4', '2d4+2 cortante']], 'Garras: salvación de Constitución CD 10 o paralizado 1 minuto (no afecta a elfos ni a no muertos).'],
  ['Ogro', 'Gigante grande', '2', 11, 59, '12 m', [19, 8, 16, 5, 7, 7], [['Gran garrote', '+6', '2d8+4 contundente'], ['Jabalina', '+6', '2d6+4 perforante']], '', 2],
  ['Orco', 'Humanoide', '1/2', 13, 15, '9 m', [16, 12, 16, 7, 11, 10], [['Gran hacha', '+5', '1d12+3 cortante'], ['Jabalina', '+5', '1d6+3 perforante']], 'Agresivo: como acción adicional, se mueve hacia un enemigo que vea.'],
  ['Osgo', 'Humanoide', '1', 16, 27, '9 m', [15, 14, 13, 8, 11, 9], [['Maza de armas', '+4', '2d8+2 perforante'], ['Jabalina', '+4', '2d6+2 perforante']], 'Ataque sorpresa: +2d6 si sorprende al objetivo en el primer asalto. Sigilo +6.'],
  ['Osobúho', 'Monstruosidad grande', '3', 13, 59, '12 m', [20, 12, 17, 3, 12, 7], [['Pico', '+7', '1d10+5 perforante'], ['Garras', '+7', '2d8+5 cortante']], 'Ataque múltiple: un pico y unas garras.', 2, [1, 1]],
  ['Rata gigante', 'Bestia pequeña', '1/8', 12, 7, '9 m', [7, 15, 11, 2, 10, 4], [['Mordisco', '+4', '1d4+2 perforante']], 'Tácticas de manada.'],
  ['Sectario', 'Humanoide', '1/8', 12, 9, '9 m', [11, 12, 10, 10, 11, 10], [['Cimitarra', '+3', '1d6+1 cortante']], 'Ventaja en salvaciones contra ser hechizado o asustado.'],
  ['Trol', 'Gigante grande', '5', 15, 84, '9 m', [18, 13, 20, 7, 9, 7], [['Mordisco', '+7', '1d6+4 perforante'], ['Garra', '+7', '2d6+4 cortante']], 'Ataque múltiple: un mordisco y dos garras.\nRegeneración: recupera 10 PG al empezar su turno, salvo que haya recibido ácido o fuego.', 2, [1, 2]],
  ['Zombi', 'No muerto', '1/4', 8, 22, '6 m', [13, 6, 16, 3, 6, 5], [['Golpe', '+3', '1d6+1 contundente']], 'Entereza de no muerto: al caer a 0 PG, salvación de Constitución CD 5 + daño para quedar a 1 PG (salvo daño radiante o crítico).'],
];
export const BESTIARY = R.map(([name, race, cr, ac, hp, speed, ab, atk, features = '', size = 1, multi = []]) => ({
  name, size, icon: `ico:${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll(' ', '-')}`, sheet: { race, cr, ac, speed, features, level: 1, hp: { value: hp, max: hp, temp: 0 }, hitDice: { value: 0, max: 0, die: 8 }, abilities: { str: ab[0], dex: ab[1], con: ab[2], int: ab[3], wis: ab[4], cha: ab[5] }, multi: multi.reduce((a, b) => a + b, 0) || 1, attacks: atk.map(([n, bonus, damage], i) => ({ name: n, bonus, damage, notes: '', times: multi[i] ?? 0 })) } as Partial<Sheet>,
}));
