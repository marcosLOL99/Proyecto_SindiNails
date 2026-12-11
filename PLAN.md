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
| 8 | Panel de administración nuevo (I): base, agenda, cobro y clientas | `feat/fase-8-rediseno-admin` | ✅ Fusionada |
| 9 | Panel de administración nuevo (II): equipo, catálogo e informes | `feat/fase-9-panel-equipo-informes` | ✅ Fusionada |
| 10 | Calidad final: E2E, accesibilidad y rendimiento | `refactor/fase-10-calidad` | ✅ Fusionada |
| 11 | Preparar la publicación | `chore/fase-11-publicacion` | ⏳ En curso |

**Por qué este orden:** primero el backend queda fijado por tests y sin bugs conocidos (3), después se reestructura con esa red (4). Luego se hace lo mismo con la lógica del frontend (5), para que el rediseño (6–7) solo cambie la presentación y los tests de comportamiento sigan en verde. El panel de administración (8–9) no se rediseña sino que se rehace desde cero con funcionalidad nueva (decidido con el usuario el 07/12/2026, con Booksy como referencia de lo que debe poder hacer, no de su aspecto): cada módulo lleva su parte de backend (con `tdd` y migraciones de Flyway) y su página nueva. Al final vienen la calidad de extremo a extremo (10) y la publicación (11).

## Cierre de cada fase (siempre igual)

- [ ] Todos los tests en verde (`./mvnw test` y/o `npm run test:run`) y `npm run lint` sin problemas nuevos.
- [ ] Mutation testing sobre el código cambiado en la fase (PIT y/o StrykerJS). Los mutantes equivalentes se anotan.
- [ ] `/code-review` y, si se tocó autenticación, roles o `SecurityConfig`, `/security-review`.
- [ ] Actualizar "Peligros conocidos" en `CLAUDE.md`.
- [ ] En este `PLAN.md`: la fase pasa a ✅ en la tabla y se borra su sección con todos sus pasos.
- [ ] Merge a `main` con un commit `Merge Fase N: …` que resuma la fase (con la aprobación del usuario).

---

## Fase 11 — Preparar la publicación

Todo se decide con el usuario. Hasta aquí el proyecto solo se usa en local.

**Decidido el 11/12/2026 (paso 11.1):** primero una **demo gratuita** para enseñársela a la dueña del salón. Solo si el salón sigue adelante se publica de verdad, en **Hetzner Cloud** (CX23, o CAX11 si no hay: 2 vCPU y 4 GB en Alemania o Finlandia, unos 8–9 €/mes con IVA y copias) con el mismo `docker compose`. Motivos: backend siempre encendido (la tarea de las 00:05), MySQL sin cambiar de base de datos, web y API en el mismo dominio (ayuda al 11.3) y datos en la UE (las notas pueden llevar datos de salud, art. 9 RGPD). Alternativa si no se quiere administrar un servidor: Railway en EU West con su MySQL (10–20 $/mes, precio variable).

- [x] 11.1 Elegir dónde publicarlo (backend, base de datos y frontend).
- [ ] 11.2 Demo gratuita: el `docker compose` con los datos de ejemplo en un portátil del usuario (Ryzen 7, 16 GB), publicado con Cloudflare Quick Tunnel (`cloudflared tunnel --url http://localhost:80`: gratis, sin cuenta ni dominio, con HTTPS). No hace falta tocar código: nginx sirve la web y `/api` desde el mismo origen. Antes de abrirlo:
    - Cambiar la contraseña de las cuentas de ejemplo (`sindinails`, publicada en el README y en `INSTALACION.md`): con la dirección, cualquiera entraría como administradora. Y un `JWT_SECRET_KEY` propio en el `.env` del portátil.
    - Que el portátil no se suspenda enchufado ni con la tapa cerrada, y que Docker Desktop arranque con Windows (los contenedores ya tienen `restart: unless-stopped`).
    - Avisar a la dueña de que no meta datos reales de clientas.
    - La dirección `trycloudflare.com` cambia cada vez que se reinicia el túnel (también con un reinicio de Windows). Una dirección fija necesita un túnel con cuenta de Cloudflare y un dominio propio.

**Si el salón sigue adelante** (producción en Hetzner):

- [ ] 11.3 Decidir dónde se guarda la sesión (peligro 5: token en `localStorage` frente a cookie `httpOnly`) y aplicarlo con `tdd` y `/security-review`.
- [ ] 11.4 Configuración de producción por variables de entorno: secretos nuevos, CORS, HTTPS, `docker-compose` o equivalente.
- [ ] 11.5 Copias de seguridad de la base de datos (las automáticas de Hetzner y un `mysqldump` diario fuera del servidor) y registro de errores.
- [ ] 11.6 Contenido del salón (pendiente desde la Fase 7, depende del usuario; conviene tenerlo ya para la demo): cambiar las fotos de prueba de `components/inicio/Instagram.jsx` por las elegidas del Instagram del salón (en WebP y a su tamaño: ver "Rendimiento" en `frontend-react/CLAUDE.md`) y conseguir el logo con las líneas oscuras o en vectorial (`DISENO.md`, "Logo").
- [ ] 11.7 Antes de guardar datos reales: contrato de encargado del tratamiento con Hetzner (art. 28 RGPD) y decidir qué hacer con los datos de salud en las notas de las clientas (consentimiento explícito o no apuntarlos).
- [ ] 11.8 Primer despliegue y prueba de los flujos críticos en el entorno real.

---

## Notas e ideas fuera del plan

Funcionalidades nuevas que surjan (por ejemplo, recordatorios de citas) se apuntan aquí y **no** se hacen hasta decidirlo con el usuario: el plan es refactor y rediseño, no funcionalidad nueva.

- Del panel de administración (descartadas por ahora el 07/12/2026, se deciden tras publicar la web porque dependen del hosting o de proveedores externos): recordatorios de citas por SMS o email, pagos online, venta de productos e inventario, reseñas de clientas.
