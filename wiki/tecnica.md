# Rol Campaign Maker — Técnica

## Piezas
| Pieza | Con qué |
|---|---|
| Servidor | Node 22, Express 5, SQLite nativo (`node:sqlite`), WebSocket (`ws`) |
| Web | Angular 22; tablero en SVG; dados con three.js, que se carga al tirar por primera vez |
| Despliegue | Un contenedor de solo lectura, sin capacidades, con un volumen para datos y medios |

## Cómo funciona el tiempo real
- Los cambios se guardan por HTTP. El servidor emite un evento y el WebSocket envía **a cada persona su versión**.
- `backend/src/realtime/view.js` decide qué ve cada uno. Notas, fichas ocultas o bajo la niebla y hojas de enemigos no salen del servidor hacia un jugador.
- Mover fichas, señalar y tirar dados van directos por WebSocket. Si un arrastre se abandona o se corta la conexión, el servidor avisa (`undrag`) para que nadie vea la ficha a medio camino.
- La página de la campaña abre otro WebSocket (`/ws?lista`) que solo recibe la lista de jugadores. Quien la mira no figura como conectado en la mesa.
- Si se corta la conexión, el navegador se reconecta y recibe el estado completo.

## Mapas dibujados
- Un mapa son datos (unos KB), no una imagen: terreno por casillas, muros en los bordes y objetos. Formato y validación en `backend/src/design.js`.
- El navegador lo pinta en un canvas (`design-draw.ts`). Cada acabado es una función que tiñe todos los colores.
- El jugador recibe las puertas secretas como muro, y no recibe los objetos del DM ni las casillas bajo la niebla.

## Contadores de las fichas
- `mesa/gauges.ts` calcula el anillo y los círculos según el zoom: nunca bajan de un grosor mínimo en pantalla y el número desaparece si no cabe.
- Va en el anillo el contador que se llame «Vida», «PV», «PG», «HP» o «Salud». Los demás van siempre en círculos, aunque no haya vida.

## Ataques
- El navegador solo dice con qué ataque y a quién. `backend/src/attack.js` lee de la base el bono, el daño, los rasgos y la CA, tira todo y lo guarda como una sola tirada con una lista `hits`.
- `rollFor`, en `view.js`, quita al jugador la CA, la vida restada y, si no veía al objetivo, su nombre. Sigue sabiendo si acierta y con cuánto.
- El daño queda apuntado en la tirada hasta que el DM lo confirma. Se guarda lo que se quitó de verdad (vida, vida temporal y si gastó Aguante) para deshacerlo tal cual. Repetir la orden no resta dos veces.
- La hoja tiene `multi` (ataques por acción) y cada ataque `times` (cuántas veces entra en el ataque múltiple de una criatura).
- `fx`, en un ataque, es su efecto: `save` (característica, o vacío), `dc`, `damage`, `half` y `state`. Al acertar, el servidor tira la salvación con la hoja del objetivo y lo guarda en el golpe: `save` (con `ok`) y `more` (lo añadido). En un crítico, el daño añadido se dobla solo si no depende de una salvación.
- Un ataque sin bono pero con salvación (`area`) admite hasta 20 objetivos. El daño se tira una vez y va igual en todos los golpes; de la salvación de cada uno depende si lo recibe entero, a la mitad o nada.
- Sin hoja, `save.ok` queda en `null` y el DM responde con el mensaje `damage` y `save: true` o `false`. Hasta entonces no se aplica nada de ese golpe, y al responder se aplica todo a la vez.
- Al jugador le llegan el dado y el resultado. El total, solo si el objetivo es un personaje; la CD, nunca.
- La migración `023` pone los efectos en las criaturas del bestiario que siguen como vinieron. Si se cambia uno en `bestiary.ts`, las ya creadas necesitan otra migración.
- Quedan fuera las resistencias, los efectos de varios turnos y los conjuros: eso lo sigue decidiendo la mesa.

## Iconos
- Están en `backend/src/icons/`, con su autoría en `LICENCIA.md` (game-icons.net, CC BY 3.0). Se sirven por la misma ruta que los medios, con el identificador `ico:nombre`: quien pinta una imagen no nota la diferencia.
- En la base van en la columna `icon`; `image_id` solo admite medios subidos y, si lo hay, manda.
- Añadir uno: el SVG en esa carpeta, su fila en `LICENCIA.md` y su nombre en `frontend/src/app/ui/icons.ts`. El de una criatura del bestiario se llama como ella, sin tildes y con guiones.

## Imagen de detalle
- Cada icono tiene su lámina en `backend/src/icons/detalle/`, con el identificador `det:nombre`. Son dibujos propios: los genera `scripts/laminas.mjs` y se guardan ya convertidos a WebP, porque en SVG el navegador se atascaba con varios en pantalla.
- `detailRef`, en `icons.js`, decide cuál toca: la elegida; si no, la imagen de la ficha; si tampoco hay, la lámina de su icono, la de su clase o la genérica. Nunca falta. En la base solo se guarda la elegida (`detail_id` o `detail_icon`).
- Una ficha de PNJ o enemigo usa la de su hoja mientras tenga la misma imagen que ella. Si el DM le cambia la imagen, es un disfraz y la de la hoja no se envía.

