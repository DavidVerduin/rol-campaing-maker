import { diceIn, mod, prof, sg, type Attack, type Sheet } from '../sheet/model';

/** Armas, armaduras y equipo del SRD 5.1 (CC-BY-4.0). nombre|daño|tipo|m=marcial s=sencilla|r=a distancia|alcance|propiedades|precio */
const W = `Garrote|1d4|contundente|s||||ligera|1 pp
Daga|1d4|perforante|s||6/18 m||sutil, ligera, arrojadiza|2 po
Garrote grande|1d8|contundente|s||||a dos manos|2 pp
Hacha de mano|1d6|cortante|s||6/18 m||ligera, arrojadiza|5 po
Jabalina|1d6|perforante|s||9/36 m||arrojadiza|5 pp
Martillo ligero|1d4|contundente|s||6/18 m||ligera, arrojadiza|2 po
Maza|1d6|contundente|s|||||5 po
Bastón|1d6|contundente|s|||1d8|versátil|2 pp
Hoz|1d4|cortante|s||||ligera|1 po
Lanza|1d6|perforante|s||6/18 m|1d8|arrojadiza, versátil|1 po
Ballesta ligera|1d8|perforante|s|r|24/96 m||munición, recarga, a dos manos|25 po
Dardo|1d4|perforante|s|r|6/18 m||sutil, arrojadiza|5 pc
Arco corto|1d6|perforante|s|r|24/96 m||munición, a dos manos|25 po
Honda|1d4|contundente|s|r|9/36 m||munición|1 pp
Hacha de batalla|1d8|cortante|m|||1d10|versátil|10 po
Mangual|1d8|contundente|m|||||10 po
Guja|1d10|cortante|m||||pesada, alcance 3 m, a dos manos|20 po
Hacha a dos manos|1d12|cortante|m||||pesada, a dos manos|30 po
Espadón|2d6|cortante|m||||pesada, a dos manos|50 po
Alabarda|1d10|cortante|m||||pesada, alcance 3 m, a dos manos|20 po
Lanza de caballería|1d12|perforante|m||||alcance 3 m, desventaja a menos de 1,5 m, a dos manos si no vas montado|10 po
Espada larga|1d8|cortante|m|||1d10|versátil|15 po
Mazo|2d6|contundente|m||||pesada, a dos manos|10 po
Lucero del alba|1d8|perforante|m|||||15 po
Pica|1d10|perforante|m||||pesada, alcance 3 m, a dos manos|5 po
Estoque|1d8|perforante|m||||sutil|25 po
Cimitarra|1d6|cortante|m||||sutil, ligera|25 po
Espada corta|1d6|perforante|m||||sutil, ligera|10 po
Tridente|1d6|perforante|m||6/18 m|1d8|arrojadiza, versátil|5 po
Pico de guerra|1d8|perforante|m|||||5 po
Martillo de guerra|1d8|contundente|m|||1d10|versátil|15 po
Látigo|1d4|cortante|m||||sutil, alcance 3 m|2 po
Cerbatana|1|perforante|m|r|7,5/30 m||munición, recarga|10 po
Ballesta de mano|1d6|perforante|m|r|9/36 m||munición, ligera, recarga|75 po
Ballesta pesada|1d10|perforante|m|r|30/120 m||munición, pesada, recarga, a dos manos|50 po
Arco largo|1d8|perforante|m|r|45/180 m||munición, pesada, a dos manos|50 po
Red|0||m|r|1,5/4,5 m||arrojadiza, apresa a criaturas grandes o menores (Fuerza CD 10 para soltarse)|1 po`;
export interface Weapon { name: string; damage: string; type: string; martial: boolean; ranged: boolean; range: string; two: string; props: string; price: string; }
export const WEAPONS: Weapon[] = W.split('\n').map((l) => { const [name, damage, type, k, r, range, two, props, price] = l.split('|'); return { name, damage, type, martial: k === 'm', ranged: r === 'r', range, two, props, price }; });

export interface Armor { name: string; kind: string; ac: number; dex: number; str: number; loud: boolean; price: string; }
export const ARMORS: Armor[] = `Acolchada|Ligera|11|9|0|1|5 po
Cuero|Ligera|11|9|0||10 po
Cuero tachonado|Ligera|12|9|0||45 po
Pieles|Media|12|2|0||10 po
Camisa de malla|Media|13|2|0||50 po
Cota de escamas|Media|14|2|0|1|50 po
Coraza|Media|14|2|0||400 po
Media armadura|Media|15|2|0|1|750 po
Cota de anillas|Pesada|14|0|0|1|30 po
Cota de malla|Pesada|16|0|13|1|75 po
Bandas|Pesada|17|0|15|1|200 po
Placas|Pesada|18|0|15|1|1.500 po`.split('\n').map((l) => { const [name, kind, ac, dex, str, loud, price] = l.split('|'); return { name, kind, ac: +ac, dex: +dex, str: +str, loud: !!loud, price }; });

