# Progreso

Punto de entrada para continuar si la sesión se corta. Se actualiza al cerrar cada feature.

**Siguiente paso:** publicar en la wiki, desplegar en el servidor y T09.

| Tarea | Qué | Rama | Estado |
|---|---|---|---|
| T01 | Base: usuarios, sesiones, administración, Docker y CI | `feat/T01-base` | PR en borrador |
| T02 | Campañas e invitaciones | `feat/T02-campanas` | PR en borrador |
| T03 | Medios con cuota | `feat/T03-medios` | PR en borrador |
| T04 | Escenarios, cuadrícula y fichas del tablero | `feat/T04-escenarios` | PR en borrador |
| T05 | Ficha de personaje D&D e importación de PDF | `feat/T05-fichas` | PR en borrador |
| T06 | Mesa en vivo (DM y jugador) | `feat/T06-mesa` | PR en borrador |
| T07 | Dados 3D con sonido | `feat/T07-dados` | PR en borrador |
| T08 | Música y Spotify | `feat/T08-musica` | PR en borrador |
| T09 | Iteración 2: análisis, seguridad y mejoras | por definir | pendiente |

## Cómo continuar
1. Lee `CLAUDE.md`, este fichero y `docs/decisiones.md`.
2. Las ramas van **encadenadas**: cada PR en borrador sale de la rama anterior. Fusionar en orden (T01 → …). El merge lo hace una persona.
3. Comandos sin Node en el host: `scripts/dev.sh backend npm test`, `scripts/dev.sh frontend npm run e2e`.
