# Decisiones

Dudas resueltas con la opción más lógica. Si alguna no te encaja, cámbiala aquí y en su issue.

## Qué se toma de Roll20 y qué se cambia
| Roll20 | Aquí |
|---|---|
| Capas, tokens, cuadrícula cuadrada/hexagonal, fichas enlazadas a tokens | Igual: es la base |
| Interfaz densa: barra de herramientas, capas y 7 pestañas para todos | Dos pantallas distintas. El jugador ve escenario, dados y ficha; las herramientas solo las tiene el DM |
| El chat es el centro (tiradas, comandos, macros) | Se juega hablando: no hay chat. Las tiradas se ven sobre la mesa y quedan en un registro breve |
| Mal soporte móvil | Pantalla de jugador diseñada primero para móvil |
| Iluminación dinámica de pago | Niebla a mano o visión automática por personaje, con luces y puertas. Incluidas |
| Cuota de almacenamiento por plan | Cuota por usuario configurable por el administrador |

## Decisiones
| Tema | Decisión | Motivo |
|---|---|---|
| Stack | Node 22 + Express, SQLite nativo, WebSocket, Angular 22 | El mismo que `web-scrapper`; un solo contenedor sin servicios externos |
| Roles | `admin` / `user` globales; DM o Jugador **por campaña** | Una persona puede dirigir una campaña y jugar en otra |
| Registro | Abierto por defecto; el administrador puede cerrarlo. Con enlace de invitación se puede siempre | Facilita invitar a amigos |
| Cuota | 200 MB por usuario por defecto, con ajuste individual. 15 MB por imagen, 30 MB por audio | Mapas y varias pistas caben con holgura |
| Spotify | Reproductor incrustado oficial, controlado por el DM y sincronizado en cada navegador | Desde feb-2026 el SDK exige Premium y limita a 5 usuarios por app. El incrustado no necesita claves; sin sesión de Spotify suena una vista previa |
| Seguridad de Spotify | Su script de control es de terceros y usa `eval`. Va en una página auxiliar (`/spotify.html`) con su propia CSP y se carga solo si suena algo de Spotify | La aplicación mantiene `script-src 'self'`. La página auxiliar es del mismo origen: hay que confiar en Spotify, pero solo si se usa |
| Volumen de Spotify | Cada uno puede silenciarlo; el nivel se ajusta en su equipo | El reproductor incrustado no ofrece control de volumen |
| PDF | Se leen los campos de formulario (AcroForm) de la hoja oficial 5e y nombres equivalentes. Se revisa antes de guardar | Un PDF escaneado o «aplanado» no tiene campos: se avisa y se rellena a mano |
| Dados | El servidor calcula el resultado; la animación 3D solo lo muestra | Nadie puede falsear tiradas y todos ven lo mismo |
| Reglas | D&D 5e (contenido propio y SRD 5.1, CC-BY-4.0) | Libre de usar con atribución |
| Datos ocultos | El servidor no envía al jugador tokens ocultos o bajo la niebla, notas del DM ni fichas de enemigos | Mirar el tráfico del navegador no los revela |
| Mapa propio | Se dibuja con código: terrenos, muros y objetos son originales | Sin imágenes con derechos ni descargas. Pesa KB y no gasta cuota |
| Niebla y mapa | La niebla tapa la imagen del mapa en el navegador; las fichas que hay debajo y los mapas dibujados sí se recortan en el servidor | Un jugador con conocimientos técnicos podría abrir la imagen completa del mapa. Recortarla en el servidor exigiría una librería de imagen; entre amigos no compensa |
| Visión | Las fichas que un personaje no ve no salen del servidor. El trazado del mapa dibujado sí llega al navegador, que pinta la oscuridad | Sin los muros, el navegador no podría calcular la línea de visión con fluidez al mover la ficha. Lo que de verdad es secreto (enemigos, puertas secretas, objetos del DM) sigue en el servidor |
| Lo explorado | Se guarda en el navegador de cada jugador, no en el servidor | Es una ayuda visual; si cambia de dispositivo empieza de cero |
| HTTPS propio | Segundo puerto con certificado autofirmado, creado al arrancar en `/data/https`. Se puede sustituir por uno propio | Los móviles solo dan el sensor de movimiento con HTTPS y no todo el mundo tiene proxy. El navegador avisa la primera vez. Falta probarlo en un iPhone real: Safari es el más estricto con estos certificados; si la mesa no conecta, hace falta uno reconocido |
| Sacudir | Tira al parar, tras tres cambios de sentido fuertes y seguidos | Caminar o un golpe no tiran. Los dados se oyen mientras se agita, como en un cubilete |
| Manual | SRD 5.1 con textos propios en español, no el *Manual del Jugador* | El libro oficial tiene derechos de autor y el repo es público. Números de conjuros, armas y armaduras contrastados con un conjunto de datos abierto del SRD |
| Rasgos de raza | El servidor aplica Suerte, Ataques salvajes y Aguante incansable leyendo la hoja guardada. Los demás se explican en «Rasgos» | Solo se automatiza lo que cambia un dado o la vida. Ventajas contra veneno o miedo dependen de la situación: las decide la mesa |
| Asistente | Reparto fijo 15, 14, 13, 12, 10, 8 y dos habilidades libres por el pasado | Rápido y justo para todos. El SRD solo trae un trasfondo de ejemplo |
| Paletas | Trece cerradas. Desde T32 las elige cada usuario y no el DM. Las fichas y las marcas del mapa no cambian de color | Todas cumplen AA y nadie puede dejar la mesa ilegible. Sobre el mapa importa distinguir, no combinar |
| Áreas | Un solo botón, «Medir», para la regla y las cuatro formas. El tamaño sale de arrastrar, en casillas enteras | El jugador no gana botones. Todas las áreas de 5e son múltiplos de 1,5 m |
| Efectos de sonido | Sintetizados con código, no grabados | Sin licencias, descargas ni cuota. Suenan menos realistas que una grabación |
| Tutorial | Uno por pantalla, sobre los controles reales. Lo ya visto se guarda en la cuenta | Un vídeo o un manual aparte envejecen. En la cuenta no se repite al cambiar de dispositivo ni al pasar a HTTPS |
| Mapa quieto | Elegir una ficha nunca mueve el mapa. Centrar es un botón aparte y los paneles tapan el mapa en vez de reencuadrarlo | El salto desorienta justo cuando se está mirando algo. Se paga con un toque más para ir a una ficha lejana |
| Iconos | Dibujos de game-icons.net (CC BY 3.0) recoloreados, uno por clase para los personajes | Propios quedarían peor y más desiguales. La licencia solo pide citar a los autores: se hace donde se eligen |
| Ataque automático | El servidor tira y compara; la vida se resta cuando el DM lo confirma con un toque | Hay reacciones, resistencias y coberturas que la aplicación no conoce. Un toque de más evita tener que corregir |
| CA del enemigo | El jugador ve si acierta, pero nunca el número. Sin objetivo se tira como antes | Como en una mesa real: se deduce jugando. No obliga a cambiar de costumbre |
| Fondos | Patrones propios dibujados con el tercer color de fondo de cada paleta | Con ese color ya se exige contraste AA, así que las 143 combinaciones se leen sin revisarlas una a una. A cambio son discretos |
| Dado de la entrada | Física propia de unas ochenta líneas, no una librería | Solo hay un dado, un suelo y cuatro paredes. Un motor completo pesaría más que toda la pantalla de entrada |
| Láminas de detalle | Dibujos propios en SVG, generados por un script: el mismo estilo, dos mitades en espejo y diez fondos | Pesan menos de 25 KB, se pueden publicar y no piden atribución. Son más sencillas que una ilustración: quien quiera otra, la sube |
| Diálogos | Otro tipo de escenario, no una pantalla aparte | Reutiliza ocultar, música, notas, orden y copia. Solo el DM marca quién habla: es quien da voz a los PNJ |
| Historial del combate | En el servidor, guardando la diferencia de cada acción, y solo durante el combate | Aguanta recargas y no pisa cambios de otros. Copiar la hoja entera borraría lo que el jugador hubiera tocado |
| Combate fácil | Ajuste de la campaña que se fija al empezar cada combate | El modo normal sigue para quien quiera más control, y un combate a medias no cambia de reglas |
| Fin del turno | Lo pasa el DM siempre y el jugador solo en el suyo; la petición dice qué turno termina | Sin esperar al DM se juega más rápido, y dos toques seguidos no se saltan a nadie |
| Ataque por pasos | El servidor lo resuelve entero y el navegador lo cuenta, enseñando mientras tanto la vida de antes | Quien recarga o se salta la secuencia ve el resultado correcto, y nadie puede cortar un ataque a medias |
| Efectos de un ataque | Un solo efecto por ataque, con campos propios: salvación, CD, daño añadido, mitad y estado. El texto de las hojas no se interpreta | Cubre los venenos, derribos y alientos del bestiario. Leer texto libre fallaría sin avisar, y varios efectos por ataque complicarían la hoja para casos raros |
| Salvación del enemigo | El jugador ve el dado y si se salva; el total, solo si el objetivo es un personaje | El mismo criterio que con la CA: el bono no se dice. Entre jugadores no hay secreto |
| Carga del minotauro | Un ataque aparte, «Cornada en carga» | Solo suma dados y derriba si ha cogido carrerilla, y eso lo sabe la mesa |
| Nombre del repo | Se respeta `rol-campaing-maker` | Renombrarlo es decisión del propietario |
