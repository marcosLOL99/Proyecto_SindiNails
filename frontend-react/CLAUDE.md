# CLAUDE.md — frontend (SindiNails)

Complementa el `CLAUDE.md` de la raíz (peligros, comandos, skills, convenciones y Git siguen allí).

## Rediseño visual

- La web debe quedar **totalmente distinta a la actual**. No conserves el aspecto existente por inercia.
- **Dirección elegida: "Trazo"**, descrita en [`DISENO.md`](DISENO.md) (paleta, tipografía, formas y texto). Todo el rediseño la sigue.
- Antes de diseñar una página o una sección, propón la dirección visual al usuario **antes** de implementarla. Cada skill tiene su papel:
  - **`ui-ux-pro-max`**: investigación y datos (estilos, paletas, parejas de fuentes, reglas de UX). Sus resultados son un punto de partida, no la decisión.
  - **`frontend-design`**: manda en la dirección estética. Sigue su proceso (plan de tokens → revisar que no sea la opción genérica → construir → autocrítica) y evita los "defaults" que lista. Si choca con lo que sugiere `ui-ux-pro-max`, gana `frontend-design`.
  - **`shadcn`**: para todo lo que toque `components/ui/` (añadir, tematizar, variantes `cva`). El proyecto usa **JavaScript (`tsx: false`) y Tailwind v3** (`tailwind.config.js`, tokens en `src/index.css`): adapta los ejemplos en TSX y de Tailwind v4 de la skill. No uses `--overwrite` ni `apply` de presets sin aprobación del usuario. Al cargarse ejecuta `npx shadcn@latest info --json`.
  - **`web-design-guidelines`**: revisión al terminar cada página. Sus reglas de texto están pensadas para inglés: en español, mayúscula solo en la primera palabra ("Reservar cita", no "Reservar Cita"). Las reglas pensadas para SSR (hidratación) no aplican.
- Los colores y la tipografía van como **tokens** (variables CSS en Tailwind/shadcn), nunca como hex sueltos en los componentes. Están en `src/index.css` (colores en HSL) y `tailwind.config.js` (`font-sans` = Mulish, `font-display` = Bodoni Moda, colores propios `trazo` y `destello`). Las fuentes se sirven desde el proyecto con `@fontsource-variable` (importadas en `main.jsx`), no desde Google Fonts. `src/tokens.test.js` comprueba el contraste de cada par texto/fondo: si cambias un color o añades un par, actualízalo.
- **Layout común (Fase 6):** `App.jsx` pinta el enlace "Saltar al contenido", la cabecera (`components/Navbar.jsx`), `<main id="contenido">` y el pie (`components/Pie.jsx`, fuera del panel de administración). Los datos de contacto del salón (también el enlace de Instagram) están en `lib/datosDelSalon.js`. Los precios se muestran con `formatearPrecio` de `lib/formato.js` ("20 €", "35,50 €"). Las direcciones que no existen van a `pages/publico/PaginaNoEncontrada.jsx` (ruta `*`).
- **Panel de administración (desde la Fase 8):** tiene su propia estructura en `pages/admin/AdminLayout.jsx`, sin la cabecera ni el pie de la web: menú de tinta con el logo (tokens `panel`, `panel-foreground`, `panel-muted`, `panel-accent`; el foco sobre la tinta va en `destello`) y su `<main id="contenido">`, así que "Saltar al contenido" se salta también el menú. El menú es una barra inferior en el móvil (las secciones de cada día y "Más"), una columna de iconos en la tablet y la columna entera en el ordenador. Las secciones están en la lista `secciones` de `AdminLayout.jsx`.
- **Estados de carga, vacío y error:** usa `Cargando`, `EstadoVacio` y `EstadoError` de `components/estados/Estados.jsx` (con `role="status"` y `role="alert"`), en vez de spinners o textos sueltos. Cada página los adopta en su rediseño (Fases 7 y 8). Los textos de carga terminan en "…" y dicen qué se carga ("Cargando tus citas…").
- **Avisos (desde la Fase 7):** nada de `window.alert`. El resultado de una acción se dice en la propia página, junto a donde ocurrió (`role="status"` si salió bien, `role="alert"` si falló), como la confirmación de la reserva o el aviso de cancelar una cita. Si el botón pulsado desaparece (la cita pasa al historial), el foco va al aviso. Los botones que se envían dicen lo que está pasando ("Reservando…", "Guardando…").
- **Botones repetidos (desde la Fase 7):** si hay varios iguales ("Reservar", "Cancelar cita"), su nombre accesible empieza por el texto visible y dice de qué son ("Reservar Pedicura completa", "Cancelar cita del jueves 10 de diciembre a las 12:15"), para el lector de pantalla y el control por voz.
- **Calendario en español:** `components/ui/calendar.jsx` sale en inglés si no se le pasan `locale`, `labels` y `formatters`. Las de la reserva (`etiquetasDelCalendario` y `formatosDelCalendario` en `pages/cliente/ReservarCita.jsx`) sirven de modelo para los calendarios del panel (8.0).
- **Campos de formulario (desde la Fase 7):** usa `Campo` y `CampoContrasena` de `components/formulario/Campo.jsx` (etiqueta, error en español junto al campo con `aria-invalid` y `aria-describedby`, y botón "Mostrar contraseña"). Los formularios van con `noValidate` y los mensajes los da el esquema de zod; react-hook-form lleva el foco al primer campo con error. Pon a cada campo su `autoComplete` (`email`, `tel`, `given-name`, `current-password`, `new-password`…). Login y registro comparten la estructura de `components/formulario/PaginaDeAcceso.jsx`.
- Requisitos mínimos: accesibilidad (contraste 4.5:1, foco visible, navegación con teclado, labels reales), diseño mobile-first (la mayoría de clientas reservará desde el móvil) y `prefers-reduced-motion` en las animaciones.
- Separa el rediseño de la lógica: los tests prueban **comportamiento** (qué puede hacer el usuario), no markup ni clases CSS. Así sobreviven al rediseño.
- Script de búsqueda: `python "$HOME/.claude/skills/ui-ux-pro-max/scripts/search.py" "<consulta>" --design-system`. Python 3.12 está instalado; si no lo encuentra, la ruta es `%LOCALAPPDATA%\Programs\Python\Python312\python.exe`.

