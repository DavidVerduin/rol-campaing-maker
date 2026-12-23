# Rol Campaign Maker

Web para jugar a rol en vivo. El Dungeon Master prepara escenarios, fichas y música; los jugadores ven el mapa, su ficha de D&D 5e y sus dados, en móvil, tablet o PC.

## Arrancar
```bash
docker compose up -d
docker exec rol-campaing-maker cat /data/admin-password   # contraseña inicial de «admin»
```
Abre el puerto 4300. Los ajustes son opcionales y están en `.env.example`. Para abrirlo a Internet, lee antes `docs/analisis.md`.

## Desarrollar
No hace falta Node en el equipo:
```bash
scripts/check.sh            # lint, tests, compilación y navegador
scripts/check.sh dice       # solo las pruebas de navegador que coincidan
scripts/dev.sh backend npm test
```

## Documentación
- `docs/progreso.md`: estado y cómo continuar.
- `docs/decisiones.md`: qué se decidió y por qué, comparado con Roll20.
- `docs/analisis.md`: seguridad y propuestas.
- `wiki/`: explicación de uso y detalle técnico.

Reglas basadas en el SRD 5.1 de Wizards of the Coast, con licencia CC-BY-4.0.
