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
| 7 | Rediseño de la parte pública y del área de clienta | `feat/fase-7-rediseno-publico` | ✅ Fusionada |
| 8 | Panel de administración nuevo (I): base, agenda, cobro y clientas | `feat/fase-8-rediseno-admin` | 🔄 En curso |
| 9 | Panel de administración nuevo (II): equipo, catálogo e informes | `feat/fase-9-panel-equipo-informes` | ⏳ Pendiente |
| 10 | Calidad final: E2E, accesibilidad y rendimiento | `refactor/fase-10-calidad` | ⏳ Pendiente |
| 11 | Preparar la publicación | `chore/fase-11-publicacion` | ⏳ Pendiente |

**Por qué este orden:** primero el backend queda fijado por tests y sin bugs conocidos (3), después se reestructura con esa red (4). Luego se hace lo mismo con la lógica del frontend (5), para que el rediseño (6–7) solo cambie la presentación y los tests de comportamiento sigan en verde. El panel de administración (8–9) no se rediseña sino que se rehace desde cero con funcionalidad nueva (decidido con el usuario el 07/12/2026, con Booksy como referencia de lo que debe poder hacer, no de su aspecto): cada módulo lleva su parte de backend (con `tdd` y migraciones de Flyway) y su página nueva. Al final vienen la calidad de extremo a extremo (10) y la publicación (11).

## Cierre de cada fase (siempre igual)

- [ ] Todos los tests en verde (`./mvnw test` y/o `npm run test:run`) y `npm run lint` sin problemas nuevos.
- [ ] Mutation testing sobre el código cambiado en la fase (PIT y/o StrykerJS). Los mutantes equivalentes se anotan.
- [ ] `/code-review` y, si se tocó autenticación, roles o `SecurityConfig`, `/security-review`.
- [ ] Actualizar "Peligros conocidos" en `CLAUDE.md`.
- [ ] En este `PLAN.md`: la fase pasa a ✅ en la tabla y se borra su sección con todos sus pasos.
- [ ] Merge a `main` con un commit `Merge Fase N: …` que resuma la fase (con la aprobación del usuario).

---

## Panel de administración nuevo (Fases 8 y 9): reglas comunes

- Se rehace desde cero: las páginas actuales del panel (`pages/admin/`) se sustituyen por las nuevas módulo a módulo, y sus tests se reescriben con ellas. Los servicios de `src/services/` y los hooks se reutilizan donde sirvan.
- Cada módulo: primero su backend con `tdd` (migración de Flyway nueva, DTOs, reglas en el servicio, tests con Testcontainers), después su página. Lo que cambie el flujo de las clientas (la reserva) lleva también sus tests de frontend.
- Funciona igual de bien en móvil, tablet y ordenador (la dueña lo usará en los tres).
- Accesibilidad pendiente de la Fase 5, a cumplir en las páginas nuevas: calendarios en español (`locale`, `labels` y `formatters`, como en `ReservarCita.jsx`); listas que se eligen con botones y teclado, no pulsando un `<li>`; campos repetidos por día que dicen de qué día son.
- Fuera del alcance (ver "Notas e ideas fuera del plan"): recordatorios por SMS o email, pagos online, venta de productos e inventario, reseñas.

## Fase 8 — Panel de administración nuevo (I): base, agenda, cobro y clientas

- [ ] 8.1 Base del panel.
  - [x] `AdminRoute` lleva al login con la página que se pedía (`state.desde`), como `ProtectedRoute`. El panel ya no pinta un segundo `<main>` y "Saltar al contenido" lleva al contenido del panel, sin el menú.
  - [x] Dirección visual del panel nuevo: menú de tinta con el logo (en `DISENO.md`, "Panel de administración").
  - [x] Estructura nueva (`AdminLayout.jsx`): el panel sin la cabecera ni el pie de la web; menú lateral en el ordenador, columna de iconos en la tablet y barra inferior con "Más" en el móvil. Secciones: Hoy, Agenda, Clientas, Servicios, Equipo y Turnos y ausencias, que de momento llevan a las páginas actuales; cada página nueva cambiará su ruta (por ejemplo `/admin/agenda`). Caja e Informes se añaden al menú cuando existan (8.4 y 9.4); "Turnos y ausencias" se une a Equipo en la 9.3.
- [x] 8.2 Modelo de datos (backend; reglas en `backend-springboot/CLAUDE.md`, "Clientas, cobros y «No se presentó»"; migración `V2`):
  - Clientas sin cuenta: alta del salón con nombre y teléfono (`POST /api/admin/clientes`), sin contraseña. Si después se registra con el mismo email, el registro completa su ficha (peligro 12); por teléfono no se enlaza.
  - Estado nuevo de la cita «No se presentó» (`PATCH /api/admin/citas/{id}/no-presentada`).
  - Cobro de una cita (`POST /api/admin/citas/{id}/cobro`): importe, método de pago (efectivo, tarjeta, Bizum) y cuándo.
  - Notas internas de la clienta (`ClientaAdminDto`), que nunca salen por `/api/users/me`.
- [x] 8.3 Agenda (`/admin/agenda`; backend `GET /api/admin/agenda` y `PATCH /api/admin/citas/{id}/cancelar`; la antigua página de citas ya no existe):
  - Vista de día con una columna por trabajadora y vista de semana de una trabajadora; en el móvil, un día y una trabajadora a la vez, y la semana en lista.
  - Se ven los turnos, las ausencias y los cierres del salón; cada tramo libre es un botón.
  - Crear una cita pulsando un hueco (con una clienta existente o una nueva sin cuenta), moverla y cancelarla desde el salón, con las reglas de `CitaService`.
  - Al mover una cita se ofrecen también las horas que se solapan con ella misma (`GET /api/admin/citas/{id}/horas-libres`).
