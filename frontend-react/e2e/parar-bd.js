// Al terminar los tests E2E, quita su MySQL (sus datos están en memoria y no hacen falta).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export default function pararBd() {
  spawnSync("docker", ["compose", "--profile", "e2e", "rm", "--stop", "--force", "db-e2e"], {
    cwd: raiz,
    stdio: "inherit",
  });
}
