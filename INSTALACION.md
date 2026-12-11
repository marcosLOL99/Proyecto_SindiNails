# Guía de instalación en un equipo nuevo (Windows)

Pasos para dejar un equipo nuevo listo para trabajar en SindiNails con Claude Code. Se tarda unos 30-40 minutos, casi todo en descargas.

> **Antes de empezar, en el equipo antiguo:** sube el trabajo a GitHub (`git push origin main` y las ramas que quieras conservar). El equipo nuevo clona desde GitHub: lo que no esté subido no llega.

---

## 1. Programas

Abre **PowerShell** y ejecuta cada línea. Cuando `winget` pida permisos de administrador, acéptalos.

```powershell
winget install --id Git.Git -e
winget install --id Docker.DockerDesktop -e
winget install --id EclipseAdoptium.Temurin.21.JDK -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Python.Python.3.12 -e
```

| Programa | Para qué |
|---|---|
| Git | Clonar el repositorio. Incluye **Git Bash**, que usa Claude Code en Windows |
| Docker Desktop | MySQL en local y los tests del backend (Testcontainers) |
| JDK 21 | Compilar y ejecutar el backend (Maven va incluido en el proyecto: `mvnw`) |
| Node.js LTS | Frontend (Vite, tests, lint) |
| Python 3.12 | El buscador de la skill `ui-ux-pro-max` |

Después:

1. **Reinicia el equipo**: Docker Desktop necesita WSL 2, y así la terminal encuentra `git`, `node`, `java` y `python`.
2. **Abre Docker Desktop** y espera a que diga que está en marcha. Debe estar abierto siempre que trabajes en el proyecto.
3. Comprueba en una terminal nueva:
   ```powershell
   git --version; java -version; node --version; npm --version; python --version; docker info --format '{{.ServerVersion}}'
   ```
   Si `python` abre la Microsoft Store, desactiva el alias en *Configuración → Aplicaciones → Configuración avanzada de aplicaciones → Alias de ejecución de aplicaciones* (`python.exe` y `python3.exe`).

## 2. Claude Code

En PowerShell:

```powershell
irm https://claude.ai/install.ps1 | iex
```

Cierra y abre la terminal, ejecuta `claude` e inicia sesión con tu cuenta.

## 3. Clonar el proyecto

En **Git Bash**, en la carpeta donde quieras el proyecto:

```bash
git clone https://github.com/marcosLOL99/Proyecto_SindiNails.git
cd Proyecto_SindiNails
git config user.name "Tu nombre"
git config user.email "tu@email.com"
```

## 4. Configuración local (`.env`)

El `.env` no está en git (lleva secretos), así que hay que crearlo en cada equipo:

```bash
cp .env.example .env
openssl rand -base64 32
```

Abre `.env` y pega el resultado de `openssl` en `JWT_SECRET_KEY=`. El resto de valores sirven tal cual para trabajar en local (con `DATOS_DE_EJEMPLO=true`, la base de datos nueva se llena con datos de ejemplo: ver el paso 6).

- Usa un secreto **nuevo**; no copies el de otro equipo ni el antiguo que quedó en el historial de git.
- Con un secreto distinto, las sesiones abiertas en el otro equipo no valen aquí: basta con volver a iniciar sesión en la web.

## 5. Skills de Claude Code

Las skills viven en tu carpeta de usuario (`~/.claude/skills/`), no en el repositorio. Copia este bloque entero en **Git Bash**:

```bash
TMP=$(mktemp -d)
SKILLS="characterisation-tests tdd codebase-design front-end-testing react-testing refactoring"

# Seis skills de citypaul/.dotfiles
git clone --depth 1 --filter=blob:none --sparse https://github.com/citypaul/.dotfiles "$TMP/citypaul"
git -C "$TMP/citypaul" sparse-checkout set $(for s in $SKILLS; do echo "claude/.claude/skills/$s"; done)
mkdir -p ~/.claude/skills
for s in $SKILLS; do cp -r "$TMP/citypaul/claude/.claude/skills/$s" ~/.claude/skills/; done

# ui-ux-pro-max (solo esa skill del repositorio)
git clone --depth 1 https://github.com/nextlevelbuilder/ui-ux-pro-max-skill "$TMP/uiux"
cp -r "$TMP/uiux/.claude/skills/ui-ux-pro-max" ~/.claude/skills/
# Su SKILL.md da la ruta del script para instalarla como plugin; instalada a mano, la ruta es $HOME/.claude/skills/...
sed -i 's#\${CLAUDE_PLUGIN_ROOT}/\.claude/skills/ui-ux-pro-max#$HOME/.claude/skills/ui-ux-pro-max#g' ~/.claude/skills/ui-ux-pro-max/SKILL.md

# frontend-design (Anthropic), web-design-guidelines (Vercel) y shadcn (shadcn/ui): una skill de cada repositorio
git clone --depth 1 --filter=blob:none --sparse https://github.com/anthropics/skills "$TMP/anthropic"
git -C "$TMP/anthropic" sparse-checkout set skills/frontend-design
cp -r "$TMP/anthropic/skills/frontend-design" ~/.claude/skills/
git clone --depth 1 --filter=blob:none --sparse https://github.com/vercel-labs/agent-skills "$TMP/vercel"
git -C "$TMP/vercel" sparse-checkout set skills/web-design-guidelines
cp -r "$TMP/vercel/skills/web-design-guidelines" ~/.claude/skills/
git clone --depth 1 --filter=blob:none --sparse https://github.com/shadcn-ui/ui "$TMP/shadcn"
git -C "$TMP/shadcn" sparse-checkout set skills/shadcn
cp -r "$TMP/shadcn/skills/shadcn" ~/.claude/skills/

rm -rf "$TMP"
ls ~/.claude/skills
```

