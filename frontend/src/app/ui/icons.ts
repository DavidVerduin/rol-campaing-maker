import { BESTIARY } from '../sheet/bestiary';

/** Iconos que trae la aplicación (backend/src/icons). Se usan como una imagen más: su identificador vale donde vale el de un medio. */
const list = (l: string[][]) => l.map(([id, name]) => ({ id: `ico:${id}`, name }));
export const PC_ICONS = list([['barbaro', 'Bárbaro'], ['bardo', 'Bardo'], ['brujo', 'Brujo'], ['clerigo', 'Clérigo'], ['druida', 'Druida'], ['explorador', 'Explorador'], ['guerrero', 'Guerrero'], ['hechicero', 'Hechicero'], ['mago', 'Mago'], ['monje', 'Monje'], ['paladin', 'Paladín'], ['picaro', 'Pícaro']]);
export const GENERIC = 'ico:generico';
/** La lámina grande de un icono. */
export const plate = (icon: string) => icon.replace('ico:', 'det:');
export const ALL_ICONS = [...BESTIARY.map((b) => ({ id: b.icon, name: b.name })), { id: GENERIC, name: 'Genérico' }, ...PC_ICONS];