## Historial del combate
- `backend/src/history.js`. Las acciones no se apuntan a mano: `act` mira el estado del escenario antes y después, y guarda la diferencia en la tabla `history`. Por eso sirve igual para un ataque, un turno o un cambio de vida.
- Se guardan diferencias y no copias: al deshacer se suma o se resta lo que cambió, sin pisar lo que el jugador haya tocado en su hoja mientras tanto. Lo que un jugador cambia en su propia hoja no se apunta.
- El daño y los estados que el DM confirma después se añaden al ataque que los causó: atacar y aplicar es un solo paso.
- Relanzar repite la orden original en nombre de quien la dio. Las tiradas deshechas llevan `undone` y no se les puede restar daño.
- El historial solo le llega al DM y se borra al terminar el combate.

## Combate fácil
- Es el campo `easy` de la campaña. Se copia al combate al empezarlo, así que cambiar el ajuste no altera un combate a medias.
- Al empezar, `wait` indica que falta la iniciativa. `PATCH /scenes/:id/combat {roll: true}` tira la de todos con el bono y los rasgos de cada hoja, y avisa con el mensaje `initiative`.
- `initiativeFor` quita los dados de quienes el jugador no ve: contarlos delataría a los ocultos. El mensaje sale antes que el escenario ya ordenado, y el navegador guarda el orden anterior (`Mesa.hold`) hasta que paran los dados.
- Los dados siguen sin física. En `sector.ts` cada uno recorre una línea recta que se dobla en las paredes de su sector y termina en el centro, así que no puede salirse.
- En el móvil salen 12 dados y en PC, 20; el resto va directo a la barra.
- `aim` guarda en el combate a quién apunta quien tiene el turno. Lo envía el navegador con el mensaje `target`; solo se acepta de quien tiene el turno o del DM, y a cada jugador le llegan únicamente los objetivos que ve. Se borra al pasar turno.
- `POST /scenes/:id/combat/end-turn {turn}` pasa el turno. El DM puede siempre y un jugador solo en el suyo. `turn` es el turno que termina: si ya ha pasado, responde 409.
- `turn-duel` enseña a los dos y no recoge toques. El panel del DM (`mesa-fighters`) usa la ficha seleccionada como hoja abierta; el del jugador es la misma `sheet-view` con `simple`.
- Un ataque llega con `steps`: el servidor lo resuelve y resta el daño de una vez, y `strike-stage` lo cuenta por pasos. La tirada sale antes que la vida ya restada; `Mesa.veil` guarda lo que se estaba enseñando de cada objetivo y `Mesa.unveil` lo baja golpe a golpe. El registro espera a que termine.
- Con `steps`, `rollFor` deja pasar la ficha del objetivo y la de quien ataca solo a quien las ve; si no ve al atacante, el nombre se cambia por «Alguien que no ves».
- Tras el golpe, la secuencia sigue con la salvación y lo que añada el ataque. `Mesa.wound` baja la vida de la primera parte sin dar el golpe por contado. En un área, el daño rueda una vez y después se cuenta cada objetivo.
- Sin CA conocida la secuencia se para hasta que el DM responde con el mensaje `damage` de siempre.

## Diálogos
- Un diálogo es un escenario con `kind = 'talk'`. Las fichas son los participantes, `map_id` es el fondo y `speaker`, la ficha que habla. Así comparte lista, orden, notas, música, duplicado y copia con los mapas.
- El servidor rechaza en un diálogo la niebla, el dibujo y el combate. Cada personaje entra una vez y caben doce.
- Aquí la ficha sigue a la hoja también en los PNJ y enemigos: si cambia el nombre o la imagen, cambia en la conversación.
- Si habla alguien oculto, el jugador recibe `speakerId` vacío.
- `talk-fit.ts` calcula las columnas que dejan los retratos lo más grandes posible sin salirse.

## Visión
- `backend/src/vision.js` calcula qué fichas ve cada jugador: línea de visión entre muros y puertas cerradas, luces y visión en la oscuridad. Las demás no se envían, ni siquiera al arrastrarlas.
- El navegador dibuja la oscuridad (`sight.ts`) y recuerda en ese dispositivo lo ya explorado.
- El trazado del mapa sí llega al navegador; los secretos y los enemigos no.

## Seguridad
- Contraseñas con scrypt. La sesión es una cookie `HttpOnly` y `SameSite=Strict`; en la base solo se guarda su hash.
- Límite de intentos de acceso y comprobación de origen en cada escritura y en el WebSocket.
- Los medios se validan por su contenido y solo los abren quienes comparten campaña. No se admite SVG.
- No se aceptan subidas si queda poco disco. Al expulsar a un jugador cambia el enlace de invitación.
- El PDF se lee en un proceso aparte, con límite de memoria y tiempo.
- La política de contenido solo permite scripts propios. El de Spotify va aislado en su página auxiliar.
- El servidor calcula las tiradas: no se pueden falsear.

