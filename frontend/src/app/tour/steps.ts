export type TourId = 'inicio' | 'campana' | 'mapa' | 'mesa-dm' | 'mesa-jugador';
export interface Step {
  title: string; text: string;
  /** Lo que se señala. Sin él, el paso va centrado. Si no está en pantalla, el paso se salta. */
  at?: string;
  /** Pestaña que hay que tener abierta. */
  tab?: string;
  /** Para practicar: valor que cambia cuando la persona lo consigue. */
  goal?: (el: Element | null) => unknown; done?: string;
}
const tab = (id: string) => `[data-tour="${id}"]`;
const rolls = () => document.querySelectorAll('dice-tray ol li b.t').length + (document.querySelector('dice-stage .r') ? 0.5 : 0);

/** El primer paso de cada tutorial es la invitación a seguirlo. */
export const TOURS: Record<TourId, Step[]> = {
  inicio: [
    { title: 'Te damos la bienvenida', text: 'Aquí se juega a rol hablando: la aplicación pone el mapa, las fichas y los dados. ¿Te enseñamos por dónde empezar? Es un momento.' },
    { title: 'Para dirigir', text: 'Crea una campaña y serás su Dungeon Master. Dentro prepararás los escenarios e invitarás a tu grupo.', at: tab('nueva') },
    { title: 'Para jugar', text: 'No crees nada: abre el enlace de invitación que te pase tu Dungeon Master. La campaña aparecerá en esta página.' },
    { title: 'Manual de reglas', text: 'Conjuros, razas, clases y equipo, con buscador. No hace falta estar en una partida.', at: '[aria-label="Manual"]' },
    { title: 'Repetir el tutorial', text: 'Cada pantalla tiene el suyo. Con este botón lo ves otra vez.', at: '[aria-label="Ver el tutorial"]' },
  ],
  campana: [
    { title: 'Tu campaña', text: 'Desde aquí se prepara todo antes de jugar. ¿La recorremos?' },
    { title: 'Escenarios', text: 'Cada lugar de la aventura es un escenario. Dibújalo, pide uno al azar o usa una imagen.', at: tab('nuevo-escenario'), tab: tab('escenarios') },
    { title: 'Invita a tu grupo', text: 'Copia este enlace y pásalo. Quien lo abra crea su cuenta y entra en la campaña.', at: '[aria-label="Enlace de invitación"]', tab: tab('jugadores') },
    { title: 'Personajes', text: 'Cada jugador crea el suyo. Tú puedes preparar aquí PNJ y enemigos, a mano o desde el bestiario.', at: tab('personajes'), tab: tab('personajes') },
    { title: 'Ajustes y copia', text: 'En Ajustes cambias el nombre y la portada, y descargas una copia de la campaña.', at: tab('ajustes'), tab: tab('ajustes') },
    { title: 'A jugar', text: 'Con esto entras en la mesa. Puedes prepararla con calma: los jugadores no ven un escenario hasta que lo muestras.', at: tab('mesa') },
  ],
  mapa: [
    { title: 'Dibuja tu mapa', text: 'Todo se guarda solo y cada trazo se puede deshacer. ¿Hacemos la primera sala?' },
    { title: 'Haz una sala', text: 'Arrastra el dedo o el ratón sobre el mapa. Los muros salen solos. Si dibujas otra encima, se unen.', at: 'mesa-board', goal: () => document.querySelectorAll('map-editor [aria-label="Deshacer"]:not(:disabled)').length, done: '¡Ya tienes una sala!' },
    { title: 'Herramientas', text: 'Suelo, muros, puertas, objetos, rótulos y goma. Elige una y pulsa o arrastra sobre el mapa.', at: 'map-editor .tools' },
    { title: 'Deshacer', text: 'Vuelve atrás tantas veces como quieras.', at: 'map-editor [aria-label="Deshacer"]' },
    { title: '¿Con prisa?', text: 'Pide una mazmorra, una cueva, un bosque o una taberna al azar y retócala.', at: 'map-editor .gen' },
    { title: 'Listo', text: 'Cierra el editor y vuelve a la mesa. Puedes abrirlo otra vez en plena partida.', at: tab('mapa-listo') },
  ],
  'mesa-dm': [
    { title: 'Tu mesa', text: 'Desde aquí diriges la partida. ¿Un recorrido rápido por lo que puedes hacer?' },
    { title: 'Escenario', text: 'Cambia de uno a otro. Moverte por ellos no cambia lo que ven los jugadores.', at: '[aria-label="Escenario"]' },
    { title: 'Mostrar', text: 'Hasta que pulses aquí, el escenario es solo tuyo.', at: tab('mostrar') },
    { title: 'El mapa', text: 'Arrastra una ficha para moverla y el fondo para desplazarte. Mantén pulsado un punto y todos verán dónde señalas.', at: 'mesa-board' },
    { title: 'Dibujar', text: 'Abre el creador de mapas sobre este escenario, también a mitad de partida.', at: '[aria-label="Dibujar el mapa"]' },
    { title: 'Niebla', text: 'Tapa el mapa y ve descubriéndolo. Para que cada jugador vea solo lo que ve su personaje, activa la visión en «Escenario».', at: '[aria-label="Niebla de guerra"]' },
    { title: 'Medir y marcar', text: 'Una regla y las áreas de los conjuros: cono, esfera, cubo y línea.', at: '[aria-label="Medir"]' },
    { title: 'Combate', text: 'Tira la iniciativa de los enemigos y ordena los turnos. Cada jugador ve cuándo le toca.', at: '[aria-label="Iniciar combate"]' },
    { title: 'Fichas', text: 'Añade personajes, PNJ y enemigos. Pulsa una en el mapa para cambiar su vida, sus estados u ocultarla.', at: tab('fichas'), tab: tab('fichas') },
    { title: 'Dados', text: 'Tira a la vista de todos o en secreto.', at: tab('dados'), tab: tab('dados') },
    { title: 'Música y efectos', text: 'Suenan a la vez para todos. Cada uno ajusta su volumen.', at: tab('musica'), tab: tab('musica') },
    { title: 'Notas', text: 'Tus apuntes, que nadie más ve. Aquí también enseñas una imagen a la mesa o compruebas qué ve un jugador.', at: tab('notas'), tab: tab('notas') },
    { title: 'Manual', text: 'Reglas y conjuros sin salir de la mesa. Dentro puedes repetir este recorrido.', at: '[aria-label="Manual"]' },
  ],
  'mesa-jugador': [
    { title: 'Tu sitio en la mesa', text: 'El mapa, tu ficha y tus dados. No hay más. ¿Lo probamos en un momento?' },
    { title: 'Mueve tu ficha', text: 'Esta es la tuya: arrástrala hasta otra casilla. La mesa la verá moverse.', at: '.tk.mine', goal: (el) => (el as SVGElement | null)?.style.transform, done: '¡Eso es!' },
    { title: 'El mapa', text: 'Arrastra el fondo para desplazarte y pellizca para ampliar. Mantén pulsado un punto para señalarlo a los demás.', at: 'mesa-board' },
    { title: '¿Dónde estoy?', text: 'Este botón te lleva a tu ficha.', at: '[aria-label="Buscar mi ficha"]' },
    { title: 'Medir y marcar', text: 'Mide distancias o marca el área de un conjuro. Te dice a quién alcanza.', at: '[aria-label="Medir"]' },
    { title: 'Crea tu personaje', text: 'Cinco pasos con todo propuesto. Si ya tienes tu hoja en PDF, también puedes subirla.', at: tab('crear-personaje'), tab: tab('ficha') },
    { title: 'Mi ficha', text: 'Pulsa cualquier número: te explica de dónde sale y te deja tirarlo.', at: 'sheet-view .stats', tab: tab('ficha') },
    { title: 'Tira un dado', text: 'Pulsa el botón. Todos ven el resultado. En el móvil también puedes tirar sacudiéndolo.', at: tab('tirar'), tab: tab('dados'), goal: rolls, done: '¡Primera tirada hecha!' },
    { title: 'Manual', text: 'Busca un conjuro o una regla y añádelo a tu ficha con un toque. Aquí puedes repetir este recorrido.', at: tab('dudas'), tab: tab('dudas') },
    { title: 'Tu volumen', text: 'La música la pone el Dungeon Master; el volumen, tú. ¡A jugar!', at: '[aria-label="Música y volumen"]' },
  ],
};