Deben aparecer las diez: `characterisation-tests`, `codebase-design`, `frontend-design`, `front-end-testing`, `react-testing`, `refactoring`, `shadcn`, `tdd`, `ui-ux-pro-max` y `web-design-guidelines`. Si ya tenías las siete primeras, basta con ejecutar el bloque entero otra vez (sobrescribe las existentes con su última versión). Para qué sirve cada una está en `CLAUDE.md` ("Skills y cuándo usar cada una").

Comprueba el buscador de `ui-ux-pro-max`:

```bash
python "$HOME/.claude/skills/ui-ux-pro-max/scripts/search.py" "beauty salon booking" --design-system
```

La skill `shadcn` ejecuta `npx shadcn@latest info --json` cada vez que se carga (necesita Node y conexión la primera vez).

> Se instalaron y revisaron en las versiones `cd4028d` (citypaul/.dotfiles), `6ae86f6` (ui-ux-pro-max-skill), `6e83444` (anthropics/skills), `5a37a63` (vercel-labs/agent-skills) y `c1ead5c` (shadcn-ui/ui). El bloque descarga la versión más reciente: si ha cambiado mucho, revísala antes de usarla.

## 6. Dependencias y primer arranque

```bash
# Frontend
cd frontend-react
npm install          # el aviso de que esbuild no ejecutó su script es normal
npx playwright install chromium   # el navegador de los tests E2E
cd ..

# Base de datos: MySQL vacío; las tablas las crea Flyway al arrancar el backend
docker compose up -d db
```

> **Si tu volumen de la base de datos es anterior a la Fase 4** (se creó con el antiguo `init-db/dump.sql`), el backend no arranca: Flyway encuentra tablas que no ha creado él ("Found non-empty schema(s) … but no schema history table"). Bórralo y créalo de nuevo, **perdiendo los datos locales** de ese equipo: `docker compose down -v` y después `docker compose up -d db`. Si tu `.env` es de antes, añádele la línea `DATOS_DE_EJEMPLO=true` (está en `.env.example`).

Arranca cada parte en su propia terminal:

```bash
# Terminal 1: backend en http://localhost:8080
cd backend-springboot && ./mvnw spring-boot:run

# Terminal 2: frontend en http://localhost:5173
cd frontend-react && npm run dev
```

Abre **http://localhost:5173**. Al arrancar, el backend aplica las migraciones que falten (en el log: `Successfully applied … migration`) y comprueba que el esquema coincide con las entidades.

Con `DATOS_DE_EJEMPLO=true` en el `.env`, el primer arranque llena la base de datos con datos de ejemplo (`backend-springboot/src/main/resources/db/datos-ejemplo`): el catálogo del salón, tres trabajadoras (una inactiva), turnos de lunes a sábado durante dos semanas desde ese día, unas citas y una ausencia. Cuentas, todas con la contraseña **`sindinails`** (solo para desarrollo):

| Cuenta | Rol |
|---|---|
| `admin@sindinails.local` | Administración |
| `laura@sindinails.local` | Clienta (con citas) |
| `marta@sindinails.local` | Clienta |

Sindi y Ana tienen horario habitual: al arrancar (y cada noche) el backend les completa los turnos hasta 8 semanas por delante, así que siempre hay huecos para reservar. Para volver a empezar con datos frescos, `docker compose down -v` (borra los datos locales) y arranca otra vez. Actívalos sobre una base de datos nueva: si ya tiene filas con los mismos ids, esas no se tocan y los datos de ejemplo quedan a medias. Desactivarlos después (`DATOS_DE_EJEMPLO=false`) no impide arrancar: lo ya cargado se queda.

Sin datos de ejemplo (`DATOS_DE_EJEMPLO=false`) la base de datos empieza vacía. Para tener un admin, regístrate en la web y después:

```bash
docker exec -it sindinails-db mysql -uuser -ppassword sindinails_db -e "UPDATE usuarios SET role='ADMIN' WHERE email='tu@email.com';"
```

Cierra sesión y vuelve a entrar para que el token lleve el rol.

## 7. Comprobar que todo funciona

```bash
cd backend-springboot && ./mvnw test        # con Docker abierto; tarda 1-2 minutos
cd ../frontend-react && npm run test:run && npm run lint
npm run test:e2e                            # con Docker abierto; levanta su propia base de datos, backend y web
```

