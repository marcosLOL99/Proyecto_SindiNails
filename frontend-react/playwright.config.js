// Tests E2E (Playwright): los flujos críticos contra la web de verdad, con su backend y su MySQL.
// Se lanzan con `npm run test:e2e` (Docker Desktop abierto). Ver e2e/arrancar-backend.js.
import { defineConfig, devices } from "@playwright/test";

import { PUERTO_BACKEND, PUERTO_FRONTEND } from "./e2e/puertos.js";

const frontend = `http://localhost:${PUERTO_FRONTEND}`;
const backend = `http://localhost:${PUERTO_BACKEND}`;

export default defineConfig({
  testDir: "./e2e",
  // Todos los tests comparten la misma base de datos: de uno en uno.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  globalTeardown: "./e2e/parar-bd.js",
  use: {
    baseURL: frontend,
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
  },
  projects: [
    // La mayoría de clientas reserva desde el móvil; el salón lleva el panel desde el ordenador.
    { name: "móvil", testMatch: ["clienta.spec.js", "accesibilidad.spec.js"], use: { ...devices["Pixel 7"] } },
    { name: "escritorio", testMatch: ["administracion.spec.js", "accesibilidad.spec.js"], use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    {
      name: "Backend",
      command: "node e2e/arrancar-backend.js",
      // Listo cuando responde una ruta pública: Flyway ya ha creado el esquema y cargado los datos de ejemplo.
      url: `${backend}/api/servicios`,
      // La primera vez Maven compila el backend.
      timeout: 240_000,
      reuseExistingServer: false,
    },
    {
      name: "Frontend",
      command: `npx vite --port ${PUERTO_FRONTEND} --strictPort`,
      url: frontend,
      env: { ...process.env, API_PROXY_TARGET: backend },
      reuseExistingServer: false,
    },
  ],
});