## HTTPS propio
- El navegador solo da acceso al sensor de movimiento con HTTPS. El servidor abre un segundo puerto (4301) con un certificado que crea y renueva solo (`backend/src/lib/cert.js`).
- El mismo puerto entiende HTTP solo para redirigir a HTTPS (`backend/src/lib/https-front.js`): mira el primer byte de cada conexión.
- Para evitar el aviso del navegador, pon tu certificado en `/data/https/cert.pem` y `/data/https/key.pem`.
- El detector (`dice/shake.ts`) exige tres cambios de sentido fuertes y seguidos, y tira al parar.

## Manual
- Los datos están en `frontend/src/app/manual/` y se descargan solo al abrirlo. Proceden del SRD 5.1 (CC-BY-4.0); la cita aparece al pie del manual.
- Al añadir un conjuro, su primera línea lleva «Tirada: 8d6 fuego». La hoja lee de ahí qué tirar, también en conjuros escritos a mano.

## Razas
- La hoja guarda `traits`. El servidor los lee de ahí al tirar (`dice.js`) y al perder vida (`endure` en `sheet.js`); el navegador no puede pedirlos.
- El asistente genera la hoja con `manual/build.ts`. Una prueba crea las 108 combinaciones de raza y clase y comprueba que el servidor las acepta.
- «Gasta 1 de X» en las notas de un ataque descuenta ese recurso al tirarlo.

## Ambiente
- Las paletas son datos (`frontend/src/app/core/themes.ts`) y se aplican como variables CSS. Una prueba calcula el contraste de cada texto sobre cada fondo: ninguno baja de 4,5:1 (AA). Al añadir una, incluye su nombre en `THEMES` de `backend/src/auth.js`. La elección se guarda en la cuenta y la aplica `app.ts` en cuanto se conoce la sesión.
- Los fondos (`core/backdrops.ts`) son un trazo SVG que se tiñe con `felt-3` de la paleta y se aplica como imagen de fondo a la página, a los paneles y al hueco alrededor del mapa. La prueba pinta las 143 combinaciones y mide el píxel más claro y el más oscuro. Uno nuevo va también en `BACKDROPS` de `backend/src/auth.js`.
- Las plantillas de área viven en la memoria del servidor (`realtime/ambient.js`): una por persona y escenario. Se pierden al reiniciar o cuando la mesa se queda vacía.
- A quién alcanza un área lo calcula cada navegador con las fichas que ya ve: no delata enemigos ocultos.
- Spotify avisa `ready` cada vez que recarga su marco, también tras `loadEntity`. `frontend/public/spotify.js` solo carga al cambiar de canción o para colocarla una vez: llamarlo en cada aviso crea un bucle.
- Los efectos se sintetizan en el navegador (`music/effects.ts`), sin ficheros. Usan el volumen y el silencio de la música.

## Transiciones
- Usan la API del navegador (View Transitions) desde el router. `core/transition.ts` decide el sentido según lo honda que esté cada página; al añadir una ruta, dale su nivel en `DEPTH`.
- Cada ruta declara en `routes.ts` los datos que necesita (`first`). Se piden antes de enseñarla, con medio segundo de margen: sin eso la transición acabaría en una página vacía.
- El navegador no entrega los toques a la página durante la transición: `touchThrough` la termina y pasa el toque a lo que haya debajo.

## Dado de la entrada
- `dice/tumble.ts` es la única física de la aplicación: un d20 que choca por sus vértices contra el suelo y cuatro paredes, en pasos fijos de 1/240 s. Los dados de la mesa siguen siendo una animación hacia el resultado que ya ha dado el servidor.
- `dice/loose-die.ts` lo dibuja en un lienzo pequeño que sigue al dado, en vez de pintar la pantalla entera. Parado no gasta: solo hay fotogramas mientras se mueve y con la pestaña a la vista.
- El mismo empujón acaba siempre igual. Por eso antes de soltarlo prueba unos cuantos al azar y elige uno que no lo deje tapado por el formulario.
- El número que sale es un adorno: no pasa por el servidor.

## Tutorial
- Los pasos son datos (`frontend/src/app/tour/steps.ts`): texto, control que se señala, pestaña que abrir y, si se practica, qué debe cambiar. Un paso cuyo control no está en pantalla se salta.
- Al cambiar un `aria-label` o un `data-tour`, revisa los pasos: `tour.spec.ts` recorre todos y falla si uno no aparece.

## Desarrollo
- Los tests rellenan campos con `fill()`, que no pasa por el toque. Si algo depende de tocar, pruébalo con `touchscreen.tap`.
- `scripts/check.sh` pasa lint, tests, compilación y navegador en móvil, tablet y PC. El host no necesita Node.
- Las decisiones y sus motivos están en `docs/decisiones.md`; el estado, en `docs/progreso.md`.
- `scripts/wiki.py` publica estas páginas, el progreso y el historial en la wiki.
