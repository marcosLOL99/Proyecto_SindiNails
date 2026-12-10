// Auditoría automática de accesibilidad (axe, WCAG 2.2 A y AA y buenas prácticas) de cada página, en el
// móvil y en el ordenador: recién cargada y con lo que solo sale al usarla (menús, diálogos, errores).
// Corre contra la web de verdad (Vite + backend + MySQL con los datos de ejemplo).
// Axe no lo ve todo: el orden del foco, que se entienda con el lector de pantalla o que el teclado
// llegue a todo se revisan a mano.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const REGLAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const describir = (infracciones) =>
  infracciones
    .map(
      ({ id, impact, help, nodes }) =>
        `[${impact}] ${id}: ${help}\n` +
        nodes
          .map((nodo) => `    ${nodo.html}\n      ${nodo.failureSummary.replaceAll("\n", "\n      ")}`)
          .join("\n"),
    )
    .join("\n");

// Lo que se carga al abrir la página ya ha llegado.
const cargada = async (page) => {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByText(/^(Cargando|Comprobando)\b.*…$/)).toHaveCount(0);
};

// Se apuntan todas las infracciones de la página (expect.soft) y el test sigue con la siguiente.
// `soloDentro`: un selector, para auditar solo esa parte.
const auditar = async (page, que, soloDentro) => {
  // Con un diálogo apareciendo, axe mediría los colores a medio fundido.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animacion) => animacion.effect?.getComputedTiming().endTime !== Infinity)
        // Una animación cancelada (lo que se anima desaparece, como «Cargando la página…») ya no cuenta.
        .map((animacion) => animacion.finished.catch(() => {})),
    ),
  );
  const axe = new AxeBuilder({ page }).withTags(REGLAS);
  if (soloDentro) axe.include(soloDentro);
  const { violations } = await axe.analyze();
  expect.soft(violations, `${que}:\n${describir(violations)}`).toEqual([]);
};

const auditarPagina = async (page, ruta) => {
  await page.goto(ruta);
  await cargada(page);
  // Axe solo comprueba que el idioma exista y sea válido, no que sea el del texto.
  expect.soft(await page.locator("html").getAttribute("lang"), `${ruta}: el idioma de la página`).toBe("es");
  await auditar(page, ruta);
};

// Abre un diálogo (o un menú) con el botón, lo audita y lo cierra con Escape.
const auditarAlPulsar = async (page, boton, que, { abierto = page.getByRole("dialog"), soloDentro } = {}) => {
  await boton.click();
  await expect(abierto).toBeVisible();
  await expect(abierto.getByText(/^(Cargando|Comprobando)\b.*…$/)).toHaveCount(0);
  await auditar(page, que, soloDentro);
  await page.keyboard.press("Escape");
  await expect(abierto).toBeHidden();
};

// Recorre la página con Tab desde el principio («Saltar al contenido») hasta que el foco sale de ella.
// En cada parada, el foco tiene que verse (contorno o anillo) y no quedar tapado (la cabecera fija, la barra
// del panel en el móvil…): se mira qué hay encima en el centro y a un cuarto de cada lado.
const recorrerConElTeclado = async (page, que) => {
  // Tras un clic, el navegador no pinta el foco que se da desde el código (:focus-visible): antes, una tecla.
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Saltar al contenido" }).focus();
  const problemas = [];
  for (let paradas = 1; ; paradas++) {
    const parada = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const repetida = el.dataset.recorrido === "1";
      el.dataset.recorrido = "1";
      const estilo = getComputedStyle(el);
      const seVe =
        (estilo.outlineStyle !== "none" && parseFloat(estilo.outlineWidth) > 0) || estilo.boxShadow !== "none";
      const r = el.getBoundingClientRect();
      const tapada = [r.left + r.width / 4, r.left + r.width / 2, r.right - r.width / 4].some((x) => {
        const encima = document.elementFromPoint(x, r.top + r.height / 2);
        return encima && !el.contains(encima) && !encima.contains(el);
      });
      const nombre = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim();
      return { que: `${el.tagName.toLowerCase()} «${nombre.slice(0, 60)}»`, repetida, seVe, tapada };
    });
    if (!parada) break;
    if (parada.repetida || paradas > 200) {
      problemas.push(`el foco no sale de la página: vuelve a ${parada.que}`);
      break;
    }
    if (!parada.seVe) problemas.push(`${parada.que}: el foco no se ve`);
    if (parada.tapada) problemas.push(`${parada.que}: queda tapado`);
    await page.keyboard.press("Tab");
  }
  await page.evaluate(() => document.querySelectorAll("[data-recorrido]").forEach((el) => delete el.dataset.recorrido));
  expect.soft(problemas, `${que}, con el teclado`).toEqual([]);
};

// Abre la reserva de la pedicura (solo la hace Sindi, que sale elegida) y espera a los días libres.
// Los días sin huecos se deshabilitan cuando llegan del backend (hoy, a última hora, también): hasta entonces
// no se elige ninguno, como en clienta.spec.js.
const abrirLaReservaDeLaPedicura = async (page) => {
  const diasCargados = page.waitForResponse(
    (respuesta) => new URL(respuesta.url()).pathname === "/api/citas/dias-no-disponibles",
  );
  await page.getByRole("button", { name: "Reservar Pedicura tradicional" }).click();
  await cargada(page);
  await diasCargados;
  await expect(page.getByText("Comprobando los días libres…")).toBeHidden();
};

const elegirElPrimerDiaLibre = (page) =>
  page.getByRole("button", { name: /\d{1,2} de \p{L}+ de \d{4}$/u, disabled: false }).first().click();

