# PLAN.md — Hoja de ruta de SindiNails

Plan de fases del refactor completo y el rediseño visual. Es la guía para retomar el trabajo desde cualquier ordenador: dice qué está hecho, en qué fase estamos y cuál es el siguiente paso.

Las reglas de trabajo (skills, tests, commits) están en `CLAUDE.md`. Este archivo solo dice **qué** se hace y **en qué orden**.

---

## Cómo retomar el trabajo (al empezar cada sesión)

1. `git fetch --all` y `git status`. Comprueba que la rama local **no va por detrás** de `origin`. Si va por detrás, actualízala (`git merge --ff-only origin/<rama>`) **antes de tocar nada**.
2. Mira la tabla de "Dónde estamos": la fase en curso y su rama.
3. Cámbiate a la rama de la fase en curso (`git checkout <rama>`). Si la fase aún no tiene rama, créala desde `main` actualizado.
4. En la sección de la fase, el siguiente paso es la primera casilla sin marcar `[ ]`.
5. Al terminar un paso validado por el usuario, márcalo `[x]` **en el mismo commit** que el trabajo (o en un `docs:` justo después).
6. Al cerrar una fase, márcala ✅ en la tabla y **borra su sección entera, con todos sus pasos**. El archivo se acorta y solo quedan las fases pendientes. Lo hecho queda en git (commit `Merge Fase N: …`).

## Dónde estamos

| Fase | Tema | Rama | Estado |
|---|---|---|---|
| 0 | Entorno local, configuración y tests | `refactor/fase-0-entorno-local` | ✅ Fusionada |
| 1 | Caracterización y reglas de `CitaService` | `refactor/fase-1-caracterizacion-backend` | ✅ Fusionada |
| 2 | API y seguridad | `refactor/fase-2-api-seguridad` | ✅ Fusionada |
| 3 | Resto del backend: caracterizar y corregir pendientes | `refactor/fase-3-backend-pendientes` | ✅ Fusionada |
| 4 | Refactor del backend y base de datos con Flyway | `refactor/fase-4-refactor-backend-bd` | ✅ Fusionada |
| 5 | Frontend: lógica y tests (antes del rediseño) | `refactor/fase-5-frontend-logica` | ✅ Fusionada |
| 6 | Sistema de diseño (dirección visual y tokens) | `feat/fase-6-sistema-diseno` | ✅ Fusionada |
| 7 | Rediseño de la parte pública y del área de clienta | `feat/fase-7-rediseno-publico` | ⏳ Pendiente |
| 8 | Rediseño del panel de administración | `feat/fase-8-rediseno-admin` | ⏳ Pendiente |
| 9 | Calidad final: E2E, accesibilidad y rendimiento | `refactor/fase-9-calidad` | ⏳ Pendiente |
| 10 | Preparar la publicación | `chore/fase-10-publicacion` | ⏳ Pendiente |

**Por qué este orden:** primero el backend queda fijado por tests y sin bugs conocidos (3), después se reestructura con esa red (4). Luego se hace lo mismo con la lógica del frontend (5), para que el rediseño (6–8) solo cambie la presentación y los tests de comportamiento sigan en verde. Al final vienen la calidad de extremo a extremo (9) y la publicación (10).

## Cierre de cada fase (siempre igual)

- [ ] Todos los tests en verde (`./mvnw test` y/o `npm run test:run`) y `npm run lint` sin problemas nuevos.
- [ ] Mutation testing sobre el código cambiado en la fase (PIT y/o StrykerJS). Los mutantes equivalentes se anotan.
- [ ] `/code-review` y, si se tocó autenticación, roles o `SecurityConfig`, `/security-review`.
- [ ] Actualizar "Peligros conocidos" en `CLAUDE.md`.
- [ ] En este `PLAN.md`: la fase pasa a ✅ en la tabla y se borra su sección con todos sus pasos.
- [ ] Merge a `main` con un commit `Merge Fase N: …` que resuma la fase (con la aprobación del usuario).

---

## Fase 7 — Rediseño de la parte pública y del área de clienta

**Objetivo:** las páginas que usan las clientas, rediseñadas con móvil primero. Los tests de la Fase 5 deben seguir en verde sin cambios (prueban comportamiento, no markup).

