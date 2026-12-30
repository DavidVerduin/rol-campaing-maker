# Progreso

Punto de entrada para continuar si la sesión se corta. Se actualiza al cerrar cada feature.

**Siguiente paso:** T01–T20 en `main` y desplegadas. T21–T31, salidas de las pruebas del propietario (2026-12-29), están hechas y en PR en borrador encadenados (#55 a #65): se fusionan en ese orden, de T21 a T31. Falta probar en un móvil real la sacudida, la fluidez y Spotify con su cuenta. Después, la cuarta iteración de `docs/analisis.md`.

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
| T21 | Spotify se recarga en bucle al entrar en una mesa que ya suena (#44) | `fix/T21-spotify-bucle` | En revisión |
| T22 | El mapa se mueve solo al seleccionar una ficha (#45) | `fix/T22-mapa-quieto` | En revisión |
| T23 | Lista de jugadores al día sin recargar (#46) | `fix/T23-jugadores` | En revisión |
| T24 | Poder seguir subiendo medios tras liberar espacio (#47) | `fix/T24-cuota` | En revisión |
| T25 | Vida y maná como contador circular (#48) | `feat/T25-contadores` | En revisión |
| T26 | Flecha con la distancia al mover una ficha (#49) | `feat/T26-flecha` | En revisión |
| T27 | Transiciones suaves entre pantallas (#50) | `feat/T27-transiciones` | En revisión |
| T28 | Biblioteca de iconos para las fichas (#51) | `feat/T28-iconos` | En revisión |
| T29 | Más temas y fondos con patrones combinables (#52) | `feat/T29-temas` | En revisión |
| T30 | Ataque automático (#53) | `feat/T30-ataque` | En revisión |
| T31 | Dado d20 en la pantalla de entrada (#54) | `feat/T31-dado-entrada` | En revisión |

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