const entrar = async (page, email) => {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("sindinails");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
};

test("las páginas públicas", async ({ page }, { project }) => {
  for (const ruta of ["/", "/servicios", "/contacto", "/no-existe"]) {
    await auditarPagina(page, ruta);
  }
  // La zona de los avisos (toasts) la anuncia el lector de pantalla: su nombre también va en español.
  await expect.soft(page.getByRole("region", { name: /^Avisos\b/ })).toBeAttached();
  if (project.name === "móvil") {
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await expect(page.getByRole("navigation", { name: "Menú" })).toBeVisible();
    await auditar(page, "menú del móvil");
  }

  for (const [ruta, boton] of [
    ["/login", "Iniciar sesión"],
    ["/registro", "Crear cuenta"],
  ]) {
    await auditarPagina(page, ruta);
    await page.getByRole("button", { name: boton }).click();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await auditar(page, `${ruta}, con los errores de cada campo`);
  }
});

test("las páginas de la clienta", async ({ page }) => {
  await page.goto("/dashboard");
  await entrar(page, "laura@sindinails.local");
  await cargada(page);
  await auditar(page, "/dashboard");

  await auditarPagina(page, "/servicios");
  await abrirLaReservaDeLaPedicura(page);
  await auditar(page, "/reservar");
  await elegirElPrimerDiaLibre(page);
  const primeraHora = page
    .getByRole("region", { name: "¿A qué hora?" })
    .getByRole("button", { name: /^\d{2}:\d{2}$/ })
    .first();
  await primeraHora.click();
  await auditar(page, "/reservar, con el día y la hora elegidos");
});

test("el panel de administración", async ({ page }, { project }) => {
  await page.goto("/admin");
  await entrar(page, "admin@sindinails.local");
  await cargada(page);
  await auditar(page, "/admin");
  if (project.name === "móvil") {
    // Con el menú abierto, Radix oculta el resto de la página al lector de pantalla y no deja salir el foco:
    // axe daría la página por vacía (sin main ni h1) y con foco en lo oculto. Se audita solo el menú.
    await auditarAlPulsar(page, page.getByRole("button", { name: "Más" }), "menú «Más» del móvil", {
      abierto: page.getByRole("menu"),
      soloDentro: '[role="menu"]',
    });
  }

  await auditarPagina(page, "/admin/agenda?vista=semana");
  await auditarPagina(page, "/admin/agenda");
  await auditarAlPulsar(page, page.getByRole("button", { name: /^Hueco libre de/ }).first(), "nueva cita");
  // Las citas de los datos de ejemplo son de días pasados y del que viene: se busca una en la semana.
  await page.goto("/admin/agenda?vista=semana");
  await cargada(page);
  await auditarAlPulsar(page, page.getByRole("button", { name: /, Confirmada$/ }).first(), "detalle de una cita");

  await auditarPagina(page, "/admin/caja");
  await auditarPagina(page, "/admin/servicios");
  await auditarAlPulsar(page, page.getByRole("button", { name: /^Añadir servicio a/ }).first(), "nuevo servicio");

  await auditarPagina(page, "/admin/equipo");
  await auditarAlPulsar(page, page.getByRole("button", { name: "Nueva trabajadora" }), "nueva trabajadora");

  await auditarPagina(page, "/admin/ausencias");
  await auditarAlPulsar(page, page.getByRole("button", { name: "Nueva ausencia" }), "nueva ausencia");

  await auditarPagina(page, "/admin/clientes");
  await auditarAlPulsar(page, page.getByRole("button", { name: "Nueva clienta" }), "nueva clienta");
  await auditarPagina(page, "/admin/clientes/2");
  await auditarAlPulsar(page, page.getByRole("button", { name: "Editar datos" }), "editar una clienta");

  await auditarPagina(page, "/admin/horarios");
  await auditarAlPulsar(page, page.getByRole("button", { name: "Editar horario" }), "horario habitual");
  await auditarAlPulsar(page, page.getByRole("button", { name: /^Cambiar el/, disabled: false }).first(), "cambiar un día");

  for (const periodo of ["semana", "mes", "año"]) {
    await auditarPagina(page, `/admin/informes?periodo=${periodo}`);
  }
});

test("con el teclado: el foco siempre se ve y nada lo tapa", async ({ page }) => {
  for (const ruta of ["/", "/servicios", "/contacto", "/login", "/registro"]) {
    await page.goto(ruta);
    await cargada(page);
    await recorrerConElTeclado(page, ruta);
  }

  await page.goto("/dashboard");
  await entrar(page, "laura@sindinails.local");
  await cargada(page);
  await recorrerConElTeclado(page, "/dashboard");
  await page.goto("/servicios");
  await abrirLaReservaDeLaPedicura(page);
  await elegirElPrimerDiaLibre(page);
  await expect(
    page.getByRole("region", { name: "¿A qué hora?" }).getByRole("button", { name: /^\d{2}:\d{2}$/ }).first(),
  ).toBeVisible();
  await recorrerConElTeclado(page, "/reservar, con el día elegido");

  await page.evaluate(() => localStorage.clear());
  await page.goto("/admin");
  await entrar(page, "admin@sindinails.local");
  for (const ruta of [
    "/admin",
    "/admin/agenda",
    "/admin/agenda?vista=semana",
    "/admin/caja",
    "/admin/servicios",
    "/admin/equipo",
    "/admin/ausencias",
    "/admin/clientes",
    "/admin/clientes/2",
    "/admin/horarios",
    "/admin/informes",
  ]) {
    await page.goto(ruta);
    await cargada(page);
    await recorrerConElTeclado(page, ruta);
  }
});