- [x] 7.0 Accesibilidad encontrada al escribir los tests de la Fase 5, en lo que toca a las clientas: los botones "Reservar" (7.2) y "Cancelar" (7.6) dicen de qué servicio o cita son; las secciones del panel de la clienta son encabezados y regiones (7.6); el menú móvil tiene nombre (Fase 6); el calendario de la reserva está en español (7.5). Los helpers `filaDe` y `seccion` de los tests ya no dependen del markup. Lo que queda es del panel de administración y pasa a la 8.0.
- [x] 7.1 Inicio (`Home`, carrusel, testimonios, Instagram). Pendiente: cambiar las fotos de prueba de `components/inicio/Instagram.jsx` por las elegidas del Instagram del salón.
- [x] 7.2 Servicios. Ya hecho de 7.0: los botones "Reservar" dicen de qué servicio son.
- [x] 7.2b Sin sesión, "Reservar" lleva al login y, al iniciar sesión (o al registrarse desde él), vuelve a la reserva de ese servicio (antes acababa en el panel). Lo hace `ProtectedRoute` para cualquier página privada; `/security-review` sin hallazgos.
- [x] 7.3 Contacto. Usa `lib/datosDelSalon.js` (también el mapa y "Cómo llegar"); el mapa de Google solo se carga al pulsar "Ver el mapa".
- [x] 7.4 Login y registro. Sin `min-h-screen` ni `dark:`; errores en español junto a cada campo, autocompletado, "Mostrar contraseña" y aviso al llegar desde una reserva.
- [x] 7.5 Reservar cita. Tres preguntas ("¿Con quién?", "¿Qué día?", "¿A qué hora?") y el resumen "Tu cita" (barra fija abajo en el móvil, columna con `top-20` en escritorio); el botón dice "Reservar a las 10:15". Sin `window.alert`: la confirmación se queda en la página (el trazo dibuja el círculo alrededor de la hora) y los errores van junto al botón. Horas separadas en mañana y tarde. Si la hora ya está cogida (409), se recargan las horas de ese día. Ya hecho de 7.0: el calendario de la reserva está en español ("Mes anterior"/"Mes siguiente", "Hoy, …"); sus etiquetas están en `ReservarCita.jsx` y los calendarios del panel pueden usarlas en la Fase 8.
- [x] 7.6 Área de clienta. "Hola, Laura" y "Reservar cita"; "Tu próxima cita" destacada sobre lila (día y hora en Bodoni), "Más adelante" e "Historial" en filas con líneas finas, y "Mis datos" (en escritorio, columna a la derecha). Las próximas van de la más cercana a la más lejana. Cancelar avisa en la propia sección (sin `window.alert`), y con menos de 12 horas la cita dice que se llame al salón en vez de mostrar un botón desactivado. "Editar mis datos" usa `Campo` y avisa junto a cada campo vacío, como el registro.
- [ ] 7.7 Cierre de fase.

## Fase 8 — Rediseño del panel de administración

- [ ] 8.0 Accesibilidad pendiente de la Fase 5 (hacerla con el rediseño de cada página): los calendarios del panel (filtro de citas, formulario de cita y semana de turnos) no tienen `locale` y salen enteros en inglés (las etiquetas en español de `ReservarCita.jsx` sirven de modelo); la lista de clientas del panel no tiene nombre y cada clienta se elige pulsando un `<li>` (no es un botón ni se usa con teclado); en el formulario de turnos, los campos "Inicio"/"Fin" se repiten en los 7 días sin decir de qué día son.
- [ ] 8.1 Layout del panel y resumen (dashboard con gráfica semanal). `AdminLayout` pinta un segundo `<main>` dentro del `<main id="contenido">` de `App.jsx`: cambiarlo por un `<div>` y que "Saltar al contenido" lleve al contenido del panel, no a la barra lateral. La gráfica no tiene tests (Recharts no dibuja en jsdom): cubrirla con el E2E de la Fase 9 o comprobando sus datos de otra forma.
- [ ] 8.2 Gestión de citas.
- [ ] 8.3 Servicios.
- [ ] 8.4 Trabajadoras.
- [ ] 8.5 Turnos y ausencias.
- [ ] 8.6 Clientas.
- [ ] 8.7 Cierre de fase.

## Fase 9 — Calidad final

- [ ] 9.1 Playwright E2E de los flujos críticos: registro → login → reservar cita; la administración gestiona una cita.
- [ ] 9.2 Auditoría de accesibilidad (axe/Lighthouse, `web-design-guidelines`, teclado, lector de pantalla) y corrección de lo que salga.
- [ ] 9.3 Rendimiento: tamaño del bundle, carga diferida de rutas, imágenes.
- [ ] 9.4 Detalles menores: repasar que `README.md` (ya en UTF-8 desde la Fase 6, con la guía de arranque) siga al día.
- [ ] 9.5 Cierre de fase.

## Fase 10 — Preparar la publicación

Todo se decide con el usuario. Hasta aquí el proyecto solo se usa en local.

- [ ] 10.1 Elegir dónde publicarlo (backend, base de datos y frontend).
- [ ] 10.2 Decidir dónde se guarda la sesión (peligro 5: token en `localStorage` frente a cookie `httpOnly`) y aplicarlo con `tdd` y `/security-review`.
- [ ] 10.3 Configuración de producción por variables de entorno: secretos nuevos, CORS, HTTPS, `docker-compose` o equivalente.
- [ ] 10.4 Copias de seguridad de la base de datos y registro de errores.
- [ ] 10.5 Primer despliegue y prueba de los flujos críticos en el entorno real.

---

## Notas e ideas fuera del plan

Funcionalidades nuevas que surjan (por ejemplo, recordatorios de citas) se apuntan aquí y **no** se hacen hasta decidirlo con el usuario: el plan es refactor y rediseño, no funcionalidad nueva.

- _(vacío)_