## Estructura de la lógica (desde la Fase 5)

- **`src/services/`**: un módulo por recurso (`citas`, `servicios`, `trabajadoras`, `clientas`, `turnos`, `ausencias`, `autenticacion`) con funciones pequeñas sobre `apiClient` que devuelven los datos (`response.data`). Las páginas y los componentes no conocen las URLs.
- **Hooks junto a cada página** (`pages/<area>/useXxx.js`, por ejemplo `useReserva`, `useMisCitas` o `useGestionCitas`): carga, filtros, reglas y operaciones. La página solo pinta y decide los avisos (en la página o, en el panel, `toast`) y la navegación. En el rediseño se cambia el markup y los hooks se reutilizan tal cual.
- Las operaciones de los hooks que pueden fallar lanzan el error del backend: la página muestra `error.response?.data?.message` o un mensaje genérico.
- Lo que se carga según una elección (horas de un día, días bloqueados, turnos o ausencias de una trabajadora) limpia lo de la elección anterior y descarta las respuestas que llegan tarde (bandera `vigente` en la limpieza del `useEffect`, o un contador con `useRef`). Así nunca se ven ni se borran datos de otra trabajadora u otro día. Los tests lo prueban reteniendo una respuesta de MSW con una promesa.

## Testing — Vitest + jsdom + @testing-library/react + user-event

- Configurado en `vite.config.js` (bloque `test`). El setup común está en `src/test/setup.js`: matchers de jest-dom, `cleanup()` y `localStorage.clear()` tras cada test. Los imports de Vitest son explícitos (`import { describe, it, expect } from "vitest"`), sin globals.
- La API se simula con MSW (`msw/node`, `setupServer`, rutas con `*/api/...`); ejemplo en `components/CitaForm.test.jsx`. No se hacen mocks de `apiClient` ni de axios.
- Los tests del frontend se ejecutan con `TZ=Europe/Madrid` (bloque `test.env` de `vite.config.js`), así las fechas no dependen del equipo.
- Usa los providers reales (`AuthProvider`, `createMemoryRouter`) en vez de hacer mocks de hooks como `useAuth`.
- Comprueba que cada test nuevo puede fallar: rompe temporalmente el código, mira el test en rojo y restaura.
- Las skills `front-end-testing` y `react-testing` recomiendan Vitest Browser Mode. **En este proyecto se usa jsdom**: sigue sus patrones de la variante Testing Library (en `resources/*-legacy.md`) y su filosofía (consultas por rol/label, interacciones de usuario reales, nada de detalles de implementación).
- Playwright E2E queda para más adelante, solo para los flujos críticos (registro → login → reservar cita; admin gestiona una cita).
- Los tests van junto al componente: `Componente.test.jsx`.
