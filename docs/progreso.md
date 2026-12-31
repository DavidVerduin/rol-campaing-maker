# Progreso

Punto de entrada para continuar si la sesión se corta. Se actualiza al cerrar cada feature.

**Siguiente paso:** no queda ninguna tarea aprobada sin hacer: T01–T39 están en `main`. Lo próximo sería la cuarta iteración de `docs/analisis.md`, que está sin aprobar. Falta que el propietario pruebe una partida con el combate fácil y los diálogos, y que pruebe en un móvil real la sacudida (en la mesa y en el dado de la entrada) y la fluidez, y Spotify con su cuenta. Los certificados reconocidos quedan aparcados por decisión suya.

| Tarea | Qué | Rama | Estado |
|---|---|---|---|
| T01 | Base: usuarios, sesiones, administración, Docker y CI | `feat/T01-base` | Fusionado |
| T02 | Campañas e invitaciones | `feat/T02-campanas` | Fusionado |
| T03 | Medios con cuota | `feat/T03-medios` | Fusionado |
| T04 | Escenarios, cuadrícula y fichas del tablero | `feat/T04-escenarios` | Fusionado |
| T05 | Ficha de personaje D&D e importación de PDF | `feat/T05-fichas` | Fusionado |
| T06 | Mesa en vivo (DM y jugador) | `feat/T06-mesa` | Fusionado |
| T07 | Dados 3D con sonido | `feat/T07-dados` | Fusionado |
| T08 | Música y Spotify | `feat/T08-musica` | Fusionado |
| T09 | Seguridad: límites de acceso, disco y expulsión | `feat/T09-seguridad` | Fusionado |
| T10 | Niebla de guerra | `feat/T10-niebla` | Fusionado |
| T11 | Iniciativa, turnos y medir | `feat/T11-turnos` | Fusionado |
| T12 | Enseñar imágenes, ver como jugador, copia de campaña | `feat/T12-dm` | Fusionado |
| T13 | Creador de mapas | `feat/T13-creador-mapas` | Fusionado |
| T14 | Visión y luces | `feat/T14-vision` | Fusionado |
| T15 | Sacudir para tirar y HTTPS propio | `feat/T15-sacudir` | Fusionado |
| T16 | Manual del SRD | `feat/T16-manual` | Fusionado |
| T17 | Razas y asistente de personaje | `feat/T17-razas` | Fusionado |
| T18 | Paletas, plantillas de área y efectos de sonido | `feat/T18-ambiente` | Fusionado |
| T19 | Tutorial dentro de la aplicación | `feat/T19-tutorial` | Fusionado |
| T20 | Foco en los diálogos y puerto 4301 en blanco | `fix/T20-movil` | Fusionado |
| T21 | Spotify se recarga en bucle al entrar en una mesa que ya suena (#44) | `fix/T21-spotify-bucle` | Fusionado |
| T22 | El mapa se mueve solo al seleccionar una ficha (#45) | `fix/T22-mapa-quieto` | Fusionado |
| T23 | Lista de jugadores al día sin recargar (#46) | `fix/T23-jugadores` | Fusionado |
| T24 | Poder seguir subiendo medios tras liberar espacio (#47) | `fix/T24-cuota` | Fusionado |
| T25 | Vida y maná como contador circular (#48) | `feat/T25-contadores` | Fusionado |
| T26 | Flecha con la distancia al mover una ficha (#49) | `feat/T26-flecha` | Fusionado |
| T27 | Transiciones suaves entre pantallas (#50) | `feat/T27-transiciones` | Fusionado |
| T28 | Biblioteca de iconos para las fichas (#51) | `feat/T28-iconos` | Fusionado |
| T29 | Más temas y fondos con patrones combinables (#52) | `feat/T29-temas` | Fusionado |
| T30 | Ataque automático (#53) | `feat/T30-ataque` | Fusionado |
| T31 | Dado d20 en la pantalla de entrada (#54) | `feat/T31-dado-entrada` | Fusionado |
| T32 | Colores y fondo de cada usuario (#66) | `feat/T32-tema-usuario` | Fusionado |
| T33 | Imagen de detalle para personajes, PNJ y enemigos (#67) | `feat/T33-imagen-detalle` | Fusionado |
| T34 | Pantallas de diálogo (#68) | `feat/T34-dialogos` | Fusionado |
| T35 | Deshacer, rehacer y relanzar en combate (#69) | `feat/T35-historial` | Fusionado |
| T36 | Combate fácil: la iniciativa de todos a la vez (#70) | `feat/T36-iniciativa` | Fusionado |
| T37 | Combate fácil: atacante, objetivo y paneles de turno (#71) | `feat/T37-turno` | Fusionado |
| T38 | Combate fácil: el ataque, paso a paso (#72) | `feat/T38-secuencia` | Fusionado |
| T39 | Efectos de los ataques: salvaciones y daño añadido (#73) | `feat/T39-efectos` | Fusionado |

## Cómo continuar
1. Lee `CLAUDE.md`, este fichero y `docs/decisiones.md`.
2. Crea cada rama desde `main` actualizado. El merge lo hace una persona, salvo que pida lo contrario.
3. Comandos sin Node en el host: `scripts/dev.sh backend npm test`, `scripts/dev.sh frontend npm run e2e`.
4. Antes de publicar: `scripts/check.sh` en verde. Publicar con `scripts/pr.sh` y después `scripts/wiki.py <PR> <capturas>`.
5. Análisis y propuestas: `docs/analisis.md`.

## Despliegue actual
Puertos: 4300 (HTTP) y 4301 (HTTPS propio, para sacudir el móvil). Si se entra por IP o nombre propio, ponlo en `ROL_HTTPS_HOSTS`. Falta probar la sacudida en un móvil real.

Despliegue continuo activo: cada fusión en `main` publica la imagen `:latest` en GHCR y Watchtower la instala cada noche a las 4:00. Para no esperar: `docker compose pull && docker compose up -d`.

Para probar una rama en el servidor: `docker build -t rol-campaing-maker:dev .`, añade `ROL_IMAGE=rol-campaing-maker:dev` al `.env` y ejecuta `docker compose up -d`. Quita la línea al terminar.

Si fusionas varios PR seguidos, sus CI publican `:latest` a la vez: cancela las antiguas para que quede la última.
