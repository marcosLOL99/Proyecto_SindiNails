// Arranca el backend de los tests E2E (lo lanza el webServer de playwright.config.js).
//
// 1. Recrea el MySQL de los tests (servicio db-e2e de docker-compose.yml, sin volumen):
//    cada ejecución empieza con una base de datos vacía.
// 2. Arranca el backend contra ella, en su propio puerto, con los datos de ejemplo.
//    Así no toca la base de datos de desarrollo ni choca con el backend de `npm run dev`.
//
// El resto de la configuración (usuario de MySQL, secreto JWT) sale del .env de la raíz, igual que en desarrollo.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { PUERTO_BACKEND, PUERTO_BD } from "./puertos.js";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const enWindows = process.platform === "win32";

const bd = spawnSync(
  "docker",
  ["compose", "--profile", "e2e", "up", "-d", "--force-recreate", "--wait", "db-e2e"],
  { cwd: raiz, stdio: "inherit", env: { ...process.env, DB_E2E_PORT: String(PUERTO_BD) } },
);
if (bd.status !== 0) {
  console.error("No se pudo arrancar la base de datos de los tests E2E. ¿Está Docker Desktop abierto?");
  process.exit(1);
}

const carpetaBackend = path.join(raiz, "backend-springboot");
const mvnw = path.join(carpetaBackend, enWindows ? "mvnw.cmd" : "mvnw");
// En Windows, un .cmd solo se lanza a través de la consola (shell), y entonces va en una sola cadena.
const backend = spawn(`"${mvnw}" spring-boot:run -q`, {
  cwd: carpetaBackend,
  stdio: "inherit",
  shell: true,
  env: {
    ...process.env,
    SERVER_PORT: String(PUERTO_BACKEND),
    DB_PORT: String(PUERTO_BD),
    DATOS_DE_EJEMPLO: "true",
  },
});
backend.on("exit", (codigo) => process.exit(codigo ?? 1));
