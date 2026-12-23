# Rol Campaign Maker
Hereda `~/projects/CLAUDE.md` (convenciones del ecosistema). Aquí solo lo específico.
- **Para continuar el trabajo, empieza por `docs/progreso.md`** (estado, rama activa, siguiente paso). Decisiones en `docs/decisiones.md`.
- Estructura: `backend/` (Node 22 ESM, Express 5, `node:sqlite`, `ws`), `frontend/` (Angular 22, SVG para el tablero, three.js para los dados), `wiki/`.
- Arranque: `docker compose up` (puerto 4300).
- Tests: `cd backend && npm test`; `cd frontend && npm run build && npm run e2e`. Sin Node en el host: `scripts/dev.sh <comando>`.
- El servidor decide: tiradas, permisos y lo que ve cada jugador se filtran en `backend/src/realtime/view.js`. Nunca envíes datos ocultos confiando en que el cliente no los pinte.
- El repo es público: sin IPs, rutas del servidor ni secretos.
- Flujo de tareas: skills `/feature` y `/bugfix`. Cada PR rellena `wiki/historial.md`. No uses la etiqueta `ai-feature` en issues que vayas a hacer tú: dispara `ai-task`.
