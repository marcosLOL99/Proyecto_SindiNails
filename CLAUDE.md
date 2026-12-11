# CLAUDE.md — SindiNails

Web de reservas para un salón de uñas: parte pública (inicio, servicios, contacto), área de cliente (reservar y cancelar citas) y panel de administración (citas, servicios, trabajadores, clientes, turnos y ausencias).

**Estado:** el proyecto está en pleno **refactor completo y rediseño visual total**. Se trabaja **paso a paso**: cada paso es pequeño, se prueba y lo valida el usuario antes de pasar al siguiente.

Comunicación con el usuario: **en español**.

---

## Plan de fases → [`PLAN.md`](PLAN.md)

El plan de todas las fases, la fase en curso y el siguiente paso están en [`PLAN.md`](PLAN.md).

- **Al empezar cada sesión, antes de tocar nada:** `git fetch --all`, comprueba que la rama local no va por detrás de `origin` (si va, actualízala) y sigue la sección "Cómo retomar el trabajo" de `PLAN.md`.
- **Al terminar un paso:** márcalo `[x]` en su fase.
- **Al cerrar una fase:** márcala ✅ en la tabla "Dónde estamos" y **borra la sección entera de la fase con todos sus pasos**, para que el archivo se vaya acortando. Lo hecho queda en el historial de git y en el commit de merge de la fase.

---

## Stack

Frontend en JavaScript (`.jsx`), sin TypeScript.

**Entorno:** de momento el proyecto **solo se usa en local**. No hay producción. El despliegue anterior en Railway está abandonado. Dónde publicarlo ya está decidido (Fase 11, paso 11.1 en `PLAN.md`): primero una demo gratuita en un portátil del usuario con Cloudflare Quick Tunnel y, solo si el salón sigue adelante, producción en Hetzner Cloud con el mismo `docker compose`. Hasta entonces, no añadas configuración específica de ningún proveedor de hosting. Todo lo que dependa del entorno (URLs, credenciales, orígenes CORS) va por variables de entorno.

## Estructura

Alias `@/` → `frontend-react/src/`.

## Comandos

Equipo nuevo: sigue `INSTALACION.md` (programas, `.env`, skills y primer arranque).

Configuración: copia `.env.example` a `.env` en la raíz (`.env` está en `.gitignore`). Lo leen tanto docker compose como el backend (`spring.config.import`).

Backend (desde `backend-springboot/`, en Windows `mvnw.cmd`):
- Arrancar en local: `docker compose up -d db` (MySQL en `localhost:3307`) y después `./mvnw spring-boot:run` (puerto 8080)
- Tests: `./mvnw test` (requiere Docker Desktop abierto: cada ejecución levanta un MySQL desechable con Testcontainers)
- Un test: `./mvnw test -Dtest=NombreDelTest`
- Mutation testing (PIT, al cierre de fase): `./mvnw test-compile org.pitest:pitest-maven:mutationCoverage -DtargetClasses=com.SindiNails.backend.service.CitaService` (varias clases separadas por comas). Informe en `target/pit-reports/index.html`. Tarda unos 3 minutos por los tests con Testcontainers.

