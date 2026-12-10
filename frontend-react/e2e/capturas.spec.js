// Saca las capturas del README (docs/capturas, en WebP) con `npm run capturas`. No es un test: llena un día
// de la agenda con citas (por la API, como si las hubiera dado el salón) y fotografía las páginas.
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const CARPETA = new URL("../../docs/capturas/", import.meta.url);
const MOVIL = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDENADOR = { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1.5 };

test.setTimeout(240_000);

const api = async (request, metodo, ruta, token, datos) => {
  const respuesta = await request[metodo](`/api${ruta}`, {
    data: datos,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  expect(respuesta.ok(), `${metodo} ${ruta}: ${await respuesta.text()}`).toBe(true);
  return respuesta.status() === 204 ? null : respuesta.json();
};

const tokenDe = async (request, email) =>
  (await api(request, "post", "/auth/login", null, { email, password: "sindinails" })).token;

// La página, sin textos de carga ni animaciones a medias.
const lista = async (page) => {
  await expect(page.getByRole("heading", { level: 1 }).or(page.getByRole("dialog")).first()).toBeVisible();
  await expect(page.getByText(/^(Cargando|Comprobando|Buscando)\b/)).toHaveCount(0);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await page.waitForTimeout(300);
};

// PNG de Playwright → WebP con el propio Chromium.
const guardar = async (page, nombre, opciones = {}) => {
  await lista(page);
  const png = await page.screenshot({ animations: "disabled", caret: "hide", ...opciones });
  const webp = await page.evaluate(async (base64) => {
    const imagen = new Image();
    imagen.src = `data:image/png;base64,${base64}`;
    await imagen.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = imagen.naturalWidth;
    lienzo.height = imagen.naturalHeight;
    lienzo.getContext("2d").drawImage(imagen, 0, 0);
    return lienzo.toDataURL("image/webp", 0.86).split(",")[1];
  }, png.toString("base64"));
  writeFileSync(new URL(`${nombre}.webp`, CARPETA), Buffer.from(webp, "base64"));
};

const contexto = async (browser, dispositivo, token) => {
  const ctx = await browser.newContext({ ...dispositivo, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" });
  if (token) await ctx.addInitScript((t) => localStorage.setItem("token", t), token);
  return ctx.newPage();
};

test("capturas del README", async ({ browser, request }) => {
  mkdirSync(CARPETA, { recursive: true });
  const admin = await tokenDe(request, "admin@sindinails.local");
  const laura = await tokenDe(request, "laura@sindinails.local");

  // El día de la cita de Laura en los datos de ejemplo (dentro de dos días, nunca domingo): se llena ese día.
  const citas = await api(request, "get", "/admin/citas", admin);
  const dia = citas.find((c) => c.id === 1).fechaHoraInicio.slice(0, 10);

  const clientas = [];
  for (const [nombre, apellidos, telefono] of [
    ["Sofía", "Navarro", "611223344"],
    ["Elena", "Castro", "622334455"],
    ["Paula", "Gil", "633445566"],
    ["Nerea", "Ortiz", "644556677"],
    ["Irene", "Molina", "655667788"],
  ]) {
    clientas.push((await api(request, "post", "/admin/clientes", admin, { nombre, apellidos, telefono })).id);
  }
  const [sofia, elena, paula, nerea, irene] = clientas;
  const SINDI = 1;
  const ANA = 2; // Ese día tiene formación por la mañana (ausencia de los datos de ejemplo).
  for (const [cliente, trabajador, servicio, hora] of [
    [sofia, SINDI, 9, "11:00"], // Uñas de gel, 105 min
    [elena, SINDI, 3, "13:00"], // Manicura tradicional
    [paula, SINDI, 23, "16:00"], // Pedicura spa semipermanente
    [4, ANA, 16, "16:00"], // Rocío, limpieza facial
    [nerea, ANA, 28, "17:30"], // Cejas con hilo y tinte
    [irene, ANA, 10, "18:15"], // Relleno de gel
  ]) {
    await api(request, "post", "/admin/citas", admin, {
      idCliente: cliente,
      idTrabajador: trabajador,
      idServicio: servicio,
      fechaHoraInicio: `${dia}T${hora}:00`,
    });
  }
  // Dos cobradas por adelantado, para que la caja de hoy tenga movimientos.
  const delDia = (await api(request, "get", "/admin/citas", admin)).filter((c) => c.fechaHoraInicio.startsWith(dia));
  const cobrar = [
    [delDia.find((c) => c.cliente.id === sofia), "39", "TARJETA"],
    [delDia.find((c) => c.cliente.id === nerea), "13", "BIZUM"],
  ];
  for (const [cita, importe, metodoPago] of cobrar) {
    await api(request, "post", `/admin/citas/${cita.id}/cobro`, admin, { importe, metodoPago });
  }

  // ---- En el móvil: la web pública y la clienta.
  let page = await contexto(browser, MOVIL);
  await page.goto("/");
  await guardar(page, "movil-portada");
  await page.context().close();

  page = await contexto(browser, MOVIL, laura);
  await page.goto("/reservar/2");
  await lista(page);
  await page.getByRole("button", { name: "Sindi" }).click();
  await expect(page.getByText("Comprobando los días libres…")).toBeHidden();
  await page.getByRole("button", { name: /\d{1,2} de \p{L}+ de \d{4}$/u, disabled: false }).first().click();
  const hora = page.getByRole("region", { name: "¿A qué hora?" }).getByRole("button", { name: /^\d{2}:\d{2}$/ }).nth(2);
  await hora.click();
  await page.getByRole("region", { name: "¿Qué día?" }).evaluate((e) => e.scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, -170)); // Con «¿Con quién?» encima, por debajo de la cabecera fija.
  await guardar(page, "movil-reserva");
  await page.goto("/dashboard");
  await guardar(page, "movil-mis-citas");
  await page.context().close();

  page = await contexto(browser, MOVIL, admin);
  await page.goto(`/admin/agenda?dia=${dia}`);
  await guardar(page, "movil-agenda");
  await page.context().close();

  // ---- En el ordenador: el panel del salón.
  page = await contexto(browser, ORDENADOR);
  await page.goto("/");
  await guardar(page, "ordenador-portada");
  await page.context().close();

  page = await contexto(browser, ORDENADOR, admin);
  // Más alta: el día entero, de 10:00 a 20:00.
  await page.setViewportSize({ width: 1366, height: 1180 });
  await page.goto(`/admin/agenda?dia=${dia}`);
  await guardar(page, "panel-agenda");
  await page.setViewportSize(ORDENADOR.viewport);
  await page.goto("/admin/caja");
  await guardar(page, "panel-caja");
  await page.goto("/admin/clientes/4");
  await guardar(page, "panel-ficha-de-clienta");
  await page.goto("/admin/equipo");
  await lista(page);
  await page.getByRole("button", { name: /^Sindi/ }).first().click();
  await page.getByRole("dialog").focus(); // Sin el nombre seleccionado.
  await guardar(page, "panel-equipo");
  await page.context().close();
});