Todos los tests deben pasar y `npm run lint` no debe dar ningún problema.

## 8. Día a día

### Modo desarrollo (para ir viendo los cambios)

Docker Desktop abierto y tres terminales de PowerShell **en la raíz del proyecto**, una línea en cada una:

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

`docker compose up --build` y abre **http://localhost**. No se actualiza al guardar: tras cada cambio hay que volver a ejecutarlo.

### Parar

- Backend y frontend: `Ctrl+C` en su terminal.
- Base de datos: `docker compose stop` (conserva los datos) o `docker compose down` (borra el contenedor, pero no los datos).

### Si algo falla

| Síntoma | Solución |
|---|---|
| "El término 'mvnw' no se reconoce" | Falta el `.\` (`.\mvnw.cmd`) o no estás en `backend-springboot` |
| `npm`: "la ejecución de scripts está deshabilitada en este sistema" | PowerShell bloquea `npm.ps1`. Usa `npm.cmd run dev`, o permítelo una vez para tu usuario: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `docker` no responde o "cannot connect to the Docker daemon" | Abre Docker Desktop y espera a que diga que está en marcha |
| El backend dice "Port 8080 was already in use" | Ya hay otro backend en marcha en otra terminal: ciérralo con `Ctrl+C` |
| El backend no arranca y menciona Flyway o "non-empty schema" | La base de datos es anterior a la Fase 4: `docker compose down -v` y vuelve a empezar (ver el paso 6) |
| La web carga pero sin servicios ni citas | El backend no está en marcha o aún está arrancando |
| La terminal no encuentra `node` o `npm` | Están en `C:\Program Files\nodejs`; abre una terminal nueva |

### Capturas del README

`cd frontend-react; npm run capturas` (Docker abierto) vuelve a sacar las imágenes de `docs/capturas` con el mismo entorno que los tests E2E: llena un día de la agenda con citas de ejemplo y fotografía las páginas en el móvil y en el ordenador. Si cambia una página que sale en el README, vuelve a sacarlas.

---

## 9. Demo pública con Cloudflare Quick Tunnel

Para enseñar la web fuera de casa sin servidor (paso 11.2 de `PLAN.md`): todo con Docker en un ordenador encendido y un túnel de Cloudflare que le da una dirección `https://….trycloudflare.com`. Es gratis y no pide cuenta ni dominio. No hay que tocar código: nginx sirve la web y la API (`/api`) desde la misma dirección.

**Una vez por equipo:** instala `cloudflared` con `winget install --id Cloudflare.cloudflared -e` y abre una terminal nueva. En el `.env`, `DATOS_DE_EJEMPLO=true` y un `JWT_SECRET_KEY` propio (paso 4).

```powershell
# 1. La web con los datos de ejemplo en http://localhost. Las fechas de los datos son relativas al día
#    en que se crea la base de datos: con una base de datos de hace semanas, la agenda sale vacía.
docker compose up -d --build

# 2. OBLIGATORIO antes de abrir el túnel: contraseñas nuevas para las cuentas de ejemplo
#    (la de ejemplo, "sindinails", está en el README). Las muestra al terminar: guárdalas.
& "C:\Program Files\Git\bin\bash.exe" scripts/demo-contrasenas.sh

# 3. El túnel. Escribe la dirección pública en un recuadro ("Your quick Tunnel has been created!").
#    Funciona mientras esta ventana siga abierta; Ctrl+C lo cierra.
cloudflared tunnel --url http://localhost:80
```

- **La dirección cambia** cada vez que se abre el túnel (también tras reiniciar el ordenador). Una fija necesita una cuenta de Cloudflare y un dominio propio.
- **Para dejarlo días en marcha** (por ejemplo, en un portátil): que no se suspenda enchufado ni con la tapa cerrada, y que Docker Desktop arranque con Windows (los contenedores ya se reinician solos; el túnel, no).
- **Sin datos reales de clientas:** es una demo con datos de ejemplo, sin copias de seguridad ni las garantías de producción (11.7 en `PLAN.md`).
- **Parar:** `Ctrl+C` en el túnel y `docker compose stop`.

---

## Qué no se copia entre equipos

| Qué | Dónde vive | Qué hacer |
|---|---|---|
| Código y `CLAUDE.md` | GitHub | `git push` en un equipo, `git pull` en el otro |
| `.env` | Solo en cada equipo | Crearlo con el paso 4 |
| Skills | `~/.claude/skills/` | Paso 5 |
| Esquema de la base de datos | Migraciones de Flyway, en git | Se aplican solas al arrancar el backend |
| Datos de la base de datos | Volumen de Docker de cada equipo | Cada equipo tiene los suyos; parten de los datos de ejemplo, que sí van en git |
| Memoria de Claude Code | `~/.claude/projects/` | No se sincroniza. Las reglas del proyecto están en `CLAUDE.md`, que sí va en git |

Al cambiar de equipo: haz `git push` antes de levantarte y `git pull` al sentarte en el otro.
