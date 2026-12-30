# Análisis y propuestas

Cuarta revisión (2026-12-24), tras hacer T13–T18; ampliada el 2026-12-30 con ideas del propietario. Cada vuelta: mirar la mesa como DM y como jugador, elegir lo que más estorba, hacerlo y volver a mirar.

## Qué resolvió la tercera iteración
| Problema | Solución |
|---|---|
| Había que traer el mapa hecho de otro sitio | T13: creador de mapas, también al azar y en plena partida |
| El DM quitaba la niebla a mano | T14: cada personaje ve lo que vería |
| Tirar en el móvil exigía abrir una pestaña | T15: se sacude el teléfono. Incluye HTTPS propio |
| Las reglas se buscaban en otra web | T16: manual del SRD con buscador |
| Crear personaje eran 60 campos vacíos y la raza no hacía nada | T17: asistente en cinco pasos y rasgos que actúan |
| Un solo aspecto para todo, áreas a ojo y silencio en los golpes | T18: paletas, plantillas de área y efectos |

## Qué falla ahora
| Quién | Qué pasa | Consecuencia |
|---|---|---|
| Jugador en móvil | El mapa se abre entero: las fichas quedan muy pequeñas | Lo primero que hace es ampliar |
| Jugador en móvil | La pantalla se apaga mientras habla otro | Desbloquear y volver a entrar en cada turno |
| Jugador | Subir de nivel es editar la hoja a mano | El asistente solo ayuda el primer día |
| Jugador | Furia, ataque furtivo y resistencias se calculan de cabeza | Errores y pausas en combate |
| DM | Marca un área y luego resta la vida ficha a ficha | Una bola de fuego para el combate |

## Ideas del propietario (2026-12-30)
Ocho tareas, por orden: cada una se apoya en las anteriores.

| Tarea | Qué hay hoy | Qué falta | Tamaño |
|---|---|---|---|
| T32 Colores y fondo de cada usuario | Son de la campaña y los elige el DM | Pasarlos a la cuenta sin que nadie note el cambio al actualizar | Pequeño |
| T33 Imagen de detalle | Una imagen por ficha, pequeña. Los iconos incluidos no tienen versión grande | Segunda imagen, y láminas para las 20 criaturas y las doce clases | Mediano |
| T34 Pantallas de diálogo | Todo escenario es un mapa | Un segundo tipo de escenario, con participantes y quién habla | Grande |
| T35 Deshacer, rehacer y relanzar | Solo se deshace el daño de un ataque | Historial del combate en el servidor | Grande |
| T36 Combate fácil: iniciativa | Cada jugador tira la suya | Una tirada para todos, con un sector y un nombre por dado | Mediano |
| T37 Combate fácil: turno | El objetivo solo lo ve quien ataca y solo el DM pasa turno | Atacante y objetivo en grande, paneles y «Fin del turno» del jugador | Grande |
| T38 Combate fácil: ataque por pasos | El ataque ya se resuelve entero, pero sale de golpe | Contarlo por pasos sin adelantar el resultado | Mediano |
| T39 Efectos de los ataques | Venenos y derribos son texto | Salvación, daño añadido y estado en cada ataque | Mediano |

Decisiones tomadas al analizarlas, que se pueden cambiar en cada issue:
- **El combate fácil es un ajuste de la campaña**, no sustituye al actual. Las campañas que ya existen siguen como están.
- **En el combate fácil el daño se resta solo.** Se corrige con «Deshacer»; por eso T35 va antes que T38.
- **Deshacer sirve en cualquier combate** y solo lo usa el DM.
- **«Añadir rápido» en un diálogo crea un PNJ de la campaña**: así, al sacarlo, sigue en la lista.
- **Nada delata a un enemigo oculto**: ni su dado de iniciativa, ni su imagen, ni su turno.

## Cuarta iteración (propuesta, por orden)
| Idea | Qué aporta | Tamaño |
|---|---|---|
| Entrar en la mesa mirando a tu ficha, con la pantalla siempre encendida | Quita dos molestias de cada sesión. Mantener la pantalla necesita HTTPS | Pequeño |
| Daño a toda un área | El DM escribe el daño, el servidor tira las salvaciones y resta la vida. T39 cubre los ataques de la hoja; queda el área marcada en el mapa | Mediano |
| Subir de nivel guiado | Vida, conjuros y rasgos nuevos en tres pasos | Mediano |
| Furia, ataque furtivo y resistencias automáticas | Menos cuentas de cabeza | Mediano |
| Audios propios como efectos | Un aullido grabado por el grupo | Pequeño |

## Decisiones de diseño
- **Se aprende haciendo.** El tutorial (T19) señala los botones de verdad, y mover la ficha, tirar y dibujar se practican. Nunca se impone: pregunta una vez.
- **Los muros salen solos.** Se pinta suelo y el muro aparece donde el interior toca el vacío o el exterior. Unir dos salas es pintar encima.
- **El mapa es un dibujo, no una imagen.** Pesa unos KB, no gasta cuota, se edita durante la partida y el servidor puede recortar lo que está bajo la niebla.
- **También sirve sobre una imagen.** Quien ya tiene un mapa traza encima los muros y las puertas para la visión.
- **El jugador no gana botones.** Todo lo nuevo para él ocurre solo o vive en las tres pestañas que ya conoce.

## Límites conocidos
- **Manual oficial**: el *Manual del Jugador* tiene derechos de autor y este repositorio es público. Se incluye el SRD 5.1 (CC-BY-4.0), que cubre las reglas completas, 9 razas y 12 clases con una subclase cada una.
- **Sacudir** necesita HTTPS: es una condición de los navegadores, no de la aplicación.

## Antes de abrirlo a Internet
1. **HTTPS** con un proxy delante, `ROL_COOKIE_SECURE=1` y `ROL_TRUST_PROXY=1`.
2. **Cerrar el registro** en Administración: solo se entra con invitación.
3. **Copias de seguridad** del volumen `rol-data`.
4. **Imagen por versión** (`:v1.2.0`) en producción y `:latest` en desarrollo, para poder volver atrás.