export const GEAR: { n: string; d: string; p: string }[] = `Poción de curación|Bebida o dada con una acción, cura 2d4+2.|50 po
Antorcha|6 m de luz intensa y 6 m más de luz tenue durante una hora. Como arma, 1 de daño de fuego.|1 pc
Linterna con capucha|9 m de luz intensa y 9 m más de luz tenue durante seis horas por frasco de aceite. Se puede tapar.|5 po
Linterna de ojo de buey|Cono de 18 m de luz intensa y 18 m más de luz tenue.|10 po
Aceite|Combustible. Derramado y encendido, 5 de daño de fuego.|1 pp
Ácido|Lanzado a 6 m como ataque a distancia improvisado: 2d6 de ácido.|25 po
Fuego de alquimista|Lanzado a 6 m: 1d4 de fuego cada turno hasta apagarlo con Destreza CD 10.|50 po
Agua bendita|Lanzada a 6 m: 2d6 radiante contra infernales y muertos vivientes.|25 po
Antitoxina|Ventaja en salvaciones contra veneno durante una hora.|50 po
Veneno básico|En un arma, durante 1 minuto: 1d4 de veneno si falla Constitución CD 10.|100 po
Abrojos|Quien cruce la zona salva con Destreza CD 15 o se detiene y sufre 1 de daño.|1 po
Rodamientos|Quien cruce la zona salva con Destreza CD 10 o cae derribado.|1 po
Trampa de caza|Destreza CD 13 o 1d4 perforante y queda sujeto. Fuerza CD 13 para soltarse.|5 po
Cuerda de cáñamo (15 m)|Aguanta mucho peso. Se rompe con Fuerza CD 17.|1 po
Cuerda de seda (15 m)|Más ligera. Se rompe con Fuerza CD 17.|10 po
Garfio|Para trepar con una cuerda.|2 po
Palanca|Ventaja en Fuerza cuando sirva hacer palanca.|2 po
Escalera (3 m)|Para subir o salvar un foso.|1 pp
Piqueta de minero|Para abrirse paso en la roca.|2 po
Ariete portátil|+4 a Fuerza para derribar puertas, y ventaja si alguien ayuda.|4 po
Herramientas de ladrón|Para abrir cerraduras y desactivar trampas.|25 po
Útiles de curandero|Diez usos: estabilizas a un moribundo sin tirar.|5 po
Útiles de herboristería|Para reconocer plantas y preparar pociones de curación.|5 po
Útiles de escalada|Te aseguras: no caes más de 7,5 m.|25 po
Útiles de disfraz|Para cambiar tu aspecto.|25 po
Cerradura|Se abre con su llave o con Destreza CD 15.|10 po
Grilletes|Escapar pide Destreza CD 20; romperlos, Fuerza CD 20.|2 po
Catalejo|Lo lejano se ve el doble de grande.|1.000 po
Tienda para dos|Refugio de lona.|2 po
Raciones (1 día)|Comida seca para viajar.|5 pp
Odre|Dos litros de agua.|2 pp
Foco arcano|Sustituye a los materiales sin precio de los conjuros.|10 po
Símbolo sagrado|Foco de clérigos y paladines.|5 po
Libro de conjuros|Imprescindible para el mago. Cien páginas.|50 po
Equipo de explorador|Mochila, saco de dormir, útiles de comer, yesquero, 10 antorchas, 10 raciones, odre y cuerda.|10 po
Equipo de mazmorra|Mochila, palanca, martillo, 10 pitones, 10 antorchas, yesquero, 10 raciones, odre y cuerda.|12 po`.split('\n').map((l) => { const [n, d, p] = l.split('|'); return { n, d, p }; });

const plus = (n: number) => (n ? (n < 0 ? `${n}` : `+${n}`) : '');
/** Ataque listo para la hoja, con sus números de ahora. Las sutiles usan la mejor entre Fuerza y Destreza. */
export function weaponAttack(w: Weapon, s: Sheet, proficient = true): Attack {
  const str = mod(s.abilities.str), dex = mod(s.abilities.dex), a = w.props.includes('sutil') ? Math.max(str, dex) : w.ranged ? dex : str;
  return { name: w.name, bonus: sg(a + (proficient ? prof(s) : 0)).replace('−', '-'), damage: diceIn(w.damage) ? `${w.damage}${plus(a)} ${w.type}` : w.type ? `1 ${w.type}` : '', notes: [w.range && `Alcance ${w.range}`, w.two && `${w.two} a dos manos`, w.props].filter(Boolean).join(' · ') };
}
/** Golpe de monje: usa la mejor entre Fuerza y Destreza. */
export const FIST: Weapon = { name: 'Golpe sin armas', damage: '1d4', type: 'contundente', martial: false, ranged: false, range: '', two: '', props: 'sutil', price: '' };
export const armorClass = (a: Armor, s: Sheet) => a.ac + Math.min(a.dex, a.dex ? mod(s.abilities.dex) : 0);
