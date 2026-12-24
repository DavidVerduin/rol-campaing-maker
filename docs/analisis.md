# Análisis y propuestas

Tercera revisión (2026-12-24), con T01–T12 en uso. Cada vuelta: mirar la mesa como DM y como jugador, elegir lo que más estorba, hacerlo y volver a mirar.

## Qué falla hoy
| Quién | Qué pasa | Consecuencia |
|---|---|---|
| DM | No hay creador de mapas: hay que traer una imagen hecha en otro sitio | Sin mapa no hay partida; improvisar un lugar es imposible |
| DM | La niebla se quita a mano, trazo a trazo | El DM pinta en vez de dirigir |
| Jugador nuevo | Crear el personaje es rellenar una hoja vacía de 60 campos | Necesita a alguien que sepa jugar |
| Jugador | Su raza es un texto: ni da bonos, ni visión en la oscuridad, ni poderes | Todos los personajes se juegan igual |
| Jugador | «Dudas» explica 40 términos; no hay conjuros, clases ni equipo | Se acaba buscando en otra web en plena partida |
| Jugador en móvil | Tirar exige abrir una pestaña y pulsar | Se pierde el gesto de tirar un dado |
| Todos | Un solo aspecto para una cripta, un bosque o el infierno | La mesa no acompaña a la historia |

## Tercera iteración
| Tarea | Qué aporta |
|---|---|
| T13 Creador de mapas | Pintar terreno, salas, muros, puertas y objetos; mapas aleatorios; cuatro acabados |
| T14 Visión y luces | Cada personaje ve lo que vería: muros, puertas, antorchas y visión en la oscuridad |
| T15 Sacudir para tirar | El móvil es el cubilete. Incluye HTTPS propio, sin el cual el navegador no da acceso al sensor |
| T16 Manual | Reglas, razas, clases, conjuros y equipo del SRD, con buscador y sin salir de la mesa |
| T17 Razas y asistente | Personaje listo en cinco pasos; los rasgos de cada raza actúan en la mesa |
| T18 Ambiente | Paletas de color por campaña, plantillas de área y efectos de sonido |

## Decisiones de diseño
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
