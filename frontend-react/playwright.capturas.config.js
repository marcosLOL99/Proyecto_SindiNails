// Capturas de pantalla del README (docs/capturas), con el mismo entorno que los tests E2E:
// su MySQL con los datos de ejemplo, su backend y su Vite. `npm run capturas` (Docker Desktop abierto).
import { defineConfig } from "@playwright/test";

import configuracionE2E from "./playwright.config.js";

export default defineConfig({
  ...configuracionE2E,
  reporter: "list",
  projects: [{ name: "capturas", testMatch: "capturas.spec.js" }],
});
