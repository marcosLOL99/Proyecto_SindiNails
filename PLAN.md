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
| **5** | **Frontend: lógica y tests (antes del rediseño)** | `refactor/fase-5-frontend-logica` | 🔄 **Siguiente** |
| 6 | Sistema de diseño (dirección visual y tokens) | `feat/fase-6-sistema-diseno` | ⏳ Pendiente |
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

## Fase 5 — Frontend: lógica y tests (antes del rediseño)

**Objetivo:** fijar con tests lo que puede hacer cada usuaria y sanear la lógica, para que el rediseño solo toque la presentación. Hoy el frontend tiene solo 2 archivos de test.

- [x] 5.1 Tests de autenticación con MSW y providers reales: login, registro, cerrar sesión, `ProtectedRoute` y `AdminRoute`.
- [x] 5.2 Corregir: `AuthContext` registra un interceptor de axios nuevo en cada render (peligro 7). Primero un test que lo detecte.
- [x] 5.3 Corregir: con un token caducado, el interceptor 401 echa a la clienta a `/login` también desde las páginas públicas. Decidido con el usuario: un 401 cierra la sesión sin cambiar de página y avisa una vez (en el área privada, `ProtectedRoute` lleva al login); cerrar sesión desde el área privada lleva al inicio; un error de `/users/me` que no sea 401 mantiene la sesión.
- [x] 5.4 Tests del flujo de la clienta: ver servicios, reservar (días no disponibles, huecos, confirmar, error 409 con mensaje), ver y cancelar sus citas, editar el perfil.
  - Corregido: si fallaban los huecos de un día, toda la página se cambiaba por el error y la clienta perdía lo elegido. Ahora el error sale en el paso 3 y puede probar con otro día (`ReservarCita.test.jsx`).
  - La reserva y la cancelación avisan con `window.alert` (el rediseño puede pasarlos a avisos de la página; los tests que los comprueban cambiarán con ellos).
- [x] 5.5 Tests del panel de administración: citas, servicios, trabajadoras, turnos, ausencias y clientas (lo principal de cada una). **Prioridad:** la página de turnos (`AdminGestionTurnos.jsx`) solo escribe los errores en la consola; desde la Fase 3 guardar la semana o borrar un turno puede responder 400/409 con mensaje (por ejemplo, si deja citas fuera de turno) y la administración no ve nada: mostrar el mensaje. En clientas, al borrar, mostrar el mensaje del backend ("No se puede borrar una clienta con citas.") en vez de "No se pudo desactivar el cliente." (el texto habla de desactivar, pero se borra).
  - Hecho: los turnos muestran el mensaje al fallar guardar la semana o borrar un turno; borrar una clienta muestra el mensaje del backend y el diálogo ya no dice "desactivar". Los botones de icono del panel (editar/eliminar) y los filtros sin etiqueta tienen nombre accesible.
  - Decidido con el usuario y corregido (cada uno con su test): el panel ya no ofrece "Añadir Cliente" (el backend no tiene `POST /api/admin/clientes`; las clientas se registran ellas); "eliminar" una trabajadora pasa a llamarse desactivar, que es lo que hace; borrar un servicio o una cita muestra el mensaje del backend; la fecha de inicio por defecto de una ausencia es la de hoy en hora local (salía en UTC); borrar una ausencia o un festivo pide confirmación; turnos avisa si no puede cargar las trabajadoras o los turnos.
- [x] 5.6 Refactor: todas las llamadas HTTP en `services/` sobre `apiClient`; formularios con react-hook-form + zod; lógica de las páginas en hooks, separada del markup. Incluye quitar el código muerto de crear clientas (rama `POST` de `ClienteForm` y el título "Añadir Cliente" del diálogo), que quedó sin uso al quitar el botón en el 5.5.
  - Sospechoso, fijado en `AdminDashboard.test.jsx` (pendiente de decidir): el resumen del panel calcula "hoy" en UTC, así que entre las 00:00 y la 01:00 (02:00 en verano) cuenta y lista las citas de ayer.
