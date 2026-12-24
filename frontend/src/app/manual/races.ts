import type { Ability } from '../sheet/model';

/** Razas del SRD 5.1 (CC-BY-4.0), cada una con la subraza que trae el SRD. Textos propios. */
export interface Trait { name: string; text: string; }
export interface Race { id: string; name: string; hook: string; bonus: Partial<Record<Ability, number>>; free?: number; speed: number; small?: boolean; dark: number; languages: string; traits: Trait[]; }
const dark: Trait = { name: 'Visión en la oscuridad', text: 'Ves hasta 18 m en la oscuridad, en tonos grises.' };
const fey: Trait = { name: 'Linaje feérico', text: 'Ventaja en las salvaciones contra ser hechizado. La magia no puede dormirte.' };

export const RACES: Race[] = [
  { id: 'dwarf', name: 'Enano de las colinas', hook: 'Resistente y tozudo. Aguanta golpes y venenos mejor que nadie.', bonus: { con: 2, wis: 1 }, speed: 7.5, dark: 18, languages: 'Común y enano', traits: [dark,
    { name: 'Resistencia enana', text: 'Ventaja en las salvaciones contra veneno y resistencia al daño de veneno.' }, { name: 'Dureza enana', text: 'Un punto de vida más por cada nivel.' },
    { name: 'Entrenamiento de combate', text: 'Competencia con hacha de batalla, hacha de mano, martillo ligero y martillo de guerra.' }, { name: 'Afinidad con la piedra', text: 'Doble competencia en Historia sobre el origen de obras de piedra.' }, { name: 'Artesano', text: 'Competencia con herramientas de herrero, cervecero o albañil.' }, { name: 'Paso firme', text: 'La armadura pesada no reduce tu velocidad.' }] },
  { id: 'elf', name: 'Alto elfo', hook: 'Ágil y culto. Buenos sentidos y algo de magia desde el principio.', bonus: { dex: 2, int: 1 }, speed: 9, dark: 18, languages: 'Común, élfico y uno a elegir', traits: [dark, fey,
    { name: 'Sentidos agudos', text: 'Competencia en Percepción.' }, { name: 'Trance', text: 'En vez de dormir, meditas cuatro horas.' }, { name: 'Truco de mago', text: 'Conoces un truco de mago. Usa Inteligencia.' }, { name: 'Armas élficas', text: 'Competencia con espada larga, espada corta, arco corto y arco largo.' }] },
  { id: 'halfling', name: 'Mediano pies ligeros', hook: 'Pequeño, valiente y con una suerte increíble.', bonus: { dex: 2, cha: 1 }, speed: 7.5, small: true, dark: 0, languages: 'Común y mediano', traits: [
    { name: 'Suerte', text: 'Si sacas un 1 en el d20 de un ataque, prueba o salvación, repites el dado.' }, { name: 'Valiente', text: 'Ventaja en las salvaciones contra ser asustado.' }, { name: 'Agilidad mediana', text: 'Puedes pasar por el espacio de criaturas más grandes que tú.' }, { name: 'Sigiloso por naturaleza', text: 'Puedes esconderte detrás de una criatura más grande que tú.' }] },
  { id: 'human', name: 'Humano', hook: 'Versátil. Un poco mejor en todo: vale para cualquier clase.', bonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, speed: 9, dark: 0, languages: 'Común y uno a elegir', traits: [{ name: 'Versatilidad', text: 'Un punto más en todas las características.' }] },
  { id: 'dragonborn', name: 'Dracónido', hook: 'Fuerte y orgulloso, con el aliento de un dragón.', bonus: { str: 2, cha: 1 }, speed: 9, dark: 0, languages: 'Común y dracónico', traits: [
    { name: 'Linaje dracónico', text: 'Eliges un tipo de dragón. Decide el daño y la forma de tu aliento.' }, { name: 'Aliento', text: 'Con una acción: 2d6 de daño en la zona (3d6 a nivel 6, 4d6 a nivel 11, 5d6 a nivel 16). Salvación contra 8 + Constitución + competencia, mitad si la superan. Se recupera con un descanso corto o largo.' }, { name: 'Resistencia al daño', text: 'Resistencia al daño de tu tipo de dragón.' }] },
  { id: 'gnome', name: 'Gnomo de las rocas', hook: 'Curioso e ingenioso. Difícil de engañar con magia.', bonus: { int: 2, con: 1 }, speed: 7.5, small: true, dark: 18, languages: 'Común y gnomo', traits: [dark,
    { name: 'Astucia gnoma', text: 'Ventaja en las salvaciones de Inteligencia, Sabiduría y Carisma contra la magia.' }, { name: 'Saber de artífice', text: 'Doble competencia en Historia sobre objetos mágicos, alquímicos o mecánicos.' }, { name: 'Manitas', text: 'Construyes juguetes mecánicos, cajas de música o encendedores con una hora y 10 po.' }] },
  { id: 'halfelf', name: 'Semielfo', hook: 'Carismático y adaptable, entre dos mundos.', bonus: { cha: 2 }, free: 2, speed: 9, dark: 18, languages: 'Común, élfico y uno a elegir', traits: [dark, fey, { name: 'Dos talentos', text: 'Un punto más en otras dos características.' }, { name: 'Versátil con habilidades', text: 'Competencia en dos habilidades a tu elección.' }] },
  { id: 'halforc', name: 'Semiorco', hook: 'Feroz. Cuando debería caer, sigue en pie.', bonus: { str: 2, con: 1 }, speed: 9, dark: 18, languages: 'Común y orco', traits: [dark,
    { name: 'Amenazador', text: 'Competencia en Intimidación.' }, { name: 'Aguante incansable', text: 'Una vez por descanso largo, si caes a 0 de vida te quedas con 1.' }, { name: 'Ataques salvajes', text: 'En un crítico cuerpo a cuerpo tiras un dado de daño del arma más.' }] },
  { id: 'tiefling', name: 'Tiflin', hook: 'Sangre infernal: resistente al fuego y con magia propia.', bonus: { cha: 2, int: 1 }, speed: 9, dark: 18, languages: 'Común e infernal', traits: [dark,
    { name: 'Resistencia infernal', text: 'Resistencia al daño de fuego.' }, { name: 'Legado infernal', text: 'Conoces el truco Taumaturgia. A nivel 3 lanzas Reprensión infernal (nivel 2) y a nivel 5 Oscuridad, una vez cada una por descanso largo. Usa Carisma.' }] },
];
/** Linaje del dracónido: tipo de daño, forma del aliento y salvación. */
export const DRAGONS = [
  { name: 'Azul', type: 'relámpago', shape: 'línea de 9 m', save: 'Destreza' }, { name: 'Blanco', type: 'frío', shape: 'cono de 4,5 m', save: 'Constitución' }, { name: 'Bronce', type: 'relámpago', shape: 'línea de 9 m', save: 'Destreza' }, { name: 'Cobre', type: 'ácido', shape: 'línea de 9 m', save: 'Destreza' }, { name: 'Negro', type: 'ácido', shape: 'línea de 9 m', save: 'Destreza' },
  { name: 'Oro', type: 'fuego', shape: 'cono de 4,5 m', save: 'Destreza' }, { name: 'Oropel', type: 'fuego', shape: 'línea de 9 m', save: 'Destreza' }, { name: 'Plata', type: 'frío', shape: 'cono de 4,5 m', save: 'Constitución' }, { name: 'Rojo', type: 'fuego', shape: 'cono de 4,5 m', save: 'Destreza' }, { name: 'Verde', type: 'veneno', shape: 'cono de 4,5 m', save: 'Constitución' },
];
