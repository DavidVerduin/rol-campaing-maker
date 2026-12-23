# Progreso

Punto de entrada para continuar si la sesión se corta. Se actualiza al cerrar cada feature.

**Siguiente paso:** revisar y fusionar los PR en orden (T01 → T12). Después, elegir de «Propuestas para más adelante» en `docs/analisis.md`.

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
| T09 | Seguridad: límites de acceso, disco y expulsión | `feat/T09-seguridad` | PR en borrador |
| T10 | Niebla de guerra | `feat/T10-niebla` | PR en borrador |
| T11 | Iniciativa, turnos y medir | `feat/T11-turnos` | PR en borrador |
| T12 | Enseñar imágenes, ver como jugador, copia de campaña | `feat/T12-dm` | PR en borrador |

## Cómo continuar
1. Lee `CLAUDE.md`, este fichero y `docs/decisiones.md`.
2. Las ramas van **encadenadas**: cada PR en borrador sale de la rama anterior. Fusionar en orden (T01 → …). El merge lo hace una persona.
3. Comandos sin Node en el host: `scripts/dev.sh backend npm test`, `scripts/dev.sh frontend npm run e2e`.
4. Antes de publicar: `scripts/check.sh` en verde. Publicar con `scripts/pr.sh` y después `scripts/wiki.py <PR> <capturas>`.
5. Análisis y propuestas: `docs/analisis.md`.

## Despliegue actual
El servidor usa una imagen local construida desde la rama más avanzada (`docker build -t rol-campaing-maker:dev . && docker compose up -d`). El `.env` lleva `ROL_IMAGE=rol-campaing-maker:dev`. Cuando todo esté en `main`, borra esa línea y ejecuta `docker compose pull && docker compose up -d`: desde entonces Watchtower actualiza solo.
