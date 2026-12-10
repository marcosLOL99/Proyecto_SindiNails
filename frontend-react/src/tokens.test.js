import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cwd } from "node:process";
import { describe, it, expect } from "vitest";

// Los colores del tema son variables CSS en HSL ("252 100% 99%") dentro de :root, en index.css.
// Se lee del disco porque Vitest sustituye los .css importados por una cadena vacía (también con ?raw).
// Vitest se ejecuta siempre desde frontend-react/.
const css = readFileSync(resolve(cwd(), "src/index.css"), "utf8");

function token(nombre) {
  const encontrado = css.match(new RegExp(`--${nombre}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`));
  if (!encontrado) throw new Error(`Falta el token --${nombre} en index.css`);
  return encontrado.slice(1).map(Number);
}

function luminancia([h, s, l]) {
  // HSL → RGB (0–1) → luminancia relativa de WCAG 2.
  const sat = s / 100;
  const lum = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(lum, 1 - lum);
  const canal = (n) => lum - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const lineal = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [canal(0), canal(8), canal(4)].map(lineal);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a, b) {
  const [claro, oscuro] = [luminancia(token(a)), luminancia(token(b))].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

describe("tokens de color", () => {
  it.each([
    ["foreground", "background"],
    ["card-foreground", "card"],
    ["popover-foreground", "popover"],
    ["primary-foreground", "primary"],
    ["primary", "background"],
    ["secondary-foreground", "secondary"],
    ["muted-foreground", "muted"],
    ["muted-foreground", "background"],
    ["accent-foreground", "accent"],
    ["destructive-foreground", "destructive"],
    ["destructive", "background"],
    ["destello-foreground", "destello"],
    // Pie de página: fondo de tinta.
    ["background", "foreground"],
    ["secondary", "foreground"],
    // Menú del panel de administración.
    ["panel-foreground", "panel"],
    ["panel-muted-foreground", "panel"],
    ["panel-foreground", "panel-accent"],
    ["panel-muted-foreground", "panel-accent"],
  ])("el texto %s sobre %s tiene un contraste de al menos 4,5:1", (texto, fondo) => {
    expect(contraste(texto, fondo)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["input", "background"],
    ["ring", "background"],
    ["trazo", "background"],
    ["destello", "foreground"], // foco de los enlaces del pie
    ["destello", "panel"], // foco y sección elegida en el menú del panel
    ["destello", "panel-accent"],
    // El color de cada trabajadora (Fase 9): el punto junto a su nombre y el borde de sus citas (sobre lila).
    ...["rosa", "coral", "mostaza", "oliva", "salvia", "agua", "lavanda", "ciruela"].flatMap((color) => [
      [`trabajadora-${color}`, "background"],
      [`trabajadora-${color}`, "secondary"],
    ]),
  ])("el elemento gráfico %s sobre %s tiene un contraste de al menos 3:1", (grafico, fondo) => {
    expect(contraste(grafico, fondo)).toBeGreaterThanOrEqual(3);
  });
});