- [x] 8.4 Detalle de la cita y caja del día (`/admin/caja`; backend `GET /api/admin/caja`, `DELETE /api/admin/citas/{id}/cobro` y `DELETE /api/admin/citas/{id}/no-presentada`):
  - El detalle de la cita de la agenda cobra (importe con el precio del servicio, que se puede cambiar, y método), marca «No vino» cuando la cita ya ha empezado, y deshace los errores: anular el cobro y deshacer «No vino». No hay «Confirmar»: todas las reservas nacen confirmadas.
  - Caja del día: el ticket con lo cobrado ese día (por la hora del cobro) y los totales por método, y las citas que quedan por cobrar, que se cobran desde allí. «Caja» va en el menú detrás de Agenda (también en la barra del móvil).
- [x] 8.5 Clientas (`/admin/clientes` y `/admin/clientes/:id`; backend `GET /api/admin/clientes/{id}/ficha` y `ultimaVisita` en la lista; la antigua página de clientas ya no existe):
  - Lista con búsqueda (nombre y email sin tildes ni mayúsculas, teléfono sin contar los espacios), la última visita de cada una y si tiene cuenta; alta sin cuenta en un diálogo, que abre su ficha.
  - Ficha: contacto, resumen (lo gastado, visitas, última visita, «No vino» y canceladas), notas internas que se guardan en la propia ficha, próximas citas e historial (cada cita lleva a su día en la agenda); editar sus datos o borrarla, y «Nueva cita», que abre la agenda con ella elegida.
  - El detalle de una cita de la agenda lleva a la ficha de la clienta.
- [ ] 8.6 Cierre de fase.

## Fase 9 — Panel de administración nuevo (II): equipo, catálogo e informes

- [ ] 9.1 Servicios y categorías: crear, renombrar y ordenar categorías; ocultar un servicio sin borrarlo (la web pública y la reserva dejan de mostrarlo).
- [ ] 9.2 Equipo: qué servicios hace cada trabajadora (la disponibilidad y la reserva de las clientas solo ofrecen a quien lo hace; cambia el flujo de reserva y sus tests) y un color por trabajadora para la agenda.
- [ ] 9.3 Horario semanal fijo y ausencias: un horario habitual por trabajadora que genera sus turnos (decidir cuántas semanas por delante y qué pasa con los turnos cambiados a mano); ausencias y cierres del salón.
- [ ] 9.4 Informes (backend: estadísticas de un rango de fechas): ingresos por día, semana y mes (lo cobrado); servicios más pedidos; ocupación y facturación por trabajadora; clientas nuevas frente a habituales; cancelaciones y no presentadas. Sin Recharts si las gráficas pueden hacerse en HTML y probarse con los tests normales (hoy no se puede probar en jsdom).
- [ ] 9.5 Resumen (la portada del panel): la agenda de hoy, lo cobrado hoy, las próximas citas y lo que requiere atención.
- [ ] 9.6 Cierre de fase.

## Fase 10 — Calidad final

- [ ] 10.1 Playwright E2E de los flujos críticos: registro → login → reservar cita; la administración gestiona una cita (crearla en la agenda, cobrarla).
- [ ] 10.2 Auditoría de accesibilidad (axe/Lighthouse, `web-design-guidelines`, teclado, lector de pantalla) y corrección de lo que salga.
- [ ] 10.3 Rendimiento: tamaño del bundle, carga diferida de rutas, imágenes.
- [ ] 10.4 Detalles menores: repasar que `README.md` (ya en UTF-8 desde la Fase 6, con la guía de arranque) siga al día. Pendientes de la Fase 7: cambiar las fotos de prueba de `components/inicio/Instagram.jsx` por las elegidas del Instagram del salón; conseguir el logo con las líneas oscuras o en vectorial (`DISENO.md`, "Logo"); las anclas de los tipos de Servicios (`anclaDe`) pueden coincidir entre dos tipos que solo difieren en acentos o signos, o quedar vacías con un nombre sin letras (caso improbable, encontrado en el `/code-review`).
- [ ] 10.5 Cierre de fase.

## Fase 11 — Preparar la publicación

Todo se decide con el usuario. Hasta aquí el proyecto solo se usa en local.

- [ ] 11.1 Elegir dónde publicarlo (backend, base de datos y frontend).
- [ ] 11.2 Decidir dónde se guarda la sesión (peligro 5: token en `localStorage` frente a cookie `httpOnly`) y aplicarlo con `tdd` y `/security-review`.
- [ ] 11.3 Configuración de producción por variables de entorno: secretos nuevos, CORS, HTTPS, `docker-compose` o equivalente.
- [ ] 11.4 Copias de seguridad de la base de datos y registro de errores.
- [ ] 11.5 Primer despliegue y prueba de los flujos críticos en el entorno real.

---

## Notas e ideas fuera del plan

Funcionalidades nuevas que surjan (por ejemplo, recordatorios de citas) se apuntan aquí y **no** se hacen hasta decidirlo con el usuario: el plan es refactor y rediseño, no funcionalidad nueva.

- Del panel de administración (descartadas por ahora el 07/12/2026, se deciden tras publicar la web porque dependen del hosting o de proveedores externos): recordatorios de citas por SMS o email, pagos online, venta de productos e inventario, reseñas de clientas.
