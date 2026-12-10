# SindiNails

**Web de reservas y gestión para un salón de uñas.** Las clientas reservan su cita desde el móvil en unos pocos toques, y el salón lleva desde su propio panel la agenda, los cobros, las clientas, el equipo, los horarios y los informes.

Está hecha para [Sindi Nails Beauty Studio](https://www.instagram.com/sindi_nails_beauty_studio), un salón de Gondomar (Pontevedra), con su catálogo real de servicios y precios.

![Java 21](https://img.shields.io/badge/Java-21-5B3BD6) ![Spring Boot 3.5](https://img.shields.io/badge/Spring_Boot-3.5-5B3BD6) ![React 19](https://img.shields.io/badge/React-19-5B3BD6) ![MySQL 8](https://img.shields.io/badge/MySQL-8-5B3BD6) ![Tests](https://img.shields.io/badge/tests-361_backend_·_413_frontend_·_E2E-2B2350) ![WCAG 2.2 AA](https://img.shields.io/badge/accesibilidad-WCAG_2.2_AA-2B2350)

![La portada de SindiNails en el ordenador](docs/capturas/ordenador-portada.webp)

> **Estado:** terminado el refactor completo y el rediseño (fases 0 a 10 de [`PLAN.md`](PLAN.md)). Falta la Fase 11, preparar la publicación: de momento funciona en local.

---

## Capturas

**Para las clientas, en el móvil** (la mayoría reserva desde ahí):

| Portada | Reservar | Mis citas | La agenda del salón |
|:---:|:---:|:---:|:---:|
| <img src="docs/capturas/movil-portada.webp" alt="Portada en el móvil" width="200"> | <img src="docs/capturas/movil-reserva.webp" alt="Reserva: profesional, día en el calendario y hora" width="200"> | <img src="docs/capturas/movil-mis-citas.webp" alt="Mis citas: la próxima cita y el historial" width="200"> | <img src="docs/capturas/movil-agenda.webp" alt="La agenda del panel en el móvil, con la barra de navegación inferior" width="200"> |

**El panel del salón, en el ordenador:**

![Agenda del día: una columna por trabajadora, con sus citas, una ausencia por formación y las horas fuera de turno](docs/capturas/panel-agenda.webp)

| Caja del día | Ficha de una clienta | Equipo |
|:---:|:---:|:---:|
| <img src="docs/capturas/panel-caja.webp" alt="Caja del día: cobros con su método y totales por método"> | <img src="docs/capturas/panel-ficha-de-clienta.webp" alt="Ficha de una clienta: lo gastado, visitas, notas internas, próximas citas e historial"> | <img src="docs/capturas/panel-equipo.webp" alt="Editar una trabajadora: color en la agenda, si recibe citas y qué servicios hace"> |

Las capturas se sacan solas sobre los datos de ejemplo (`npm run capturas`, en [`e2e/capturas.spec.js`](frontend-react/e2e/capturas.spec.js)).

---

## Qué se puede hacer

### Las clientas

- **Ver los servicios** por categoría, con su precio y duración.
- **Reservar** en cuatro pasos: el servicio, quién lo hace (solo salen las profesionales que lo hacen), el día (el calendario tacha los días sin huecos) y la hora (horas libres de mañana y tarde, cada 15 minutos).
- **Gestionar sus citas:** la próxima cita, el historial y cancelar una cita con al menos 12 horas de antelación.
- Registrarse e iniciar sesión, y al entrar volver a la página que querían ver.

### El salón

- **Hoy:** las cifras del día, lo que requiere atención (citas sin cerrar, cobros pendientes, quién falta) y las próximas citas.
- **Agenda** por día o por semana, con una columna por trabajadora. Desde un hueco libre se da una cita, y las citas se mueven, se cobran, se cancelan o se marcan como «No vino».
- **Caja:** los cobros del día (efectivo, tarjeta o Bizum) y sus totales. Se puede cobrar por adelantado y deshacer un error.
- **Clientas:** búsqueda, ficha con lo gastado, visitas y notas internas (alergias, preferencias). También se puede dar de alta a clientas sin cuenta en la web, que conservan su historial si después se registran.
- **Catálogo:** categorías y servicios ordenables, y servicios ocultos que no salen en la web pero se pueden dar desde el panel.
- **Equipo:** qué servicios hace cada trabajadora, su color en la agenda y si puede recibir citas.
- **Horarios:** horario habitual de cada trabajadora y días cambiados a mano. Los turnos se generan solos ocho semanas por delante, y nunca se guarda un cambio que deje fuera una cita ya reservada.
- **Ausencias:** vacaciones, formación o cierres de todo el salón, por días enteros o por horas.
- **Informes** por semana, mes o año: lo cobrado y la ocupación, comparados con el periodo anterior (y, si está en curso, con el anterior «a estas alturas»).

---

## Tecnologías

| | |
|---|---|
| **Backend** | Java 21, Spring Boot 3.5 (Web, Data JPA, Security, Validation), JWT (jjwt), MySQL 8, Flyway |
| **Frontend** | React 19, Vite 7, React Router 7, Tailwind CSS, shadcn/ui (Radix), react-hook-form + zod, axios |
| **Tests** | JUnit 5 + Testcontainers (MySQL real), Vitest + Testing Library + MSW, Playwright + axe-core, PIT y StrykerJS (mutation testing) |
| **Entorno** | Docker Compose (MySQL, backend y frontend servido con nginx) |

---

## Arquitectura

```mermaid
flowchart LR
  N["Navegador<br/>React 19"] -- "/api (JSON + JWT)" --> C
  subgraph Backend["Spring Boot"]
    C["Controladores<br/>(solo HTTP, DTOs)"] --> S["Servicios<br/>(reglas de negocio)"] --> R["Repositorios<br/>(Spring Data JPA)"]
  end
  R --> DB[("MySQL 8<br/>esquema con Flyway")]
```

Algunas decisiones que merece la pena contar:

- **Reglas de negocio con tests que las fijan.** Una cita debe caber entera en un turno, sin pisar ausencias ni otras citas, nunca en el pasado y cancelable solo con 12 h de antelación, entre otras reglas. Están en los servicios del backend y descritas en [`backend-springboot/CLAUDE.md`](backend-springboot/CLAUDE.md).
- **Reservas simultáneas.** Dos clientas que piden el mismo hueco a la vez no pueden quedárselo las dos. Cada reserva bloquea primero la fila de la trabajadora (`SELECT … FOR UPDATE`), así que las de una misma trabajadora van de una en una y las de trabajadoras distintas siguen en paralelo. Lo prueban tests con hilos concurrentes contra un MySQL real.
- **Errores claros en toda la API.** 400 si los datos no valen, 401 sin sesión, 403 sin permiso, 404 si no existe y 409 si se incumple una regla de negocio, siempre con un mensaje en español que la web enseña tal cual.
- **La hora del salón.** "Ahora" es siempre la hora de Madrid, la del salón, y no la del servidor. Las horas se guardan sin conversiones de zona, los tests congelan el reloj, y la agenda calcula en minutos del reloj para que los días del cambio de hora (de 23 o 25 horas) no descuadren.
- **Esquema versionado.** Las tablas las crean las migraciones de Flyway, e Hibernate solo comprueba que coinciden con las entidades. Las entidades JPA nunca salen por la API: siempre DTOs.
- **Frontend por capas.** Las llamadas a la API van en `services/`, la lógica de cada página en un hook propio (`useReserva`, `useAgenda`…) y los cálculos sin React en `lib/` (huecos libres, periodos de los informes…), con sus tests. Cada página se descarga al visitarla, así que una clienta no descarga el panel del salón.
- **Diseño propio y accesible.** El sistema de diseño «Trazo» sale del logo del salón ([`DISENO.md`](frontend-react/DISENO.md)). Los colores son tokens y un test comprueba el contraste de cada par texto/fondo. La web cumple WCAG 2.2 AA: se usa entera con el teclado, el foco siempre se ve y los botones dicen qué hacen al lector de pantalla.

---

## Calidad

| | |
|---|---|
| **361 tests del backend** | JUnit 5 contra un MySQL real levantado con Testcontainers en cada ejecución: reglas de negocio, API, seguridad, concurrencia y datos de ejemplo. |
| **413 tests del frontend** | Vitest + Testing Library, probando lo que hace la usuaria (por rol y etiqueta, con clics y teclado) y no el markup, con la API simulada con MSW. |
| **Tests E2E** | Playwright contra la web de verdad (su propio MySQL, backend y frontend): una clienta se registra y reserva desde el móvil; el salón da una cita y la cobra desde la agenda. |
| **Accesibilidad automatizada** | axe (WCAG 2.2 A y AA) en cada página, menú y diálogo, en el móvil y en el ordenador, y un recorrido con el tabulador que comprueba que el foco se ve y nada lo tapa. |
| **Mutation testing** | PIT (backend) y StrykerJS (frontend) al cierre de cada fase, para comprobar que los tests de verdad detectan los cambios en el código. |
| **Lint** | ESLint sin ningún aviso. |

---

## Cómo se ha hecho

El proyecto empezó en noviembre de 2025 como una primera versión que funcionaba, pero sin tests y con bugs en las reglas de las citas. Después lo **refactoricé y rediseñé por completo en 11 fases**, cada una en su rama y fusionada con un commit que la resume:

| Fase | |
|---|---|
| 0–1 | Entorno local reproducible (Docker, secretos fuera del código) y **tests de caracterización** de las reglas de las citas: primero se fija lo que hace el código, después se corrigen los bugs encontrados. |
| 2–4 | API y seguridad (401/403 correctos, errores con mensaje), el resto del backend caracterizado y corregido, refactor por capas y esquema con Flyway. |
| 5 | La lógica del frontend fijada por tests y separada de la presentación, antes de tocar el diseño. |
| 6–7 | Sistema de diseño «Trazo» y rediseño de la parte pública y del área de clientas. |
| 8–9 | Panel de administración nuevo, con funcionalidad que no existía: agenda, cobros, caja, fichas de clientas, equipo, horarios, ausencias e informes. |
| 10 | Calidad final: tests E2E, auditoría de accesibilidad y rendimiento. |
| 11 | *(pendiente)* Preparar la publicación. |

**Forma de trabajar.** Cada paso es pequeño, se prueba y se valida antes de pasar al siguiente:

- Tests de caracterización antes de tocar código sin tests.
- **TDD** (rojo → verde → refactor) para cada cambio de comportamiento, comprobando que cada test nuevo puede fallar.
- Los refactors nunca van en el mismo commit que un cambio de comportamiento.
- Al cerrar cada fase: mutation testing, revisión del código (y de seguridad, si se tocó la autenticación) y una lista de "peligros conocidos" al día en [`CLAUDE.md`](CLAUDE.md).

**Con un asistente de IA.** Lo he desarrollado con [Claude Code](https://claude.com/claude-code) como pareja de programación. Yo marcaba el plan, las prioridades, la funcionalidad y la dirección visual, y revisaba y validaba cada paso antes de seguir. Las reglas que el asistente debía cumplir (metodología, convenciones y lo aprendido en cada fase) están escritas en los `CLAUDE.md` del repositorio. Por eso los commits llevan la línea `Co-Authored-By: Claude`.

---

## Probarlo en local

Hace falta [Docker Desktop](https://www.docker.com/products/docker-desktop/) abierto.

```bash
git clone https://github.com/marcosLOL99/Proyecto_SindiNails.git
cd Proyecto_SindiNails
cp .env.example .env    # y en JWT_SECRET_KEY pega un secreto nuevo: openssl rand -base64 32
docker compose up --build
```

Abre **http://localhost**. La primera vez la base de datos se llena con datos de ejemplo: el catálogo del salón, tres trabajadoras (dos con horario, así que siempre hay huecos) y unas citas. Todas las cuentas usan la contraseña `sindinails`:

| Cuenta | Para ver |
|---|---|
| `admin@sindinails.local` | El panel del salón |
| `laura@sindinails.local` | El área de una clienta, con citas |

Para desarrollar (Java 21 y Node.js, con recarga al guardar), ejecutar los tests y resolver problemas: [`INSTALACION.md`](INSTALACION.md).

---

## Estructura

```
├── backend-springboot/          API REST (Spring Boot)
│   └── src/main/
│       ├── java/…/backend/      controller · service · repository · model · dto · security · exception
│       └── resources/db/        migraciones de Flyway y datos de ejemplo
├── frontend-react/              Web (React + Vite)
│   ├── src/
│   │   ├── pages/               publico · cliente · admin (una carpeta por sección del panel)
│   │   ├── services/            llamadas a la API, una por recurso
│   │   ├── lib/                 cálculos sin React (agenda, horarios, informes…)
│   │   └── components/          layout, formularios, estados y componentes de shadcn/ui
│   └── e2e/                     tests E2E y de accesibilidad (Playwright)
├── docs/capturas/               las imágenes de este README
├── docker-compose.yml           MySQL, backend y frontend
└── PLAN.md                      el plan por fases
```

## Documentación

- [`PLAN.md`](PLAN.md): el plan por fases y lo que queda.
- [`INSTALACION.md`](INSTALACION.md): instalación en un equipo nuevo, desarrollo y problemas frecuentes.
- [`CLAUDE.md`](CLAUDE.md): reglas del proyecto, comandos y peligros conocidos (resueltos y pendientes).
- [`backend-springboot/CLAUDE.md`](backend-springboot/CLAUDE.md): las reglas de negocio, una por una.
- [`frontend-react/CLAUDE.md`](frontend-react/CLAUDE.md) y [`frontend-react/DISENO.md`](frontend-react/DISENO.md): la estructura del frontend y el sistema de diseño.

## Autor

**Marcos Antonio González Flores** · [GitHub](https://github.com/marcosLOL99)
