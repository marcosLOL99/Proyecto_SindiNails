# SindiNails

Web de reservas para un salón de uñas: parte pública (inicio, servicios, contacto), área de clienta (reservar y cancelar citas) y panel de administración.

- Instalar un equipo nuevo (programas, `.env`, skills): [`INSTALACION.md`](INSTALACION.md)
- Plan del refactor y del rediseño: [`PLAN.md`](PLAN.md)

## Arrancar en local

Antes de nada: **Docker Desktop abierto** y el archivo `.env` creado en la raíz (paso 4 de `INSTALACION.md`).

### Modo desarrollo (para ir viendo los cambios)

Abre tres terminales de PowerShell **en la raíz del proyecto** (la carpeta `Proyecto_SindiNails`) y ejecuta una línea en cada una:

```powershell
# Terminal 1: base de datos (MySQL en localhost:3307). Se queda en marcha en segundo plano.
docker compose up -d db

# Terminal 2: backend en http://localhost:8080. Listo cuando el log dice "Started BackendProyectoApplication".
cd backend-springboot; .\mvnw.cmd spring-boot:run

# Terminal 3: frontend en http://localhost:5173
cd frontend-react; npm run dev
```

> El `.\` delante de `mvnw.cmd` es obligatorio en PowerShell: sin él dice que "el término no se reconoce". En Git Bash el comando es `./mvnw spring-boot:run`.

Abre **http://localhost:5173**. Los cambios del frontend se ven al guardar, sin recargar; los del backend necesitan pararlo (`Ctrl+C`) y arrancarlo otra vez.

### Todo con Docker (como quedaría publicado)

```powershell
docker compose up --build
```

Abre **http://localhost**. No se actualiza al guardar: tras cada cambio hay que volver a ejecutarlo.

## Cuentas de prueba

Con `DATOS_DE_EJEMPLO=true` en el `.env`, la primera vez que arranca el backend llena la base de datos con datos de ejemplo. Todas las cuentas usan la contraseña **`sindinails`** (solo para desarrollo):

| Cuenta | Para ver |
|---|---|
| `admin@sindinails.local` | El panel de administración |
| `laura@sindinails.local` | El área de una clienta (una cita próxima, una pasada y una cancelada) |
| `marta@sindinails.local` | El área de otra clienta (una cita próxima) |

Sindi y Ana tienen horario habitual: al arrancar (y cada noche) el backend les completa los turnos hasta 8 semanas por delante, así que siempre hay huecos para reservar. Para empezar de cero con los datos de ejemplo (**borra los datos locales**): `docker compose down -v` y arranca otra vez.

## Parar

- Backend y frontend: `Ctrl+C` en su terminal.
- Base de datos: `docker compose stop` (conserva los datos) o `docker compose down` (borra el contenedor, pero no los datos).

## Si algo falla

| Síntoma | Solución |
|---|---|
| "El término 'mvnw' no se reconoce" | Falta el `.\` (`.\mvnw.cmd`) o no estás en `backend-springboot` |
| `npm`: "la ejecución de scripts está deshabilitada en este sistema" | PowerShell bloquea `npm.ps1`. Usa `npm.cmd run dev`, o permítelo una vez para tu usuario: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `docker` no responde o "cannot connect to the Docker daemon" | Abre Docker Desktop y espera a que diga que está en marcha |
| El backend dice "Port 8080 was already in use" | Ya hay otro backend en marcha en otra terminal: ciérralo con `Ctrl+C` |
| El backend no arranca y menciona Flyway o "non-empty schema" | La base de datos es anterior a la Fase 4: `docker compose down -v` y vuelve a empezar (ver `INSTALACION.md`) |
| La web carga pero sin servicios ni citas | El backend no está en marcha o aún está arrancando |
| La terminal no encuentra `node` o `npm` | Están en `C:\Program Files\nodejs`; abre una terminal nueva |

## Tests

```powershell
cd backend-springboot; .\mvnw.cmd test          # con Docker abierto
cd frontend-react; npm run test:run; npm run lint
cd frontend-react; npm run test:e2e              # con Docker abierto; la primera vez, antes: npx playwright install chromium
```

Los E2E (Playwright) levantan su propia base de datos, backend y web, así que no tocan los datos de desarrollo. Más detalles de cada comando en [`CLAUDE.md`](CLAUDE.md).