Frontend (desde `frontend-react/`, Node.js 26 LTS):
- `npm run dev` (http://localhost:5173; Vite redirige `/api` a `localhost:8080`) · `npm run build` · `npm run lint`
- Si la terminal no encuentra `node`/`npm`, la ruta es `C:\Program Files\nodejs`.
- npm 11 no ejecuta scripts de instalación sin aprobar (el aviso de `esbuild` es normal y no afecta).
- Tests: `npm test` (modo watch) / `npm run test:run` (una vez) / `npx vitest run ruta/al/archivo.test.jsx`
- Tests E2E (Playwright, Fase 10): `npm run test:e2e` (requiere Docker Desktop abierto y, la primera vez, `npx playwright install chromium`). Levanta su propio MySQL (`db-e2e`, puerto 3308, sin volumen: empieza vacío y con los datos de ejemplo), su backend (8081) y su Vite (5174), así que no toca la base de datos de desarrollo y se puede lanzar con `npm run dev` abierto. Tarda minuto y medio (la primera vez, más: Maven compila). Informe en `playwright-report/` (`npx playwright show-report`). Un solo proyecto: `npx playwright test --project móvil`; un solo archivo: `npx playwright test accesibilidad`.
- Capturas del README (`docs/capturas`): `npm run capturas` (mismo entorno que los E2E).
- Mutation testing (StrykerJS, al cierre de fase): `npm run test:mutation -- --mutate src/pages/admin/agenda/FormularioDeCita.jsx` (admite rango de líneas: `archivo.jsx:79-105`). Configuración en `stryker.config.json`; informe en `reports/mutation/mutation.html`. Sin `--mutate` muta todo `src/` salvo tests y `components/ui/` (tarda mucho: unas 3 h y media, casi todo clases CSS). Al cierre de fase conviene limitarlo a la lógica (`services/`, hooks, `context/`, `router/`, formularios): la Fase 5 tardó unos 66 minutos. Mientras corre, su copia en `.stryker-tmp` hace que `vitest run` coja también los archivos mutados: usa `npx vitest run --dir src` o borra `.stryker-tmp` al terminar. Algún superviviente del informe es falso: compruébalo a mano antes de escribir un test.

Todo junto: `docker compose up --build` → http://localhost

Demo pública (Fase 11): `INSTALACION.md`, "9. Demo pública". Antes de abrir el túnel, `bash scripts/demo-contrasenas.sh` (cambia la contraseña de las cuentas de ejemplo, que está en el README).

---

## ⚠️ Peligros conocidos (no ignorar)

1. ~~Base de datos de Railway por defecto~~ y ~~secretos en `docker-compose.yml`~~: **resuelto** en la Fase 0 (MySQL local por defecto, secretos en `.env`, JWT nuevo). El secreto JWT antiguo sigue en el historial de git: no reutilizarlo nunca.
2. ~~El esquema de `init-db/dump.sql` no coincide con las entidades~~: **resuelto** en la Fase 4. El esquema lo crean las migraciones de Flyway (`backend-springboot/src/main/resources/db/migration`, `V1__esquema_inicial.sql`) y Hibernate solo lo valida (`ddl-auto=validate`; ya no hay `update`). `dump.sql` ya no existe: los datos de ejemplo para desarrollo local van aparte (`db/datos-ejemplo`, solo con `DATOS_DE_EJEMPLO=true`; ver `backend-springboot/CLAUDE.md`). Un volumen de MySQL creado antes con el dump no arranca (Flyway encuentra tablas que no son suyas): hay que recrearlo con `docker compose down -v` (ver `INSTALACION.md`). **El antiguo `dump.sql` sigue en el historial de git con emails reales y hashes de contraseñas de usuarias de prueba:** si alguna de esas contraseñas se usa en otro sitio, hay que cambiarla.
3. ~~Sin token o con token caducado el backend respondía 403 en vez de 401~~: **resuelto** en la Fase 2. Sin sesión válida (sin token; token caducado, falsificado, mal formado o de un usuario borrado; login con credenciales incorrectas) → 401; con sesión pero sin permiso → 403. Los 401 llevan `WWW-Authenticate: Bearer`. La redirección interna a `/error` ya no convierte los errores en 403: llegan con su estado real. Fijado en `AutenticacionTest`. En el frontend (Fase 5), un 401 que no sea del propio login cierra la sesión sin cambiar de página y avisa una sola vez ("Tu sesión ha caducado. Inicia sesión de nuevo."). En una página privada, `ProtectedRoute` o `AdminRoute` llevan al login (`AdminRoute` manda al inicio solo a quien tiene sesión pero no es administradora). Las rutas públicas del backend no dan 401 con un token caducado: en la práctica llega por `/users/me` al arrancar, y por eso el interceptor se registra antes de esa petición (axios fija los interceptores al enviar). Un error de `/users/me` que no sea 401 mantiene la sesión. Fijado en `context/AuthContext.test.jsx`. Desde la Fase 7, `ProtectedRoute` lleva al login con la página que se pedía en el `state` de la navegación (`desde`), y el login y el registro vuelven a ella al entrar; viaja en el `state` y no en la URL, así que no sirve para una redirección abierta. Desde la Fase 8, `AdminRoute` hace lo mismo (fijado en `context/AdminRoute.test.jsx`). Al iniciar sesión o registrarse, `AuthContext` marca la carga a la vez que abre la sesión: las páginas privadas esperan a los datos de la usuaria en vez de pintarse un instante sin ellos; fijado en `pages/cliente/Dashboard.test.jsx`.
4. ~~CORS ligado a Railway y frontend local sin acceso al backend~~: **resuelto** (orígenes en `CORS_ALLOWED_ORIGINS` y proxy `/api` en Vite). ~~`authService.js` con URL a pelo~~: era código muerto, eliminado. ~~Detrás de un proxy con HTTPS (el túnel de la demo), el login y el registro daban 403 «Invalid CORS request»~~: **resuelto** en la Fase 11. El navegador manda `Origin: https://…` y el backend recibía la petición por http, así que la tomaba por otra web. Ahora Tomcat atiende `X-Forwarded-Proto` (`server.forward-headers-strategy=native`, solo desde IPs internas como nginx en docker) y la misma web no necesita estar en `CORS_ALLOWED_ORIGINS`. Fijado en `DetrasDeUnProxyTest`. Las pruebas con `curl` no lo detectan: hay que mandar la cabecera `Origin`.
5. El token JWT se guarda en `localStorage`.
6. ~~Errores de negocio como 500 sin mensaje~~: **resuelto** en la Fase 2. Las reglas de negocio lanzan `ReglaDeNegocioException` (→ **409**) y los datos no válidos que no cubre `jakarta.validation` lanzan `PeticionNoValidaException` (→ **400**). `exception/ManejadorDeErrores` (`@RestControllerAdvice`) las traduce con el cuerpo `{"message": "..."}`, que el frontend ya muestra (`error.response.data.message`). Fijado en `ErroresApiTest`. Los errores de `jakarta.validation` (`MethodArgumentNotValidException`) también llegan como 400 con los mensajes de los DTOs, ordenados por campo y separados por un espacio (si un campo incumple varias reglas, por orden de mensaje). Registro, login y edición del perfil también se validan (todos los campos obligatorios y email válido, como el formulario de registro), y la administración no puede dejar a una clienta sin teléfono; fijado en `ValidacionAutenticacionTest`. Desde la Fase 3 también llegan con `message`: los 404 (`ResourceNotFoundException`), un parámetro que falta ("Falta el parámetro X.") o mal escrito ("El parámetro X no tiene un formato válido."), un cuerpo ilegible y un mes que no existe en los días no disponibles (400); fijado en `ErroresApiTest`. Desde la Fase 4, un año fuera de 1–9998 en los días no disponibles, los huecos o una reserva también es 400 (las consultas de un día llegan al siguiente, y MySQL no admite el año 10000). Todos los 404 usan el formato "`<Recurso>` no encontrado/a con id: X" (Fase 4).
6b. ~~Desfase horario en el panel de administración~~: **resuelto**. El antiguo `CitaForm.jsx` enviaba la hora con `toISOString()` (las 10:00 llegaban como `09:00:00.000Z`). La agenda (Fase 8) envía la hora local sin zona (`yyyy-MM-ddTHH:mm:ss`), igual que la reserva de clientas. Fijado en `pages/admin/agenda/AdminAgenda.test.jsx`.
7. ~~`AuthContext` registraba un interceptor de axios nuevo en cada render~~: **resuelto** en la Fase 5. Se acumulaban (tras iniciar sesión, un solo 401 cerraba la sesión 4 veces). Ahora `setupInterceptors` devuelve la función que retira el interceptor, el `useEffect` la usa como limpieza y `logout` es estable (`useCallback`). Fijado en `context/AuthContext.test.jsx`.
7b. ~~Reservas simultáneas~~: **resuelto** en la Fase 3. Reservar o mover una cita bloquea primero la fila de la trabajadora (`RepositorioTrabajador.findByIdBloqueando`, `SELECT ... FOR UPDATE`): las reservas de una misma trabajadora van de una en una y las de trabajadoras distintas siguen en paralelo. El bloqueo tiene que ser la primera lectura de la transacción (en MySQL la primera lectura normal fija la foto de los datos). Fijado en `ReservasSimultaneasTest`. Cambiar el horario (el habitual, un día a mano o volver al habitual; desde la Fase 9 los turnos solo cambian así) y crear una ausencia toman el mismo bloqueo, así que una reserva que se cruza con ellos no se cuela; fijado en `HorarioHabitualApiTest` y `ReservasCruzadasTest`. Un bloqueo global bloquea a todas las trabajadoras (`findAllBloqueando`, en orden de id; Fase 4). **Queda un caso teórico:** una trabajadora creada, con turno y con una reserva, todo mientras se guarda un bloqueo global (su fila no existía al bloquear); se descarta por improbable.
8. ~~Lint con 24 problemas~~: **resuelto** en la Fase 5. `npm run lint` no da ningún problema y así debe seguir. `eslint-plugin-react` (`react/jsx-uses-vars`) hace que `no-unused-vars` vea los usos en JSX, así que ya no se ignoran los nombres en mayúscula. `components/ui/` (shadcn) queda fuera de `react-refresh/only-export-components`. `useAuth` vive en `context/useAuth.js`.
10. ~~Pendientes encontrados al cerrar la Fase 2~~: **todos resueltos** en la Fase 3:
    - ~~Editar una clienta dejaba el rol a `null`~~: **resuelto** en la Fase 3. `/api/admin/clientes/{id}` solo trabaja con clientas (una administradora → 404), nunca cambia el rol, valida como el registro y no borra una clienta con citas (409). Fijado en `ClientasAdminApiTest`.
    - ~~Email duplicado → 500~~: **resuelto** en la Fase 3. El registro y la edición de clientas responden 409 "El email ya está en uso.", también en una carrera (traducen la `DataIntegrityViolationException` del `unique`; `ManejadorDeErrores` no la traduce de forma genérica a propósito, para no dar un mensaje falso con otras restricciones). Fijado en `EmailUnicoApiTest`.
    - ~~Los 404 sin `message`~~: **resuelto** en la Fase 3 (ver 6).
    - ~~`@Data` de Lombok en las entidades~~: **resuelto** en la Fase 3. `toString()` de una trabajadora con turnos (o de un turno) daba `StackOverflowError` y el de un usuario o una cita mostraba el hash de la contraseña (`hashCode()` no desbordaba). Las entidades usan `@Getter @Setter`: sin `toString`/`equals`/`hashCode` generados (igualdad por instancia, la que garantiza Hibernate en una sesión). Fijado en `EntidadesTest`. No vuelvas a poner `@Data` en una entidad JPA.
11. **Editar el perfil propio puede pisar un cambio que haga a la vez la administración** (encontrado en el `/code-review` del cierre de la Fase 4; ya existía). `UsuarioService.editarPerfil` modifica la `Usuario` del principal, cargada por el filtro JWT al empezar la petición, y `save()` (merge) escribe todas sus columnas: si entre medias la administración le cambia el email (`PUT /api/admin/clientes/{id}`), ese cambio se pierde. Es una carrera dentro de una sola petición (el filtro recarga la usuaria en cada una). Arreglo previsto, con `tdd`: recargar la usuaria por id en una transacción y cambiar solo nombre, apellidos y teléfono.
12. **Registrarse con el email de una clienta sin cuenta completa su ficha** (Fase 8, decidido así para que conserve su historial): quien se registre con ese email ve sus citas anteriores. Es el mismo riesgo que ya había (el registro no verifica el email), pero ahora hay historial detrás. Si se añade verificación de email (Fase 11 o después), la ficha debería completarse solo tras verificarlo. **Dos registros a la vez con ese mismo email** (encontrado en el `/code-review` del cierre de la Fase 8): completar la ficha es un `UPDATE` de una fila que ya existe, así que el `unique` del email no frena la carrera y la segunda contraseña pisa a la primera (las dos reciben su token). Caso teórico (dos personas distintas registrándose con el mismo email en el mismo instante); arreglo previsto, con `tdd`, si se añade verificación de email: bloquear la ficha al leerla (`SELECT … FOR UPDATE`) o completar solo `WHERE password IS NULL`.
13. ~~Las horas de las citas se desplazaban una hora en local~~: **resuelto** en la Fase 8. La URL llevaba `serverTimezone=UTC` y el backend en local corre en la hora de Madrid, así que el conector convertía las `DATETIME` al leer y al escribir: lo que entraba por SQL (los datos de ejemplo) se veía una hora más tarde (dos en verano). Ahora la conexión nunca convierte zonas (`preserveInstants=false` en `application.properties`, fuera de la URL para que también lo usen los tests) y la hora del salón se guarda tal cual, también en docker. Los tests corren en la hora de Madrid (`-Duser.timezone` en surefire y PIT). Fijado en `HoraDelSalonTest`. Las citas que la app guardó en local antes del arreglo se ven una hora antes (o dos, en verano): se mueven desde la agenda o se recrea la base de datos.
9. Detalles menores: ~~`RopositorioPeriodoNoDisp` (errata)~~ (resuelto en la Fase 4: `RepositorioPeriodoNoDisponible`); ~~`tailwind.config.cjs` con sintaxis ESM~~ (resuelto en la Fase 5: ahora es `tailwind.config.js`, ESM, y coincide con `components.json`); ~~`README.md` en UTF-16~~ (resuelto en la Fase 6: UTF-8, con la guía para arrancar en local).

No te conectes a la base de datos antigua de Railway ni a ningún servicio remoto. Todo se ejecuta contra el MySQL de docker en local.

Las reglas de negocio de las citas (`CitaService`) están en `backend-springboot/CLAUDE.md`.

---

## Skills y cuándo usar cada una

Están en `~/.claude/skills/`. Este es el orden de trabajo:

| Situación | Skill |
|---|---|
| Vas a cambiar código que **no tiene tests** (casi todo, al principio) | `characterisation-tests` **primero**: fija lo que el código hace hoy, aunque sea un bug |
| Reestructurar sin cambiar comportamiento, con los tests en verde | `refactoring` |
| Añadir o cambiar comportamiento, o corregir un bug | `tdd` (RED → GREEN → REFACTOR) |
| Diseñar o rehacer la interfaz de un módulo o servicio | `codebase-design` |
| Investigar estilos, paletas, fuentes y requisitos de UX (contraste, tamaño táctil, movimiento) | `ui-ux-pro-max` |
| Decidir la dirección visual y el carácter de páginas y componentes (que no parezca una plantilla) | `frontend-design` |
| Añadir, tematizar o componer componentes de `components/ui/` (CLI, tokens, variantes) | `shadcn` |
| Revisar la interfaz ya hecha (accesibilidad, foco, formularios, estados) al terminar cada página | `web-design-guidelines` |
| Tests del frontend | `front-end-testing` + `react-testing` |

Herramientas integradas: `/code-review` antes de cerrar cada fase y `/security-review` en todo lo que toque autenticación, JWT, roles o `SecurityConfig`.

### Reglas que las skills dan por hecho

- **Primero un baseline en verde.** No se refactoriza código que no tenga tests. Si no los tiene, primero se escriben tests de caracterización.
- **Los bugs que aparezcan al caracterizar no se arreglan sobre la marcha.** Se fija el comportamiento actual en un test, se anota el bug y se le comenta al usuario. Su arreglo es un cambio de comportamiento aparte, con `tdd`.
- **Refactor y cambios de comportamiento nunca van en el mismo paso** (ni en el mismo commit).
- **Un cambio lógico por paso.** Tras cada paso se ejecutan los tests afectados. Si fallan, se revierte el paso en vez de "arreglar hacia delante".
- **Evaluación del refactor:** antes de editar, lista los candidatos con `Critical:` / `High:` / `Nice:` / `Skip:` y termina con `Decision:` (formato de la skill `refactoring`).
- **DRY se aplica al conocimiento, no al código que se parece.** Dos reglas de negocio que hoy coinciden (por ejemplo, la duración de dos servicios) no se fusionan.
- **Nada especulativo:** no añadas validaciones, abstracciones ni funcionalidades que ningún test o requisito pida.
- **Mutation testing al cierre de cada fase**, no tras cada paso: PIT en el backend y StrykerJS en el frontend (instalados al cerrar la Fase 1; comandos en "Comandos"). Se ejecutan sobre el código cambiado en la fase. Los mutantes equivalentes (que ningún test puede distinguir) se anotan y no se persiguen.

### Rediseño visual

Las reglas del rediseño están en `frontend-react/CLAUDE.md`.

---

## Testing

Las reglas de testing están en `backend-springboot/CLAUDE.md` (JUnit 5 + Testcontainers) y en `frontend-react/CLAUDE.md` (Vitest + jsdom + Testing Library).

---

## Convenciones

- **Nombres del dominio en español**, coherentes con lo que ya existe: `Cita`, `Trabajador`, `Turno`, `Servicio`, `PeriodoNoDisponible`…
- Backend por capas: controller (solo HTTP) → service (reglas de negocio) → repository. Las entidades JPA nunca salen por la API: siempre DTOs. La validación de entrada va con `jakarta.validation` en los DTOs.
- Frontend: todas las llamadas HTTP pasan por `apiClient` (`router/api.js`) o por servicios que lo usen. Nada de URLs a pelo ni instancias sueltas de axios. Formularios con react-hook-form + zod.
- Componentes de `components/ui/` (shadcn): se generan con la CLI de shadcn y no se reescriben a mano sin motivo.

## Git

- **No hagas commits sin aprobación explícita del usuario.**
- Trabaja en ramas por fase (por ejemplo `refactor/fase-0-seguridad`), nunca directamente en `main`.
- Mensajes: `test: …`, `refactor: …`, `feat: …`, `fix: …`, `style: …`, `chore: …`. Un commit nunca mezcla refactor con funcionalidad.
