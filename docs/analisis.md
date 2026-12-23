# Análisis y propuestas

Revisión del 2026-12-23, con la primera versión completa (T01–T08) ya desplegada.

## Seguridad: corregido en T09
| Hallazgo | Riesgo | Arreglo |
|---|---|---|
| El límite de intentos se anotaba después de comprobar la contraseña | Muchas peticiones a la vez probaban contraseñas sin límite | Se cuenta antes de comprobar |
| 8 fallos desde cualquier sitio bloqueaban una cuenta | Cualquiera podía dejar fuera al DM en plena partida | 8 fallos por dirección; por cuenta, 80 |
| La suma de cuotas podía llenar el disco | Con el registro abierto, tumbar el servidor | No se aceptan subidas con menos de 2 GB libres; 3 subidas a la vez por usuario |
| El jugador expulsado podía volver con el mismo enlace | Expulsar no servía | El enlace cambia al expulsar |

## Antes de abrirlo a Internet
Hoy está pensado para la red local. Para producción:
1. **HTTPS** con un proxy delante, `ROL_COOKIE_SECURE=1` y `ROL_TRUST_PROXY=1`. Sin esto, las contraseñas viajan sin cifrar.
2. **Cerrar el registro** en Administración: solo se entra con invitación.
3. **Copias de seguridad** del volumen `rol-data`.
4. **Imagen por versión** (`:v1.2.0`) en producción y `:latest` en desarrollo, para poder volver atrás.

## Funcionalidad: incluido en la segunda iteración
| Tarea | Qué aporta |
|---|---|
| T10 Niebla de guerra | Descubrir el mapa poco a poco |
| T11 Iniciativa, turnos y medir | Responde a «¿a quién le toca?» y «¿llego?» |
| T12 Imágenes, ver como jugador y copia | Enseñar un retrato o una carta, comprobar que no se filtra nada, no perder la campaña |

## Propuestas para más adelante
Por orden de valor para la mesa:
1. **Recuperar la contraseña.** Hoy solo puede cambiarla el administrador.
2. **Diario compartido**: resumen de cada sesión y objetos encontrados.
3. **Varias voces de sonido**: efectos sueltos (trueno, puerta) sobre la música.
4. **Líneas de visión y luces**: paredes que tapan lo que un personaje no ve. Es la función de pago de Roll20 y la más costosa.
5. **Buscador de conjuros del SRD** para añadirlos a la hoja con su descripción.
6. **Verificación en dos pasos** para el administrador, si se abre a Internet.
7. **Otros sistemas de juego**: la hoja está hecha para D&D 5e.