- [ ] 5.7 `npm run lint` sin problemas (hoy, 24).
- [ ] 5.8 Cierre de fase (StrykerJS).

## Fase 6 — Sistema de diseño

**Objetivo:** una identidad visual nueva y totalmente distinta de la actual, definida como tokens antes de rediseñar páginas. Reglas en `frontend-react/CLAUDE.md`.

- [ ] 6.1 Investigar con `ui-ux-pro-max` (estilo, paleta, tipografía, patrones para un salón de uñas con reservas desde el móvil).
- [ ] 6.2 Proponer al usuario la dirección visual (2–3 opciones con muestras) y elegir una. **No se implementa nada antes.**
- [ ] 6.3 Tokens: colores (claro y, si se decide, oscuro), tipografía, radios, sombras y espaciado como variables CSS en Tailwind y shadcn. Contraste 4.5:1 comprobado.
- [ ] 6.4 Componentes base: los de `components/ui/` regenerados o tematizados con la CLI de shadcn; foco visible y `prefers-reduced-motion`.
- [ ] 6.5 Layout común: cabecera y navegación (móvil primero), pie de página, estados de carga, vacío y error.
- [ ] 6.6 Cierre de fase.

## Fase 7 — Rediseño de la parte pública y del área de clienta

**Objetivo:** las páginas que usan las clientas, rediseñadas con móvil primero. Los tests de la Fase 5 deben seguir en verde sin cambios (prueban comportamiento, no markup).

- [ ] 7.0 Accesibilidad encontrada al escribir los tests de la Fase 5 (hacerla con el rediseño de cada página): los botones "Reservar" de Servicios y "Cancelar" de Mis citas no dicen de qué servicio o cita son; las secciones del panel de la clienta ("Mi Perfil", "Próximas Citas", "Historial de Citas") no son encabezados ni regiones; el botón del menú móvil no tiene nombre; los botones de mes del calendario están en inglés ("Go to the Previous Month"); los calendarios del panel (filtro de citas, formulario de cita y semana de turnos) no tienen `locale` y salen enteros en inglés; la lista de clientas del panel no tiene nombre y cada clienta se elige pulsando un `<li>` (no es un botón ni se usa con teclado); en el formulario de turnos, los campos "Inicio"/"Fin" se repiten en los 7 días sin decir de qué día son. Al corregirlos, simplificar los helpers `filaDe` y `seccion` de los tests.
- [ ] 7.1 Inicio (`Home`, carrusel, testimonios, Instagram).
- [ ] 7.2 Servicios.
- [ ] 7.3 Contacto.
- [ ] 7.4 Login y registro.
- [ ] 7.5 Reservar cita (el flujo más importante: calendario, huecos, confirmación).
- [ ] 7.6 Área de clienta: mis citas, cancelar, editar el perfil.
- [ ] 7.7 Cierre de fase.

## Fase 8 — Rediseño del panel de administración

- [ ] 8.1 Layout del panel y resumen (dashboard con gráfica semanal).
- [ ] 8.2 Gestión de citas.
- [ ] 8.3 Servicios.
- [ ] 8.4 Trabajadoras.
- [ ] 8.5 Turnos y ausencias.
- [ ] 8.6 Clientas.
- [ ] 8.7 Cierre de fase.

## Fase 9 — Calidad final

- [ ] 9.1 Playwright E2E de los flujos críticos: registro → login → reservar cita; la administración gestiona una cita.
- [ ] 9.2 Auditoría de accesibilidad (axe/Lighthouse, teclado, lector de pantalla) y corrección de lo que salga.
- [ ] 9.3 Rendimiento: tamaño del bundle, carga diferida de rutas, imágenes.
- [ ] 9.4 Detalles menores: `README.md` a UTF-8 y actualizado, `tailwind.config.cjs`/`components.json` coherentes.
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
