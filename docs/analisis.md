# Análisis y propuestas

Cuarta revisión (2026-12-24), tras hacer T13–T18. Cada vuelta: mirar la mesa como DM y como jugador, elegir lo que más estorba, hacerlo y volver a mirar.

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

## Cuarta iteración (propuesta, por orden)
| Idea | Qué aporta | Tamaño |
|---|---|---|
| Entrar en la mesa mirando a tu ficha, con la pantalla siempre encendida | Quita dos molestias de cada sesión. Mantener la pantalla necesita HTTPS | Pequeño |
| Daño a toda un área | El DM escribe el daño, el servidor tira las salvaciones y resta la vida | Mediano |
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
